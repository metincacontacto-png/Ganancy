// GET /.well-known/oauth-authorization-server (RFC 8414)
import { jsonResponse } from "../api/_lib/http.js";
import { corsHeaders, getCanonicalOrigin, getSupportedScopes } from "../api/_lib/oauth.js";

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const origin = getCanonicalOrigin(request);
  return jsonResponse(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/api/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      registration_endpoint: `${origin}/api/oauth/register`,
      revocation_endpoint: `${origin}/api/oauth/revoke`,
      response_types_supported: ["code"],
      response_modes_supported: ["query"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: getSupportedScopes(env),
    },
    200,
    corsHeaders({ "cache-control": "public, max-age=300" }),
  );
}
