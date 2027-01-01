// POST /api/auth/register — Crea una cuenta nueva con contraseña PBKDF2-SHA256 en D1.
import {
  computeInitials,
  createSession,
  hashPassword,
  isAdminEmail,
  normalizeEmail,
  sanitizeUser,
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
    const displayName = String(body.displayName || "").trim() || email.split("@")[0] || "Usuario";

    if (!email || !email.includes("@")) {
      return jsonResponse({ error: "Ingresa un correo electrónico válido." }, 400);
    }
    if (password.length < 8) {
      return jsonResponse({ error: "La contraseña debe tener al menos 8 caracteres." }, 400);
    }

    const existing = await env.DB.prepare("SELECT id FROM users WHERE email = ? LIMIT 1")
      .bind(email)
      .first();
    if (existing) {
      return jsonResponse(
        { error: "Ya existe una cuenta registrada con este correo. Intenta iniciar sesión." },
        409,
      );
    }

    const id = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const isAdmin = isAdminEmail(email) ? 1 : 0;
    const subscriptionStatus = isAdmin ? "plan_completo" : "trial";
    const avatarInitials = isAdmin ? "GY" : computeInitials(displayName, email);
    const nowIso = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO users (
        id, email, password_hash, display_name, avatar_initials,
        subscription_status, is_admin, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        email,
        passwordHash,
        displayName,
        avatarInitials,
        subscriptionStatus,
        isAdmin,
        nowIso,
        nowIso,
      )
      .run();

    const row = await env.DB.prepare("SELECT * FROM users WHERE id = ? LIMIT 1").bind(id).first();
    const cookieHeader = await createSession(env, id, request);

    return jsonResponse(
      { user: sanitizeUser(row) },
      201,
      { "set-cookie": cookieHeader },
    );
  } catch (err) {
    console.error("auth/register error:", err);
    return jsonResponse({ error: "No se pudo crear la cuenta. Intenta nuevamente." }, 500);
  }
}
