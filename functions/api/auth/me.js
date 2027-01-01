// GET /api/auth/me — Devuelve el usuario autenticado actual o null.
import { getSessionUser } from "../_lib/auth.js";
import { jsonResponse } from "../_lib/http.js";

export async function onRequestGet(context) {
  const { request, env } = context;

  try {
    const user = await getSessionUser(request, env);
    return jsonResponse({ user: user || null }, 200);
  } catch (err) {
    console.error("auth/me error:", err);
    return jsonResponse({ user: null }, 200);
  }
}
