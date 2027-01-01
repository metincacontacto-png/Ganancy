// GET / POST /api/oauth/authorize — Pantalla de consentimiento OAuth 2.1 + PKCE S256 de Ganancy.
import {
  constantTimeEqual,
  getSessionUser,
  randomToken,
  SESSION_COOKIE_NAME,
  sha256Hex,
} from "../_lib/auth.js";
import { jsonResponse, parseCookies } from "../_lib/http.js";
import {
  AUTH_CODE_TTL_SECONDS,
  escapeHtml,
  filterAllowedScopes,
  getCanonicalOrigin,
  isMcpUserAllowed,
  isWriteEnabled,
  SCOPE_READ,
  SCOPE_WRITE,
} from "../_lib/oauth.js";

async function computeSessionCsrfToken(request, { userId, clientId, redirectUri, codeChallenge }) {
  const cookies = parseCookies(request.headers.get("cookie"));
  const rawSession = cookies[SESSION_COOKIE_NAME] || "";
  if (!rawSession) return "";
  const sessionHash = await sha256Hex(rawSession);
  return sha256Hex(`ganancy_oauth_csrf_v2|${sessionHash}|${userId}|${clientId}|${redirectUri}|${codeChallenge}`);
}

async function validateAuthorizeParams(params, env) {
  const responseType = String(params.response_type || "");
  const clientId = String(params.client_id || "").trim();
  const redirectUri = String(params.redirect_uri || "").trim();
  const state = String(params.state || "");
  const codeChallenge = String(params.code_challenge || "").trim();
  const codeChallengeMethod = String(params.code_challenge_method || "").trim();
  const requestedScope = String(params.scope || "");

  if (!clientId || !redirectUri) {
    return { error: "Faltan client_id o redirect_uri.", status: 400 };
  }

  const client = await env.DB.prepare("SELECT * FROM oauth_clients WHERE client_id = ? LIMIT 1")
    .bind(clientId)
    .first();
  if (!client) {
    return { error: "Cliente OAuth no registrado.", status: 400 };
  }

  let registeredUris = [];
  try {
    registeredUris = JSON.parse(client.redirect_uris || "[]");
  } catch {
    registeredUris = [];
  }
  if (!registeredUris.includes(redirectUri)) {
    return { error: "redirect_uri no coincide con el cliente registrado.", status: 400 };
  }

  if (responseType !== "code") {
    return { redirectError: "unsupported_response_type", redirectUri, state };
  }

  if (codeChallengeMethod !== "S256" || codeChallenge.length < 43 || codeChallenge.length > 128) {
    return {
      redirectError: "invalid_request",
      redirectDescription: "PKCE S256 es obligatorio.",
      redirectUri,
      state,
    };
  }

  const { scopes, hadUnsupportedWrite } = filterAllowedScopes(requestedScope, env);
  if (scopes.length === 0) {
    return {
      redirectError: "invalid_scope",
      redirectDescription: hadUnsupportedWrite
        ? "El servidor MCP está en modo solo lectura (Fase 1)."
        : "Permiso solicitado no válido.",
      redirectUri,
      state,
    };
  }

  return {
    client,
    clientId,
    redirectUri,
    state,
    codeChallenge,
    codeChallengeMethod,
    scopes,
    hadUnsupportedWrite,
  };
}

function redirectWithOAuthError(redirectUri, error, description, state) {
  const target = new URL(redirectUri);
  target.searchParams.set("error", error);
  if (description) target.searchParams.set("error_description", description);
  if (state) target.searchParams.set("state", state);
  return new Response(null, {
    status: 302,
    headers: { location: target.toString(), "cache-control": "no-store" },
  });
}

function renderConsentHtml({
  clientName,
  userEmail,
  csrfToken,
  clientId,
  redirectUri,
  state,
  codeChallenge,
  scopes,
  writeEnabled,
}) {
  const canGrantWrite = writeEnabled && scopes.includes(SCOPE_WRITE);
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Autorizar acceso | Ganancy</title>
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      background: #0b1120; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; padding: 20px;
    }
    .card {
      width: 100%; max-width: 460px; background: #111827; border: 1px solid rgba(148,163,184,0.2);
      border-radius: 18px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.45);
    }
    .brand { font-weight: 800; font-size: 18px; letter-spacing: -0.02em; color: #38bdf8; margin-bottom: 14px; }
    h1 { font-size: 21px; margin: 0 0 8px 0; line-height: 1.25; }
    .sub { color: #94a3b8; font-size: 14px; margin: 0 0 18px 0; line-height: 1.45; }
    .account {
      background: rgba(56,189,248,0.08); border: 1px solid rgba(56,189,248,0.25);
      border-radius: 12px; padding: 10px 14px; font-size: 13px; margin-bottom: 18px;
    }
    .scope-box {
      border: 1px solid rgba(148,163,184,0.2); border-radius: 12px; padding: 12px 14px; margin-bottom: 10px;
      display: flex; gap: 10px; align-items: flex-start; background: rgba(15,23,42,0.6);
    }
    .scope-box strong { display: block; font-size: 14px; margin-bottom: 2px; }
    .scope-box span { color: #94a3b8; font-size: 12.5px; line-height: 1.4; }
    .badge {
      display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px;
      background: rgba(16,185,129,0.16); color: #34d399; margin-bottom: 12px;
    }
    .safety {
      font-size: 12px; color: #94a3b8; background: rgba(255,255,255,0.03);
      border-radius: 10px; padding: 10px 12px; margin: 14px 0 20px 0; line-height: 1.45;
    }
    .actions { display: flex; gap: 10px; }
    button {
      flex: 1; padding: 12px 16px; border-radius: 11px; font-size: 14px; font-weight: 700;
      cursor: pointer; border: none;
    }
    .btn-primary { background: #0a84ff; color: #fff; }
    .btn-secondary { background: transparent; color: #cbd5e1; border: 1px solid rgba(148,163,184,0.35); }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand">GANANCY · Conector MCP Seguro</div>
    <span class="badge">${writeEnabled ? "Lectura y escritura con confirmación" : "Modo Solo Lectura (Fase 1)"}</span>
    <h1>Autorizar a ${escapeHtml(clientName)}</h1>
    <p class="sub">Esta aplicación solicita conectarse de forma segura a tu cuenta de Ganancy mediante OAuth 2.1 con PKCE.</p>
    <div class="account">Cuenta conectada: <strong>${escapeHtml(userEmail)}</strong></div>

    <form method="POST" action="/api/oauth/authorize">
      <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken)}" />
      <input type="hidden" name="response_type" value="code" />
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="S256" />

      <label class="scope-box">
        <input type="checkbox" name="granted_scopes" value="${SCOPE_READ}" checked onclick="return false;" />
        <div>
          <strong>Lectura financiera (${SCOPE_READ})</strong>
          <span>Ver resúmenes mensuales, movimientos, deudas, activos y flujo proyectado únicamente de tu cuenta.</span>
        </div>
      </label>

      ${
        canGrantWrite
          ? `<label class="scope-box">
        <input type="checkbox" name="granted_scopes" value="${SCOPE_WRITE}" checked />
        <div>
          <strong>Registro de movimientos (${SCOPE_WRITE})</strong>
          <span>Proponer nuevos ingresos o egresos con vista previa y confirmación obligatoria de 5 minutos.</span>
        </div>
      </label>`
          : ""
      }

      <div class="safety">
        Protección activa: ninguna herramienta puede borrar registros, cambiar tu plan, mover dinero ni ver contraseñas o números de tarjeta. Cada consulta queda registrada en tu historial.
      </div>

      <div class="actions">
        <button type="submit" name="decision" value="deny" class="btn-secondary">Cancelar</button>
        <button type="submit" name="decision" value="approve" class="btn-primary">Autorizar acceso</button>
      </div>
    </form>
  </main>
</body>
</html>`;
}

export async function onRequestGet(context) {
  const { request, env } = context;

  try {
    if (!env?.DB) {
      return jsonResponse({ error: "server_error", error_description: "Base de datos no configurada." }, 503);
    }

    const url = new URL(request.url);
    const params = Object.fromEntries(url.searchParams.entries());
    const validated = await validateAuthorizeParams(params, env);

    if (validated.error) {
      return jsonResponse({ error: "invalid_request", error_description: validated.error }, validated.status);
    }
    if (validated.redirectError) {
      return redirectWithOAuthError(
        validated.redirectUri,
        validated.redirectError,
        validated.redirectDescription,
        validated.state,
      );
    }

    const user = await getSessionUser(request, env);
    if (!user) {
      const origin = getCanonicalOrigin(request);
      const returnPath = `${url.pathname}${url.search}`;
      const loginUrl = new URL("/", origin);
      loginUrl.searchParams.set("login", "1");
      loginUrl.searchParams.set("return_to", returnPath);
      return new Response(null, {
        status: 302,
        headers: { location: loginUrl.toString(), "cache-control": "no-store" },
      });
    }

    if (!isMcpUserAllowed(user, env)) {
      return jsonResponse(
        {
          error: "access_denied",
          error_description: "El servidor MCP de Ganancy está restringido actualmente al propietario de la plataforma.",
        },
        403,
      );
    }

    const csrfToken = await computeSessionCsrfToken(request, {
      userId: user.id,
      clientId: validated.clientId,
      redirectUri: validated.redirectUri,
      codeChallenge: validated.codeChallenge,
    });

    const html = renderConsentHtml({
      clientName: validated.client.client_name,
      userEmail: user.email,
      csrfToken,
      clientId: validated.clientId,
      redirectUri: validated.redirectUri,
      state: validated.state,
      codeChallenge: validated.codeChallenge,
      scopes: validated.scopes,
      writeEnabled: isWriteEnabled(env),
    });

    return new Response(html, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "x-frame-options": "DENY",
        // Sin form-action 'self' para que Chrome permita la redirección 302 de vuelta a claude.ai tras POST
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none';",
      },
    });
  } catch (err) {
    console.error("GET /api/oauth/authorize error:", err);
    return jsonResponse({ error: "server_error" }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    if (!env?.DB) {
      return jsonResponse({ error: "server_error" }, 503);
    }

    const user = await getSessionUser(request, env);
    if (!user) {
      return jsonResponse({ error: "unauthorized", error_description: "Debes iniciar sesión en Ganancy." }, 401);
    }
    if (!isMcpUserAllowed(user, env)) {
      return jsonResponse(
        {
          error: "access_denied",
          error_description: "El servidor MCP de Ganancy está restringido actualmente al propietario de la plataforma.",
        },
        403,
      );
    }

    const formData = await request.formData();
    const csrfSubmitted = String(formData.get("csrf_token") || "");

    const params = {
      response_type: String(formData.get("response_type") || ""),
      client_id: String(formData.get("client_id") || ""),
      redirect_uri: String(formData.get("redirect_uri") || ""),
      state: String(formData.get("state") || ""),
      code_challenge: String(formData.get("code_challenge") || ""),
      code_challenge_method: String(formData.get("code_challenge_method") || ""),
      scope: formData.getAll("granted_scopes").join(" ") || SCOPE_READ,
    };

    const validated = await validateAuthorizeParams(params, env);
    if (validated.error) {
      return jsonResponse({ error: "invalid_request", error_description: validated.error }, validated.status);
    }
    if (validated.redirectError) {
      return redirectWithOAuthError(
        validated.redirectUri,
        validated.redirectError,
        validated.redirectDescription,
        validated.state,
      );
    }

    const expectedCsrf = await computeSessionCsrfToken(request, {
      userId: user.id,
      clientId: validated.clientId,
      redirectUri: validated.redirectUri,
      codeChallenge: validated.codeChallenge,
    });

    if (!csrfSubmitted || !expectedCsrf || !constantTimeEqual(csrfSubmitted, expectedCsrf)) {
      return jsonResponse({ error: "invalid_request", error_description: "Token CSRF inválido o expirado." }, 403);
    }

    const decision = String(formData.get("decision") || "deny");
    if (decision !== "approve") {
      const target = new URL(validated.redirectUri);
      target.searchParams.set("error", "access_denied");
      if (validated.state) target.searchParams.set("state", validated.state);
      return new Response(null, {
        status: 302,
        headers: {
          location: target.toString(),
          "cache-control": "no-store",
        },
      });
    }

    const finalScopes = validated.scopes.includes(SCOPE_READ)
      ? validated.scopes
      : [SCOPE_READ, ...validated.scopes];
    const scopeStr = finalScopes.join(" ");

    const rawCode = `gny_code_${randomToken(32)}`;
    const codeHash = await sha256Hex(rawCode);
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const expIso = new Date(now + AUTH_CODE_TTL_SECONDS * 1000).toISOString();

    await env.DB.prepare(
      `INSERT INTO oauth_auth_codes (
        code_hash, client_id, user_id, redirect_uri, scope,
        code_challenge, code_challenge_method, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'S256', ?, ?)`,
    )
      .bind(
        codeHash,
        validated.clientId,
        user.id,
        validated.redirectUri,
        scopeStr,
        validated.codeChallenge,
        expIso,
        nowIso,
      )
      .run();

    const target = new URL(validated.redirectUri);
    target.searchParams.set("code", rawCode);
    if (validated.state) target.searchParams.set("state", validated.state);

    return new Response(null, {
      status: 302,
      headers: {
        location: target.toString(),
        "cache-control": "no-store",
      },
    });
  } catch (err) {
    console.error("POST /api/oauth/authorize error:", err);
    return jsonResponse({ error: "server_error" }, 500);
  }
}
