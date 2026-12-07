// Cloudflare Pages Function — Crea una suscripción recurrente en Mercado Pago Chile (CLP)
// Ruta: POST /api/mp-create-subscription
//
// Variables de entorno requeridas en Cloudflare Pages (Secrets):
//   MP_ACCESS_TOKEN           (Access Token de Producción APP_USR-...)
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "@supabase/supabase-js";

const PLAN_CATALOG = {
  plan_personal: {
    label: "Ganancy — Plan Personal",
    monthly: 7000,
    yearly: 70000,
  },
  plan_completo: {
    label: "Ganancy — Plan Completo (Empresa + Personal)",
    monthly: 10000,
    yearly: 100000,
  },
  plan_familiar: {
    label: "Ganancy — Plan Familiar (2 Usuarios)",
    monthly: 15000,
    yearly: 150000,
  },
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env.MP_ACCESS_TOKEN || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return jsonResponse(
        { error: "Mercado Pago no está configurado todavía en el servidor." },
        503,
      );
    }

    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return jsonResponse({ error: "Sesión requerida. Inicia sesión para suscribirte." }, 401);
    }

    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
    const { data: authData, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !authData?.user) {
      return jsonResponse({ error: "Sesión inválida o expirada. Vuelve a iniciar sesión." }, 401);
    }

    const user = authData.user;
    const body = await request.json().catch(() => ({}));
    const planId = body.planId;
    const billingCycle = body.billingCycle === "yearly" ? "yearly" : "monthly";

    const plan = PLAN_CATALOG[planId];
    if (!plan) {
      return jsonResponse({ error: "Plan seleccionado no válido." }, 400);
    }

    const amount = billingCycle === "yearly" ? plan.yearly : plan.monthly;
    const frequency = billingCycle === "yearly" ? 12 : 1;
    const cycleLabel = billingCycle === "yearly" ? "Anual" : "Mensual";

    // Referencia estructurada para vincular el webhook con el usuario y plan exactos
    const externalReference = `ganancy|${user.id}|${planId}|${billingCycle}`;

    const requestUrl = new URL(request.url);
    const origin = requestUrl.hostname === "ganancy.cl" ? "https://ganancy.cl" : requestUrl.origin;

    const payload = {
      reason: `${plan.label} (${cycleLabel})`,
      external_reference: externalReference,
      payer_email: user.email,
      back_url: `${origin}/?mp_return=1`,
      auto_recurring: {
        frequency,
        frequency_type: "months",
        transaction_amount: amount,
        currency_id: "CLP",
      },
      status: "pending",
    };

    const mpRes = await fetch("https://api.mercadopago.com/preapproval", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
      },
      body: JSON.stringify(payload),
    });

    const mpData = await mpRes.json().catch(() => ({}));
    if (!mpRes.ok || !mpData.init_point) {
      console.error("Mercado Pago create preapproval error:", mpRes.status, mpData);
      return jsonResponse(
        {
          error:
            mpData.message ||
            "No pudimos iniciar el cobro en Mercado Pago. Intenta nuevamente o escribe a contacto@ganancy.cl.",
        },
        502,
      );
    }

    return jsonResponse({
      id: mpData.id,
      init_point: mpData.init_point,
      status: mpData.status,
    });
  } catch (err) {
    console.error("mp-create-subscription error:", err);
    return jsonResponse({ error: "Error interno al crear la suscripción." }, 500);
  }
}
