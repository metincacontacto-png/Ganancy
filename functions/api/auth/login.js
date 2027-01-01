// POST /api/auth/login — Inicia sesión con correo y contraseña en D1.
import {
  createSession,
  normalizeEmail,
  sanitizeUser,
  verifyPassword,
} from "../_lib/auth.js";
import { jsonResponse, readJson } from "../_lib/http.js";

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.DB) {
      return jsonResponse({ error: "Base de datos no configurada." }, 503);
    }

    const body = await readJson(request);
    if (!body) {
      return jsonResponse({ error: "Cuerpo JSON inválido." }, 400);
    }

    const email = normalizeEmail(body.email);
    const password = String(body.password || "");

    if (!email || !password) {
      return jsonResponse({ error: "Ingresa tu correo y contraseña." }, 400);
    }

    const row = await env.DB.prepare("SELECT * FROM users WHERE email = ? LIMIT 1")
      .bind(email)
      .first();

    if (!row) {
      return jsonResponse({ error: "Correo o contraseña incorrectos." }, 401);
    }

    if (!row.password_hash) {
      return jsonResponse(
        {
          error:
            "Esta cuenta está vinculada con Google o fue migrada sin contraseña local. Ingresa usando el botón de Google (y luego podrás definir una contraseña desde tu perfil).",
          code: "USE_GOOGLE_LOGIN",
        },
        400,
      );
    }

    const ok = await verifyPassword(password, row.password_hash);
    if (!ok) {
      return jsonResponse({ error: "Correo o contraseña incorrectos." }, 401);
    }

    const cookieHeader = await createSession(env, row.id, request);
    return jsonResponse(
      { user: sanitizeUser(row) },
      200,
      { "set-cookie": cookieHeader },
    );
  } catch (err) {
    console.error("auth/login error:", err);
    return jsonResponse({ error: "No se pudo iniciar sesión. Intenta nuevamente." }, 500);
  }
}
