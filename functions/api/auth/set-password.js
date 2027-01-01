// POST /api/auth/set-password — Permite a un usuario autenticado definir o cambiar su contraseña.
import { hashPassword, requireAuth, verifyPassword } from "../_lib/auth.js";
import { jsonResponse, readJson } from "../_lib/http.js";

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body) return jsonResponse({ error: "Cuerpo JSON inválido." }, 400);

    const newPassword = String(body.newPassword || "");
    const currentPassword = String(body.currentPassword || "");

    if (newPassword.length < 8) {
      return jsonResponse({ error: "La nueva contraseña debe tener al menos 8 caracteres." }, 400);
    }

    const row = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ? LIMIT 1")
      .bind(auth.user.id)
      .first();

    // Si ya tenía contraseña configurada, exigir la actual
    if (row?.password_hash) {
      const valid = await verifyPassword(currentPassword, row.password_hash);
      if (!valid) {
        return jsonResponse({ error: "Tu contraseña actual no coincide." }, 400);
      }
    }

    const newHash = await hashPassword(newPassword);
    await env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
      .bind(newHash, new Date().toISOString(), auth.user.id)
      .run();

    return jsonResponse({ ok: true, hasPassword: true }, 200);
  } catch (err) {
    console.error("auth/set-password error:", err);
    return jsonResponse({ error: "No se pudo actualizar la contraseña." }, 500);
  }
}
