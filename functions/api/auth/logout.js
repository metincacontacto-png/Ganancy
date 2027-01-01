// POST /api/auth/logout — Revoca la sesión activa en D1 y borra la cookie.
import { destroySession } from "../_lib/auth.js";
import { jsonResponse } from "../_lib/http.js";

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const cookieHeader = await destroySession(env, request);
    return jsonResponse({ ok: true }, 200, { "set-cookie": cookieHeader });
  } catch (err) {
    console.error("auth/logout error:", err);
    return jsonResponse({ error: "No se pudo cerrar la sesión." }, 500);
  }
}
