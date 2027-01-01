// Cloudflare Pages Function — Sincroniza inmediatamente el estado de la suscripción
// cuando Mercado Pago redirige de vuelta al usuario (?mp_return=1&preapproval_id=...).
// Ruta: POST /api/mp-sync-subscription

import { requireAuth } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";
import { syncPreapprovalFromMercadoPago } from "./mp-webhook.js";

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.MP_ACCESS_TOKEN) {
      return jsonResponse({ error: "Mercado Pago no está configurado en el servidor." }, 503);
    }

    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = (await readJson(request)) || {};
    const preapprovalId = String(body.preapprovalId || "").trim();
    if (!preapprovalId) {
      return jsonResponse({ error: "Falta preapprovalId." }, 400);
    }

    const result = await syncPreapprovalFromMercadoPago(preapprovalId, env, auth.user.id);

    return jsonResponse({
      synced: true,
      mp_status: result.updated?.mp_status || result.preapproval.status,
      subscription_status: result.updated?.subscription_status || null,
      mp_billing_cycle: result.updated?.mp_billing_cycle || null,
      mp_next_payment_date: result.updated?.mp_next_payment_date || null,
      preapproval_id: result.updated?.mp_preapproval_id || result.preapproval.id,
    });
  } catch (err) {
    if (err?.statusCode === 403) {
      return jsonResponse({ error: err.message }, 403);
    }
    console.error("mp-sync-subscription error:", err);
    return jsonResponse({ error: "Error interno al sincronizar la suscripción." }, 500);
  }
}
