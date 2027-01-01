// POST /api/oauth/revoke — Revoca un access_token o refresh_token OAuth (RFC 7009).
import { sha256Hex } from "../_lib/auth.js";
import { jsonResponse } from "../_lib/http.js";
import { corsHeaders, parseOAuthRequestParams } from "../_lib/oauth.js";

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
    const token = String(params.token || "").trim();
    if (token) {
      const tokenHash = await sha256Hex(token);
      const nowIso = new Date().toISOString();
      await env.DB.prepare(
        `UPDATE oauth_tokens
         SET revoked_at = ?
         WHERE (access_token_hash = ? OR refresh_token_hash = ?) AND revoked_at IS NULL`,
      )
        .bind(nowIso, tokenHash, tokenHash)
        .run();
    }
    return jsonResponse({ revoked: true }, 200, corsHeaders());
  } catch (err) {
    console.error("POST /api/oauth/revoke error:", err);
    return jsonResponse({ error: "server_error" }, 500, corsHeaders());
  }
}
