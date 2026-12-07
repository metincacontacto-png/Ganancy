// Cloudflare Pages Function — Sincroniza inmediatamente el estado de la suscripción
// cuando Mercado Pago redirige de vuelta al usuario (?mp_return=1&preapproval_id=...).
// Ruta: POST /api/mp-sync-subscription

import { createClient } from "@supabase/supabase-js";
import { syncPreapprovalFromMercadoPago } from "./mp-webhook.js";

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
      return jsonResponse({ error: "Mercado Pago no está configurado en el servidor." }, 503);
    }

    const authHeader = request.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return jsonResponse({ error: "Sesión requerida." }, 401);
    }

    const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
    const { data: authData, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !authData?.user) {
      return jsonResponse({ error: "Sesión inválida o expirada." }, 401);
    }

    const body = await request.json().catch(() => ({}));
    const preapprovalId = (body.preapprovalId || "").trim();
    if (!preapprovalId) {
      return jsonResponse({ error: "Falta preapprovalId." }, 400);
    }

    const result = await syncPreapprovalFromMercadoPago(preapprovalId, env, authData.user.id);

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
