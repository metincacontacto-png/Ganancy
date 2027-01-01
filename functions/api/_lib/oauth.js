// Utilidades OAuth 2.1 + PKCE S256 + scopes separados para el servidor MCP remoto de Ganancy.
import { ADMIN_EMAILS, constantTimeEqual, normalizeEmail, randomToken, sanitizeUser, sha256Hex } from "./auth.js";

export const SCOPE_READ = "finance:read";
export const SCOPE_WRITE = "finance:write";
export const AUTH_CODE_TTL_SECONDS = 300; // 5 minutos
export const ACCESS_TOKEN_TTL_SECONDS = 3600; // 1 hora
export const REFRESH_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 días
export const OAUTH_CSRF_COOKIE = "ganancy_oauth_csrf";

export function isWriteEnabled(env) {
  return String(env?.MCP_ALLOW_WRITE || "false").toLowerCase() === "true";
}

export function isMcpUserAllowed(user, env) {
  if (!user?.email) return false;
  const raw = String(env?.MCP_ALLOWED_EMAILS || "").trim();
  if (raw === "*") return true;
  const allowed = raw
    ? new Set(raw.split(",").map((e) => normalizeEmail(e)).filter(Boolean))
    : ADMIN_EMAILS;
  return allowed.has(normalizeEmail(user.email));
}

export function getSupportedScopes(env) {
  return isWriteEnabled(env) ? [SCOPE_READ, SCOPE_WRITE] : [SCOPE_READ];
}

export function getCanonicalOrigin(request) {
  const url = new URL(request.url);
  if (url.hostname === "ganancy.cl" || url.hostname === "www.ganancy.cl") {
    return "https://ganancy.cl";
  }
  return url.origin;
}

export function corsHeaders(extra = {}) {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version",
    "access-control-expose-headers": "Mcp-Session-Id, WWW-Authenticate",
    ...extra,
  };
}

export function parseScopes(scopeStr) {
  return Array.from(
    new Set(
      String(scopeStr || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean),
    ),
  );
}

export function filterAllowedScopes(requestedScopeStr, env) {
  const supported = new Set(getSupportedScopes(env));
  const requested = parseScopes(requestedScopeStr);
  if (requested.length === 0) {
    return { scopes: [SCOPE_READ], hadUnsupportedWrite: false };
  }
  const hadUnsupportedWrite = requested.includes(SCOPE_WRITE) && !supported.has(SCOPE_WRITE);
  const valid = requested.filter((s) => supported.has(s));
  return { scopes: valid, hadUnsupportedWrite };
}

export function isValidRedirectUri(uri) {
  try {
    const parsed = new URL(String(uri));
    if (parsed.hash) return false;
    if (parsed.protocol === "https:") return true;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function computeS256Challenge(codeVerifier) {
  const data = new TextEncoder().encode(String(codeVerifier));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToBase64Url(new Uint8Array(digest));
}

export async function verifyPkceS256(codeVerifier, expectedChallenge) {
  if (
    typeof codeVerifier !== "string" ||
    codeVerifier.length < 43 ||
    codeVerifier.length > 128 ||
    !expectedChallenge
  ) {
    return false;
  }
  const computed = await computeS256Challenge(codeVerifier);
  return constantTimeEqual(computed, expectedChallenge);
}

export async function issueOAuthTokens(env, { clientId, userId, scope }) {
  const accessToken = `gny_at_${randomToken(32)}`;
  const refreshToken = `gny_rt_${randomToken(32)}`;
  const accessHash = await sha256Hex(accessToken);
  const refreshHash = await sha256Hex(refreshToken);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const accessExpIso = new Date(now + ACCESS_TOKEN_TTL_SECONDS * 1000).toISOString();
  const refreshExpIso = new Date(now + REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString();

  await env.DB.prepare(
    `INSERT INTO oauth_tokens (
      access_token_hash, refresh_token_hash, client_id, user_id, scope,
      access_expires_at, refresh_expires_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(accessHash, refreshHash, clientId, userId, scope, accessExpIso, refreshExpIso, nowIso)
    .run();

  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: ACCESS_TOKEN_TTL_SECONDS,
    refresh_token: refreshToken,
    scope,
  };
}

export async function authenticateBearerToken(request, env) {
  if (!env?.DB) return null;
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;

  const rawToken = match[1].trim();
  if (!rawToken) return null;

  const tokenHash = await sha256Hex(rawToken);
  const nowIso = new Date().toISOString();
  const row = await env.DB.prepare(
    `SELECT t.client_id, t.user_id, t.scope, t.access_expires_at, t.revoked_at,
            u.id, u.email, u.display_name, u.avatar_initials, u.avatar_url,
            u.subscription_status, u.is_admin, u.password_hash
     FROM oauth_tokens t
     INNER JOIN users u ON u.id = t.user_id
     WHERE t.access_token_hash = ?
       AND t.revoked_at IS NULL
       AND t.access_expires_at > ?
     LIMIT 1`,
  )
    .bind(tokenHash, nowIso)
    .first();

  if (!row) return null;

  const user = sanitizeUser(row);
  if (!isMcpUserAllowed(user, env)) {
    return null;
  }

  const grantedScopes = new Set(parseScopes(row.scope));
  // Doble candado: si MCP_ALLOW_WRITE no está activo, jamás se permite scope de escritura
  if (!isWriteEnabled(env)) {
    grantedScopes.delete(SCOPE_WRITE);
  }

  return {
    user,
    clientId: row.client_id,
    scopes: grantedScopes,
    scopeString: Array.from(grantedScopes).join(" "),
  };
}

export function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function parseOAuthRequestParams(request) {
  const ct = (request.headers.get("content-type") || "").toLowerCase();
  if (ct.includes("application/json")) {
    try {
      const obj = await request.json();
      return obj && typeof obj === "object" ? obj : {};
    } catch {
      return {};
    }
  }
  const text = await request.text();
  const params = new URLSearchParams(text);
  const out = {};
  for (const [k, v] of params.entries()) {
    out[k] = v;
  }
  return out;
}
