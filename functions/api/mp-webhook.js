// Cloudflare Pages Function — Webhook de Mercado Pago Chile (Suscripciones / Preapproval)
// Ruta: POST /api/mp-webhook
//
// Variables de entorno requeridas en Cloudflare Pages (Secrets):
//   MP_ACCESS_TOKEN    (Access Token de Producción APP_USR-...)
//   MP_WEBHOOK_SECRET  (Clave secreta configurada en Webhooks de Mercado Pago Developers)

import { constantTimeEqual } from "./_lib/auth.js";
import { jsonResponse } from "./_lib/http.js";

const ALLOWED_PLANS = new Set(["plan_personal", "plan_completo", "plan_familiar"]);

function bufferToHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function verifyMercadoPagoSignature({
  xSignature,
  xRequestId,
  dataId,
  secret,
}) {
  if (!secret || !xSignature || !dataId) return false;

  let ts = "";
  let v1 = "";
  for (const part of xSignature.split(",")) {
    const [rawK, rawV] = part.split("=");
    const k = rawK?.trim();
    const v = rawV?.trim();
    if (k === "ts") ts = v || "";
    if (k === "v1") v1 = v || "";
  }
  if (!ts || !v1) return false;

  let manifest = `id:${String(dataId).toLowerCase()};`;
  if (xRequestId) manifest += `request-id:${xRequestId};`;
  manifest += `ts:${ts};`;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(manifest));
  const computed = bufferToHex(sigBuf);
  return constantTimeEqual(computed, v1.toLowerCase());
}

function parseExternalReference(ref) {
  if (!ref || typeof ref !== "string") return null;
  const parts = ref.split("|");
  if (parts.length < 3 || parts[0] !== "ganancy") return null;
  const planId = ALLOWED_PLANS.has(parts[2]) ? parts[2] : null;
  return {
    userId: parts[1] || null,
    planId,
    billingCycle: parts[3] === "yearly" ? "yearly" : "monthly",
  };
}

export async function syncPreapprovalFromMercadoPago(preapprovalId, env, expectedUserId = null) {
  const mpRes = await fetch(
    `https://api.mercadopago.com/preapproval/${encodeURIComponent(preapprovalId)}`,
    {
      headers: { authorization: `Bearer ${env.MP_ACCESS_TOKEN}` },
    },
  );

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

  const status = preapproval.status; // pending | authorized | paused | cancelled

  let existingProfile = null;
  if (parsed?.userId) {
    existingProfile = await env.DB.prepare(
      `SELECT id, subscription_status, mp_preapproval_id, mp_status, mp_billing_cycle, mp_next_payment_date
       FROM users WHERE id = ? LIMIT 1`,
    )
      .bind(parsed.userId)
      .first();
  } else {
    existingProfile = await env.DB.prepare(
      `SELECT id, subscription_status, mp_preapproval_id, mp_status, mp_billing_cycle, mp_next_payment_date
       FROM users WHERE mp_preapproval_id = ? LIMIT 1`,
    )
      .bind(preapproval.id)
      .first();
  }

  if (!existingProfile) {
    return { preapproval, parsed, updated: null };
  }

  // Evita que un webhook de cancelación del plan anterior o de un checkout abandonado
  // sobreescriba una suscripción vigente distinta.
  if (
    status !== "authorized" &&
    existingProfile.mp_preapproval_id &&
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
    existingProfile.mp_preapproval_id &&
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

  let nextSubStatus = existingProfile.subscription_status;
  if (status === "authorized" && parsed?.planId) {
    nextSubStatus = parsed.planId;
  } else if (status === "cancelled" || status === "paused") {
    const nextPayTs = preapproval.next_payment_date ? Date.parse(preapproval.next_payment_date) : 0;
    const stillWithinPaidPeriod = nextPayTs > Date.now();
    if (!stillWithinPaidPeriod) {
      nextSubStatus = "expired";
    }
  }

  const nowIso = new Date().toISOString();
  const billingCycle = parsed?.billingCycle || existingProfile.mp_billing_cycle || "monthly";
  const nextPayDate = preapproval.next_payment_date || null;

  await env.DB.prepare(
    `UPDATE users
     SET subscription_status = ?,
         mp_preapproval_id = ?,
         mp_status = ?,
         mp_billing_cycle = ?,
         mp_next_payment_date = ?,
         updated_at = ?
     WHERE id = ?`,
  )
    .bind(
      nextSubStatus,
      preapproval.id,
      status,
      billingCycle,
      nextPayDate,
      nowIso,
      existingProfile.id,
    )
    .run();

  const updated = await env.DB.prepare(
    `SELECT id, subscription_status, mp_preapproval_id, mp_status, mp_billing_cycle, mp_next_payment_date
     FROM users WHERE id = ? LIMIT 1`,
  )
    .bind(existingProfile.id)
    .first();

  return {
    preapproval,
    parsed,
    updated: updated || null,
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.MP_ACCESS_TOKEN || !env?.MP_WEBHOOK_SECRET || !env?.DB) {
      return jsonResponse({ error: "Mercado Pago webhook o D1 no configurado." }, 503);
    }

    const url = new URL(request.url);
    const body = await request.json().catch(() => ({}));

    const topic = body.type || body.topic || url.searchParams.get("type") || url.searchParams.get("topic") || "";
    const dataId =
      url.searchParams.get("data.id") ||
      url.searchParams.get("id") ||
      body?.data?.id ||
      body?.id ||
      "";

    const xSignature = request.headers.get("x-signature") || "";
    const xRequestId = request.headers.get("x-request-id") || "";

    const valid = await verifyMercadoPagoSignature({
      xSignature,
      xRequestId,
      dataId,
      secret: env.MP_WEBHOOK_SECRET,
    });

    if (!valid) {
      return jsonResponse({ error: "Firma de Mercado Pago inválida." }, 401);
    }

    if (
      topic === "subscription_preapproval" ||
      topic === "preapproval" ||
      String(body.action || "").startsWith("subscription_preapproval")
    ) {
      const result = await syncPreapprovalFromMercadoPago(String(dataId), env);
      return jsonResponse({
        received: true,
        topic,
        preapproval_id: result.preapproval.id,
        status: result.preapproval.status,
      });
    }

    return jsonResponse({ received: true, ignored_topic: topic });
  } catch (err) {
    console.error("mp-webhook error:", err);
    return jsonResponse({ error: "Error interno procesando webhook de Mercado Pago." }, 500);
  }
}
