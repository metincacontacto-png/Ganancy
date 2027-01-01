// GET /.well-known/oauth-protected-resource (RFC 9728)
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
      resource: `${origin}/mcp`,
      authorization_servers: [origin],
      bearer_methods_supported: ["header"],
      scopes_supported: getSupportedScopes(env),
      resource_documentation: `${origin}/terminos`,
    },
    200,
    corsHeaders({ "cache-control": "public, max-age=300" }),
  );
}
