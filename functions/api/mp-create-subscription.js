// Cloudflare Pages Function — Crea una suscripción recurrente en Mercado Pago Chile (CLP)
// Ruta: POST /api/mp-create-subscription
//
// Variables de entorno requeridas en Cloudflare Pages (Secrets):
//   MP_ACCESS_TOKEN   (Access Token de Producción APP_USR-...)

import { requireAuth } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";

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

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.MP_ACCESS_TOKEN) {
      return jsonResponse(
        { error: "Mercado Pago no está configurado todavía en el servidor." },
        503,
      );
    }

    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const user = auth.user;
    const body = (await readJson(request)) || {};
    const planId = body.planId;
    const billingCycle = body.billingCycle === "yearly" ? "yearly" : "monthly";

    const plan = PLAN_CATALOG[planId];
    if (!plan) {
      return jsonResponse({ error: "Plan seleccionado no válido." }, 400);
    }

    const amount = billingCycle === "yearly" ? plan.yearly : plan.monthly;
    const frequency = billingCycle === "yearly" ? 12 : 1;
    const cycleLabel = billingCycle === "yearly" ? "Anual" : "Mensual";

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
    return jsonResponse({ error: "Error interno al iniciar la suscripción." }, 500);
  }
}
