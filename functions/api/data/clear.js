// POST /api/data/clear — Vacía las 5 tablas financieras del usuario autenticado.
import { requireAuth } from "../_lib/auth.js";
import { jsonResponse } from "../_lib/http.js";

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const uid = auth.user.id;
    await env.DB.batch([
      env.DB.prepare("DELETE FROM activos WHERE user_id = ?").bind(uid),
      env.DB.prepare("DELETE FROM deudas WHERE user_id = ?").bind(uid),
      env.DB.prepare("DELETE FROM ingresos_egresos_fijos WHERE user_id = ?").bind(uid),
      env.DB.prepare("DELETE FROM flujos_historicos WHERE user_id = ?").bind(uid),
      env.DB.prepare("DELETE FROM detalles_mensuales WHERE user_id = ?").bind(uid),
    ]);

    return jsonResponse({ ok: true }, 200);
  } catch (err) {
    console.error("POST /api/data/clear error:", err);
    return jsonResponse({ error: "Error al vaciar los datos financieros." }, 500);
  }
}
