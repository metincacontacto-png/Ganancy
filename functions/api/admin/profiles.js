// GET / PATCH /api/admin/profiles — Gestión de perfiles de usuarios (solo administradores).
import { requireAdmin } from "../_lib/auth.js";
import { jsonResponse, readJson } from "../_lib/http.js";

const VALID_PLANS = new Set([
  "trial",
  "plan_personal",
  "plan_completo",
  "plan_familiar",
  "expired",
]);

export async function onRequestGet(context) {
  const { request, env } = context;
  try {
    const auth = await requireAdmin(request, env);
    if (auth.response) return auth.response;

    const res = await env.DB.prepare(
      `SELECT id, email, display_name, avatar_initials, avatar_url,
              subscription_status, mp_status, mp_billing_cycle, mp_next_payment_date,
              is_admin, created_at, updated_at
       FROM users
       ORDER BY created_at DESC`,
    ).all();

    return jsonResponse({ profiles: res?.results || [] }, 200);
  } catch (err) {
    console.error("GET /api/admin/profiles error:", err);
    return jsonResponse({ error: "Error al obtener la lista de usuarios." }, 500);
  }
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  try {
    const auth = await requireAdmin(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    const userId = String(body?.userId || "").trim();
    const newPlan = String(body?.subscription_status || "").trim();

    if (!userId || !VALID_PLANS.has(newPlan)) {
      return jsonResponse({ error: "userId o subscription_status inválido." }, 400);
    }

    const res = await env.DB.prepare(
      "UPDATE users SET subscription_status = ?, updated_at = ? WHERE id = ?",
    )
      .bind(newPlan, new Date().toISOString(), userId)
      .run();

    return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
  } catch (err) {
    console.error("PATCH /api/admin/profiles error:", err);
    return jsonResponse({ error: "Error al actualizar la suscripción del usuario." }, 500);
  }
}
