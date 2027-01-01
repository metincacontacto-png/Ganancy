// POST /api/oauth/register — Dynamic Client Registration (RFC 7591) para clientes MCP como Claude.
import { randomToken } from "../_lib/auth.js";
import { jsonResponse, readJson } from "../_lib/http.js";
import { corsHeaders, isValidRedirectUri } from "../_lib/oauth.js";

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.DB) {
      return jsonResponse({ error: "server_error", error_description: "Base de datos no configurada." }, 503, corsHeaders());
    }

    const body = await readJson(request);
    if (!body || !Array.isArray(body.redirect_uris) || body.redirect_uris.length === 0) {
      return jsonResponse(
        { error: "invalid_redirect_uri", error_description: "Debes proporcionar al menos un redirect_uri válido." },
        400,
        corsHeaders(),
      );
    }

    const redirectUris = body.redirect_uris.map((u) => String(u).trim());
    if (redirectUris.length > 10 || !redirectUris.every(isValidRedirectUri)) {
      return jsonResponse(
        { error: "invalid_redirect_uri", error_description: "Todos los redirect_uris deben usar HTTPS (o localhost para pruebas)." },
        400,
        corsHeaders(),
      );
    }

    const clientName = String(body.client_name || "Asistente MCP").trim().slice(0, 100) || "Asistente MCP";
    const clientId = `mcp_${randomToken(18)}`;
    const grantTypes = ["authorization_code", "refresh_token"];
    const nowIso = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO oauth_clients (
        client_id, client_name, redirect_uris, grant_types, token_endpoint_auth_method, created_at
      ) VALUES (?, ?, ?, ?, 'none', ?)`,
    )
      .bind(clientId, clientName, JSON.stringify(redirectUris), JSON.stringify(grantTypes), nowIso)
      .run();

    return jsonResponse(
      {
        client_id: clientId,
        client_name: clientName,
        redirect_uris: redirectUris,
        grant_types: grantTypes,
        response_types: ["code"],
        token_endpoint_auth_method: "none",
      },
      201,
      corsHeaders(),
    );
  } catch (err) {
    console.error("POST /api/oauth/register error:", err);
    return jsonResponse(
      { error: "server_error", error_description: "No se pudo registrar el cliente OAuth." },
      500,
      corsHeaders(),
    );
  }
}
