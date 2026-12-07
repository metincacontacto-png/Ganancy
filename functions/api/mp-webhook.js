// Cloudflare Pages Function — Webhook oficial de Mercado Pago Chile
// Ruta: POST /api/mp-webhook
//
// Variables de entorno requeridas en Cloudflare Pages (Secrets):
//   MP_ACCESS_TOKEN           (Access Token de Producción APP_USR-...)
//   MP_WEBHOOK_SECRET         (Clave secreta de Webhooks de Mercado Pago)
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "@supabase/supabase-js";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function bufferToHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

async function verifyMpSignature({ xSignature, xRequestId, dataId, secret }) {
  if (!xSignature || !xRequestId || !dataId || !secret) return false;

  const parts = {};
  for (const segment of xSignature.split(",")) {
    const [k, v] = segment.split("=");
    if (k && v) parts[k.trim()] = v.trim();
  }
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  // Manifest oficial de Mercado Pago (data.id en minúsculas si es alfanumérico)
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${xRequestId};ts:${ts};`;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, encoder.encode(manifest));
  const computedHex = bufferToHex(sigBuf);

  return constantTimeEqual(computedHex, v1.toLowerCase());
}

function parseExternalReference(ref) {
  if (!ref || typeof ref !== "string") return null;
  const parts = ref.split("|");
  if (parts.length < 3 || parts[0] !== "ganancy") return null;
  return {
    userId: parts[1],
    planId: parts[2],
    billingCycle: parts[3] || "monthly",
  };
}

export async function syncPreapprovalFromMercadoPago(preapprovalId, env, expectedUserId = null) {
  const mpRes = await fetch(`https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`, {
    headers: { authorization: `Bearer ${env.MP_ACCESS_TOKEN}` },
  });

  if (!mpRes.ok) {
    throw new Error(`Mercado Pago GET /preapproval/${preapprovalId} failed with ${mpRes.status}`);
  }

  const preapproval = await mpRes.json();
  const parsed = parseExternalReference(preapproval.external_reference);

  if (expectedUserId && parsed?.userId && parsed.userId !== expectedUserId) {
    const err = new Error("La suscripción no corresponde a tu cuenta.");
    err.statusCode = 403;
    throw err;
  }

  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  const status = preapproval.status; // pending | authorized | paused | cancelled

  // Consultar el perfil actual para evitar sobreescribir una suscripción activa
  // con eventos de una suscripción anterior cancelada o de un checkout abandonado.
  let existingProfile = null;
  if (parsed?.userId) {
    const { data } = await supabase
      .from("profiles")
      .select("id, subscription_status, mp_preapproval_id, mp_status, mp_billing_cycle, mp_next_payment_date")
      .eq("id", parsed.userId)
      .maybeSingle();
    existingProfile = data || null;
  } else {
    const { data } = await supabase
      .from("profiles")
      .select("id, subscription_status, mp_preapproval_id, mp_status, mp_billing_cycle, mp_next_payment_date")
      .eq("mp_preapproval_id", preapproval.id)
      .maybeSingle();
    existingProfile = data || null;
  }

  // Si ya hay otra suscripción activa distinta y este evento no es una nueva autorización,
  // ignorarlo para no pisar la suscripción vigente (ej. webhook de cancelación del plan anterior
  // o de un checkout abandonado).
  if (
    status !== "authorized" &&
    existingProfile?.mp_preapproval_id &&
    existingProfile.mp_preapproval_id !== preapproval.id
  ) {
    return {
      preapproval,
      parsed,
      updated: existingProfile,
      ignored: true,
    };
  }

  // Si se autoriza una nueva suscripción y el usuario tenía otra activa distinta,
  // cancelamos automáticamente la anterior en Mercado Pago para evitar doble cobro.
  if (
    status === "authorized" &&
    existingProfile?.mp_preapproval_id &&
    existingProfile.mp_preapproval_id !== preapproval.id &&
    existingProfile.mp_status === "authorized"
  ) {
    try {
      await fetch(
        `https://api.mercadopago.com/preapproval/${encodeURIComponent(existingProfile.mp_preapproval_id)}`,
        {
          method: "PUT",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
          },
          body: JSON.stringify({ status: "cancelled" }),
        },
      );
    } catch (cancelErr) {
      console.warn("No se pudo cancelar suscripción previa en MP:", cancelErr);
    }
  }

  const update = {
    mp_preapproval_id: preapproval.id,
    mp_status: status,
    mp_billing_cycle: parsed?.billingCycle || "monthly",
    mp_next_payment_date: preapproval.next_payment_date || null,
    updated_at: new Date().toISOString(),
  };

  if (status === "authorized") {
    if (parsed?.planId) {
      update.subscription_status = parsed.planId;
    }
  } else if (status === "cancelled" || status === "paused") {
    const nextPayTs = preapproval.next_payment_date ? Date.parse(preapproval.next_payment_date) : 0;
    const stillWithinPaidPeriod = nextPayTs > Date.now();
    if (!stillWithinPaidPeriod) {
      update.subscription_status = "expired";
    }
  }

  let query = supabase.from("profiles").update(update);
  if (parsed?.userId) {
    query = query.eq("id", parsed.userId);
  } else {
    query = query.eq("mp_preapproval_id", preapproval.id);
  }

  const { data: rows, error } = await query.select(
    "id, subscription_status, mp_preapproval_id, mp_status, mp_billing_cycle, mp_next_payment_date",
  );
  if (error) throw error;

  return {
    preapproval,
    parsed,
    updated: rows?.[0] || null,
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env.MP_ACCESS_TOKEN || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return jsonResponse({ error: "Server not configured" }, 503);
    }

    const url = new URL(request.url);
    const rawBody = await request.text();
    let payload = {};
    try {
      payload = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      payload = {};
    }

    const topic = url.searchParams.get("type") || url.searchParams.get("topic") || payload.type || payload.topic || "";
    const dataId =
      url.searchParams.get("data.id") ||
      url.searchParams.get("id") ||
      payload?.data?.id ||
      payload?.id ||
      "";

    // Verificar firma HMAC SHA-256 si MP_WEBHOOK_SECRET está configurado (obligatorio en producción)
    if (env.MP_WEBHOOK_SECRET) {
      const valid = await verifyMpSignature({
        xSignature: request.headers.get("x-signature") || "",
        xRequestId: request.headers.get("x-request-id") || "",
        dataId,
        secret: env.MP_WEBHOOK_SECRET,
      });
      if (!valid) {
        console.error("Invalid Mercado Pago webhook signature", { topic, dataId });
        return jsonResponse({ error: "Invalid signature" }, 401);
      }
    }

    // Solo procesamos eventos de suscripciones (preapproval)
    if (topic === "subscription_preapproval" || topic === "preapproval") {
      if (!dataId) {
        return jsonResponse({ received: true, ignored: "missing data.id" }, 200);
      }
      await syncPreapprovalFromMercadoPago(dataId, env);
      return jsonResponse({ received: true }, 200);
    }

    // Otros eventos (ej. subscription_authorized_payment) se acusan con 200 para evitar reintentos
    return jsonResponse({ received: true, ignored: topic || "unknown" }, 200);
  } catch (err) {
    console.error("mp-webhook error:", err);
    return jsonResponse({ error: "Internal error" }, 500);
  }
}
