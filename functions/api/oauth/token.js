// POST /api/oauth/token — Intercambio authorization_code (PKCE S256) y refresh_token con rotación.
import { sha256Hex } from "../_lib/auth.js";
import { jsonResponse } from "../_lib/http.js";
import {
  corsHeaders,
  filterAllowedScopes,
  isMcpUserAllowed,
  issueOAuthTokens,
  parseOAuthRequestParams,
  verifyPkceS256,
} from "../_lib/oauth.js";

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.DB) {
      return jsonResponse({ error: "server_error" }, 503, corsHeaders());
    }

    const params = await parseOAuthRequestParams(request);
    const grantType = String(params.grant_type || "");
    const clientId = String(params.client_id || "").trim();

    if (grantType === "authorization_code") {
      const code = String(params.code || "").trim();
      const redirectUri = String(params.redirect_uri || "").trim();
      const codeVerifier = String(params.code_verifier || "").trim();

      if (!code || !clientId || !redirectUri || !codeVerifier) {
        return jsonResponse(
          { error: "invalid_request", error_description: "Faltan parámetros obligatorios (code, client_id, redirect_uri, code_verifier)." },
          400,
          corsHeaders(),
        );
      }

      const codeHash = await sha256Hex(code);
      const nowIso = new Date().toISOString();

      const row = await env.DB.prepare(
        "SELECT * FROM oauth_auth_codes WHERE code_hash = ? LIMIT 1",
      )
        .bind(codeHash)
        .first();

      if (!row || row.used_at || row.expires_at <= nowIso) {
        return jsonResponse(
          { error: "invalid_grant", error_description: "Código de autorización inválido, expirado o ya utilizado." },
          400,
          corsHeaders(),
        );
      }

      if (row.client_id !== clientId || row.redirect_uri !== redirectUri) {
        return jsonResponse(
          { error: "invalid_grant", error_description: "client_id o redirect_uri no coinciden." },
          400,
          corsHeaders(),
        );
      }

      const pkceOk = await verifyPkceS256(codeVerifier, row.code_challenge);
      if (!pkceOk) {
        return jsonResponse(
          { error: "invalid_grant", error_description: "Verificación PKCE S256 fallida." },
          400,
          corsHeaders(),
        );
      }

      const codeUser = await env.DB.prepare("SELECT id, email FROM users WHERE id = ? LIMIT 1")
        .bind(row.user_id)
        .first();
      if (!isMcpUserAllowed(codeUser, env)) {
        return jsonResponse(
          { error: "access_denied", error_description: "Cuenta no autorizada para usar el servidor MCP." },
          403,
          corsHeaders(),
        );
      }

      // Consumo atómico de un solo uso
      const markUsed = await env.DB.prepare(
        "UPDATE oauth_auth_codes SET used_at = ? WHERE code_hash = ? AND used_at IS NULL",
      )
        .bind(nowIso, codeHash)
        .run();
      if ((markUsed.meta?.changes || 0) !== 1) {
        return jsonResponse(
          { error: "invalid_grant", error_description: "Código ya utilizado." },
          400,
          corsHeaders(),
        );
      }

      const { scopes } = filterAllowedScopes(row.scope, env);
      const tokens = await issueOAuthTokens(env, {
        clientId: row.client_id,
        userId: row.user_id,
        scope: scopes.join(" "),
      });
      return jsonResponse(tokens, 200, corsHeaders());
    }

    if (grantType === "refresh_token") {
      const refreshToken = String(params.refresh_token || "").trim();
      if (!refreshToken || !clientId) {
        return jsonResponse(
          { error: "invalid_request", error_description: "Faltan refresh_token o client_id." },
          400,
          corsHeaders(),
        );
      }

      const refreshHash = await sha256Hex(refreshToken);
      const nowIso = new Date().toISOString();
      const row = await env.DB.prepare(
        `SELECT * FROM oauth_tokens
         WHERE refresh_token_hash = ? AND revoked_at IS NULL AND refresh_expires_at > ?
         LIMIT 1`,
      )
        .bind(refreshHash, nowIso)
        .first();

      if (!row || row.client_id !== clientId) {
        return jsonResponse(
          { error: "invalid_grant", error_description: "Refresh token inválido, revocado o expirado." },
          400,
          corsHeaders(),
        );
      }

      const refreshUser = await env.DB.prepare("SELECT id, email FROM users WHERE id = ? LIMIT 1")
        .bind(row.user_id)
        .first();
      if (!isMcpUserAllowed(refreshUser, env)) {
        return jsonResponse(
          { error: "access_denied", error_description: "Cuenta no autorizada para usar el servidor MCP." },
          403,
          corsHeaders(),
        );
      }

      // Rotación segura: revocar token anterior antes de emitir el nuevo
      await env.DB.prepare("UPDATE oauth_tokens SET revoked_at = ? WHERE access_token_hash = ?")
        .bind(nowIso, row.access_token_hash)
        .run();

      const { scopes } = filterAllowedScopes(row.scope, env);
      const tokens = await issueOAuthTokens(env, {
        clientId: row.client_id,
        userId: row.user_id,
        scope: scopes.join(" "),
      });
      return jsonResponse(tokens, 200, corsHeaders());
    }

    return jsonResponse(
      { error: "unsupported_grant_type", error_description: "Solo se soporta authorization_code y refresh_token." },
      400,
      corsHeaders(),
    );
  } catch (err) {
    console.error("POST /api/oauth/token error:", err);
    return jsonResponse({ error: "server_error" }, 500, corsHeaders());
  }
}
