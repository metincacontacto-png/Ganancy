// Autenticación, hashing PBKDF2-SHA256 y sesiones respaldadas en Cloudflare D1.
import { buildCookie, isHttpsRequest, jsonResponse, parseCookies } from "./http.js";

export const SESSION_COOKIE_NAME = "ganancy_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 días
const PBKDF2_ITERATIONS = 100000;

export const ADMIN_EMAILS = new Set([
  "contacto@ganancy.cl",
  "metincacontacto@gmail.com",
]);

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function isAdminEmail(email) {
  return ADMIN_EMAILS.has(normalizeEmail(email));
}

export function computeInitials(displayName, email) {
  const base = String(displayName || "").trim() || String(email || "").split("@")[0] || "US";
  const words = base.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return base.substring(0, 2).toUpperCase();
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex) {
  if (!hex || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    const byte = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(byte)) return null;
    out[i] = byte;
  }
  return out;
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function randomToken(byteLength = 32) {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function sha256Hex(value) {
  const data = new TextEncoder().encode(String(value));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(digest));
}

export async function hashPassword(password) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(password)),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations: PBKDF2_ITERATIONS,
    },
    keyMaterial,
    256,
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2_sha256") return false;
  const iterations = Number(parts[1]);
  const salt = hexToBytes(parts[2]);
  const expectedHex = parts[3];
  if (!Number.isInteger(iterations) || iterations < 10000 || !salt || !expectedHex) {
    return false;
  }

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(password)),
    { name: "PBKDF2" },
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations,
    },
    keyMaterial,
    256,
  );
  const actualHex = bytesToHex(new Uint8Array(bits));
  return constantTimeEqual(actualHex, expectedHex);
}

export function sanitizeUser(row) {
  if (!row) return null;
  const admin = Boolean(row.is_admin) || isAdminEmail(row.email);
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name || String(row.email || "").split("@")[0] || "Usuario",
    avatarInitials: row.avatar_initials || computeInitials(row.display_name, row.email),
    photoURL: row.avatar_url || null,
    subscription_status: admin ? "plan_completo" : row.subscription_status || "trial",
    mp_preapproval_id: row.mp_preapproval_id || null,
    mp_status: row.mp_status || null,
    mp_billing_cycle: row.mp_billing_cycle || "monthly",
    mp_next_payment_date: row.mp_next_payment_date || null,
    isAdmin: admin,
    hasPassword: Boolean(row.password_hash),
    provider: "cloud",
  };
}

export async function createSession(env, userId, request) {
  const token = randomToken(32);
  const tokenHash = await sha256Hex(token);
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000).toISOString();

  // Limpieza oportunista de sesiones expiradas del usuario + inserción de la nueva sesión
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?").bind(userId, nowIso),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)").bind(
      tokenHash,
      userId,
      expiresAt,
      nowIso,
    ),
  ]);

  return buildCookie(SESSION_COOKIE_NAME, token, {
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
    secure: isHttpsRequest(request),
  });
}

export async function destroySession(env, request) {
  const cookies = parseCookies(request.headers.get("cookie"));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (rawToken && env?.DB) {
    const tokenHash = await sha256Hex(rawToken);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
  }
  return buildCookie(SESSION_COOKIE_NAME, "", {
    maxAge: 0,
    path: "/",
    httpOnly: true,
    sameSite: "Lax",
    secure: isHttpsRequest(request),
  });
}

export async function getSessionUser(request, env) {
  if (!env?.DB) return null;
  const cookies = parseCookies(request.headers.get("cookie"));
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();
  const row = await env.DB.prepare(
    `SELECT u.*
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?
     LIMIT 1`,
  )
    .bind(tokenHash, nowIso)
    .first();

  return row ? sanitizeUser(row) : null;
}

export async function requireAuth(request, env) {
  if (!env?.DB) {
    return {
      user: null,
      response: jsonResponse({ error: "Base de datos D1 no configurada en el servidor." }, 503),
    };
  }
  const user = await getSessionUser(request, env);
  if (!user) {
    return {
      user: null,
      response: jsonResponse({ error: "Sesión requerida o expirada. Inicia sesión nuevamente." }, 401),
    };
  }
  return { user, response: null };
}

export async function requireAdmin(request, env) {
  const auth = await requireAuth(request, env);
  if (auth.response) return auth;
  if (!auth.user.isAdmin) {
    return {
      user: null,
      response: jsonResponse({ error: "Permisos de administrador requeridos." }, 403),
    };
  }
  return auth;
}
