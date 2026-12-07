// Cloudflare Pages Function — Cancela la suscripción activa del usuario en Mercado Pago Chile
// Ruta: POST /api/mp-cancel-subscription

import { createClient } from "@supabase/supabase-js";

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

    const userId = authData.user.id;
    const { data: profile, error: profErr } = await supabase
      .from("profiles")
      .select("mp_preapproval_id, mp_status")
      .eq("id", userId)
      .single();

    if (profErr || !profile?.mp_preapproval_id) {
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

    // Cancela cobros futuros en Mercado Pago; mantenemos constancia en mp_status = 'cancelled'
    const { error: updErr } = await supabase
      .from("profiles")
      .update({
        mp_status: "cancelled",
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (updErr) throw updErr;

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
