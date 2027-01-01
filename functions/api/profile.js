// PATCH /api/profile — Actualiza solo campos seguros del perfil (nunca planes ni pagos).
import { computeInitials, requireAuth, sanitizeUser } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";

export async function onRequestPatch(context) {
  const { request, env } = context;

  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body) return jsonResponse({ error: "Cuerpo JSON inválido." }, 400);

    const sets = [];
    const params = [];

    if (body.display_name !== undefined || body.displayName !== undefined) {
      const name = String(body.display_name ?? body.displayName).trim();
      if (!name) return jsonResponse({ error: "El nombre no puede estar vacío." }, 400);
      sets.push("display_name = ?");
      params.push(name);
      if (body.avatar_initials === undefined && body.avatarInitials === undefined) {
        sets.push("avatar_initials = ?");
        params.push(computeInitials(name, auth.user.email));
      }
    }
    if (body.avatar_initials !== undefined || body.avatarInitials !== undefined) {
      const initials = String(body.avatar_initials ?? body.avatarInitials).trim().substring(0, 3).toUpperCase();
      sets.push("avatar_initials = ?");
      params.push(initials || "US");
    }
    if (body.avatar_url !== undefined || body.photoURL !== undefined) {
      const avatarUrl = body.avatar_url !== undefined ? body.avatar_url : body.photoURL;
      sets.push("avatar_url = ?");
      params.push(avatarUrl ? String(avatarUrl) : null);
    }

    if (sets.length === 0) {
      return jsonResponse({ error: "No hay campos permitidos para actualizar." }, 400);
    }

    sets.push("updated_at = ?");
    params.push(new Date().toISOString(), auth.user.id);

    await env.DB.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).bind(...params).run();
    const row = await env.DB.prepare("SELECT * FROM users WHERE id = ? LIMIT 1")
      .bind(auth.user.id)
      .first();

    return jsonResponse({ user: sanitizeUser(row) }, 200);
  } catch (err) {
    console.error("PATCH /api/profile error:", err);
    return jsonResponse({ error: "Error al actualizar el perfil." }, 500);
  }
}
