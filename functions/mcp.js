// Cloudflare Pages Function — Servidor MCP Remoto de Ganancy (Streamable HTTP / JSON-RPC 2.0)
// URL canónica: https://ganancy.cl/mcp

import { jsonResponse } from "./api/_lib/http.js";
import {
  authenticateBearerToken,
  corsHeaders,
  getCanonicalOrigin,
  getSupportedScopes,
} from "./api/_lib/oauth.js";
import { executeMcpTool, getToolDefinitions } from "./api/_lib/mcpTools.js";

const SERVER_INFO = {
  name: "ganancy-mcp",
  version: "1.0.0",
};

const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

function unauthorizedResponse(request, env, errorDescription = "Autenticación OAuth Bearer requerida.") {
  const origin = getCanonicalOrigin(request);
  const scopeList = getSupportedScopes(env).join(" ");
  const wwwAuth = `Bearer realm="ganancy-mcp", resource_metadata="${origin}/.well-known/oauth-protected-resource", scope="${scopeList}"`;
  return jsonResponse(
    { error: "invalid_token", error_description: errorDescription },
    401,
    corsHeaders({ "www-authenticate": wwwAuth }),
  );
}

function rpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const auth = await authenticateBearerToken(request, env);
  if (!auth) {
    return unauthorizedResponse(request, env);
  }
  // Streamable HTTP: GET sin SSE persistente devuelve 405 según especificación MCP cuando el servidor usa POST JSON
  return jsonResponse(
    {
      server: SERVER_INFO,
      transport: "streamable-http-json",
      scopes: Array.from(auth.scopes),
    },
    200,
    corsHeaders(),
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.DB) {
      return jsonResponse(rpcError(null, -32603, "Base de datos D1 no configurada."), 503, corsHeaders());
    }

    const auth = await authenticateBearerToken(request, env);
    if (!auth) {
      return unauthorizedResponse(request, env);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(rpcError(null, -32700, "JSON inválido."), 400, corsHeaders());
    }

    const handleSingle = async (msg) => {
      if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
        return rpcError(msg?.id ?? null, -32600, "Solicitud JSON-RPC 2.0 inválida.");
      }

      const { id, method, params = {} } = msg;

      // Notificaciones (sin id)
      if (method === "notifications/initialized" || method === "notifications/cancelled") {
        return null;
      }

      if (method === "initialize") {
        const requestedVersion = params?.protocolVersion;
        const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
          ? requestedVersion
          : SUPPORTED_PROTOCOL_VERSIONS[0];
        return rpcResult(id, {
          protocolVersion,
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: SERVER_INFO,
        });
      }

      if (method === "ping") {
        return rpcResult(id, {});
      }

      if (method === "tools/list") {
        return rpcResult(id, {
          tools: getToolDefinitions(env, auth.scopes),
        });
      }

      if (method === "tools/call") {
        const toolName = String(params?.name || "");
        const toolArgs = params?.arguments || {};
        try {
          const data = await executeMcpTool({
            env,
            authContext: auth,
            toolName,
            args: toolArgs,
          });
          return rpcResult(id, {
            content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
            structuredContent: data,
            isError: false,
          });
        } catch (err) {
          if (err?.code === -32601) {
            return rpcError(id, -32601, err.message);
          }
          return rpcResult(id, {
            content: [{ type: "text", text: JSON.stringify({ error: err.message || "Error ejecutando herramienta." }) }],
            isError: true,
          });
        }
      }

      return rpcError(id, -32601, `Método MCP no soportado: ${method}`);
    };

    if (Array.isArray(body)) {
      const responses = [];
      for (const item of body) {
        const res = await handleSingle(item);
        if (res !== null) responses.push(res);
      }
      if (responses.length === 0) {
        return new Response(null, { status: 202, headers: corsHeaders() });
      }
      return jsonResponse(responses, 200, corsHeaders());
    }

    const result = await handleSingle(body);
    if (result === null) {
      return new Response(null, { status: 202, headers: corsHeaders() });
    }
    return jsonResponse(result, 200, corsHeaders());
  } catch (err) {
    console.error("POST /mcp error:", err);
    return jsonResponse(rpcError(null, -32603, "Error interno en servidor MCP."), 500, corsHeaders());
  }
}
