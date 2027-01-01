// Cloudflare Pages Function — Cancela la suscripción activa del usuario en Mercado Pago Chile
// Ruta: POST /api/mp-cancel-subscription

import { requireAuth } from "./_lib/auth.js";
import { jsonResponse } from "./_lib/http.js";

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.MP_ACCESS_TOKEN) {
      return jsonResponse({ error: "Mercado Pago no está configurado en el servidor." }, 503);
    }

    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const userId = auth.user.id;
    const profile = await env.DB.prepare(
      "SELECT mp_preapproval_id, mp_status FROM users WHERE id = ? LIMIT 1",
    )
      .bind(userId)
      .first();

    if (!profile?.mp_preapproval_id) {
      return jsonResponse(
        { error: "No encontramos una suscripción activa en Mercado Pago asociada a tu cuenta." },
        404,
      );
    }

    const mpRes = await fetch(
      `https://api.mercadopago.com/preapproval/${encodeURIComponent(profile.mp_preapproval_id)}`,
      {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${env.MP_ACCESS_TOKEN}`,
        },
        body: JSON.stringify({ status: "cancelled" }),
      },
    );

    const mpData = await mpRes.json().catch(() => ({}));
    if (!mpRes.ok) {
      console.error("Mercado Pago cancel error:", mpRes.status, mpData);
      return jsonResponse(
        {
          error:
            mpData.message ||
            "No pudimos cancelar la suscripción en Mercado Pago. Escríbenos a contacto@ganancy.cl.",
        },
        502,
      );
    }

    await env.DB.prepare(
      "UPDATE users SET mp_status = 'cancelled', updated_at = ? WHERE id = ?",
    )
      .bind(new Date().toISOString(), userId)
      .run();

    return jsonResponse({
      cancelled: true,
      mp_status: "cancelled",
      preapproval_id: profile.mp_preapproval_id,
    });
  } catch (err) {
    console.error("mp-cancel-subscription error:", err);
    return jsonResponse({ error: "Error interno al cancelar la suscripción." }, 500);
  }
}
