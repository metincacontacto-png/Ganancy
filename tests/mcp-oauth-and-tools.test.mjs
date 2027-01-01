import test from "node:test";
import assert from "node:assert/strict";
import { createMockEnv, extractCookiePair } from "./helpers/mockEnv.mjs";
import { computeS256Challenge } from "../functions/api/_lib/oauth.js";
import { onRequestPost as registerUserPost } from "../functions/api/auth/register.js";
import { onRequestGet as protectedResourceGet } from "../functions/.well-known/oauth-protected-resource.js";
import { onRequestGet as authServerGet } from "../functions/.well-known/oauth-authorization-server.js";
import { onRequestPost as oauthRegisterPost } from "../functions/api/oauth/register.js";
import {
  onRequestGet as oauthAuthorizeGet,
  onRequestPost as oauthAuthorizePost,
} from "../functions/api/oauth/authorize.js";
import { onRequestPost as oauthTokenPost } from "../functions/api/oauth/token.js";
import { onRequestPost as oauthRevokePost } from "../functions/api/oauth/revoke.js";
import { onRequestPost as mcpPost } from "../functions/mcp.js";

async function createAccount(env, email, displayName) {
  const res = await registerUserPost({
    request: new Request("https://ganancy.cl/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "PasswordSegura2027!", displayName }),
    }),
    env,
  });
  assert.equal(res.status, 201);
  const { user } = await res.json();
  return { user, sessionCookie: extractCookiePair(res, "ganancy_session") };
}

async function registerOAuthClient(env, name = "Claude Test") {
  const res = await oauthRegisterPost({
    request: new Request("https://ganancy.cl/api/oauth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        client_name: name,
        redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
      }),
    }),
    env,
  });
  assert.equal(res.status, 201);
  return res.json();
}

async function runPkceOAuthFlow(env, { client, sessionCookie, scope = "finance:read", grantScopes = null }) {
  const redirectUri = client.redirect_uris[0];
  const verifier = "v".repeat(48) + Math.random().toString(36).slice(2) + "x".repeat(20);
  const challenge = await computeS256Challenge(verifier);
  const state = "st_" + Math.random().toString(36).slice(2);

  // 1. GET /api/oauth/authorize -> consent HTML + CSRF cookie
  const authUrl = new URL("https://ganancy.cl/api/oauth/authorize");
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", client.client_id);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", scope);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  const getRes = await oauthAuthorizeGet({
    request: new Request(authUrl.toString(), { headers: { cookie: sessionCookie } }),
    env,
  });
  assert.equal(getRes.status, 200);
  const html = await getRes.text();
  const csrfMatch = html.match(/name="csrf_token"\s+value="([^"]+)"/);
  assert.ok(csrfMatch, "Consent screen must include csrf_token");
  const csrfCookie = extractCookiePair(getRes, "ganancy_oauth_csrf");
  assert.ok(csrfCookie);

  // 2. POST /api/oauth/authorize (approve) -> 302 with code
  const form = new FormData();
  form.append("csrf_token", csrfMatch[1]);
  form.append("response_type", "code");
  form.append("client_id", client.client_id);
  form.append("redirect_uri", redirectUri);
  form.append("state", state);
  form.append("code_challenge", challenge);
  form.append("code_challenge_method", "S256");
  for (const sc of grantScopes || scope.split(" ")) {
    form.append("granted_scopes", sc);
  }
  form.append("decision", "approve");

  const postRes = await oauthAuthorizePost({
    request: new Request("https://ganancy.cl/api/oauth/authorize", {
      method: "POST",
      headers: { cookie: `${sessionCookie}; ${csrfCookie}` },
      body: form,
    }),
    env,
  });
  assert.equal(postRes.status, 302);
  const redirectBack = new URL(postRes.headers.get("location"));
  assert.equal(redirectBack.searchParams.get("state"), state);
  const code = redirectBack.searchParams.get("code");
  assert.ok(code);

  // 3. Exchange code + PKCE verifier at /api/oauth/token
  const tokRes = await oauthTokenPost({
    request: new Request("https://ganancy.cl/api/oauth/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: client.client_id,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      }),
    }),
    env,
  });
  assert.equal(tokRes.status, 200);
  const tokens = await tokRes.json();
  assert.ok(tokens.access_token.startsWith("gny_at_"));
  return { tokens, code, verifier, redirectUri };
}

async function callMcp(env, accessToken, method, params = {}, id = 1) {
  const headers = { "content-type": "application/json" };
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  const res = await mcpPost({
    request: new Request("https://ganancy.cl/mcp", {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    }),
    env,
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
}

async function seedTwoFictionalAccounts(env) {
  const ana = await createAccount(env, "ana.ficticia@pyme-a.cl", "Ana Pyme A");
  const bruno = await createAccount(env, "bruno.ficticio@pyme-b.cl", "Bruno Pyme B");
  const now = new Date().toISOString();

  await env.DB.batch([
    // Datos de Ana (cuenta ficticia 1)
    env.DB.prepare(
      "INSERT INTO activos (id, user_id, category_id, category_name, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind("act-ana-1", ana.user.id, "equipos", "Equipos tecnológicos", "MacBook Ana [Empresa] ||| [{\"data\":\"/api/files/secret\"}]", 1800000, now),
    env.DB.prepare(
      `INSERT INTO deudas (id, user_id, name, total_original, interes, total, cuota_actual, cuotas_totales, monto_mensual, prepago, completed, details, tipo, fecha_vencimiento, cuotas, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      "deuda-ana-1", ana.user.id, "Crédito Pyme Ana [Empresa]", 2400000, 0, 2400000, 2, 12, 200000, 2000000, 0,
      "Pagar con tarjeta 4532-1234-5678-9012 o cta cte 00123456789 [StartMonth: Nov 2026]",
      "fija", "2027-01-15", JSON.stringify([true, true, false, false, false, false, false, false, false, false, false, false]), now,
    ),
    env.DB.prepare(
      "INSERT INTO ingresos_egresos_fijos (id, user_id, type, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind("fijo-ana-1", ana.user.id, "ingreso_fijo", "Contrato Cliente Ana [Empresa]", 3000000, now),
    env.DB.prepare(
      "INSERT INTO ingresos_egresos_fijos (id, user_id, type, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind("fijo-ana-2", ana.user.id, "egreso_fijo", "Arriendo Oficina Ana [Empresa]", 700000, now),
    env.DB.prepare(
      "INSERT INTO flujos_historicos (id, user_id, month, q, ingresos, egresos, balance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind("flujo-ana-1", ana.user.id, "Ene 2027", "Q1", 1500000, 500000, 1000000, now),
    env.DB.prepare(
      `INSERT INTO detalles_mensuales (id, user_id, month, type, name, value, iva, paid, is_variable, due_date, receipt_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind("det-ana-1", ana.user.id, "Ene 2027", "ingreso", "Factura Diseño Ana [Empresa] ||| category:ventas", 1500000, 239496, 1, 0, "2027-01-10", "/api/files/receipts/ana/secret.jpg", now),
    env.DB.prepare(
      `INSERT INTO detalles_mensuales (id, user_id, month, type, name, value, iva, paid, is_variable, due_date, receipt_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind("det-ana-2", ana.user.id, "Ene 2027", "egreso", "Supermercado Casa Ana [Personal] ||| category:alimentacion", 500000, 0, 0, 1, "2027-01-12", null, now),

    // Datos de Bruno (cuenta ficticia 2 — montos y nombres completamente distintos)
    env.DB.prepare(
      "INSERT INTO activos (id, user_id, category_id, category_name, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).bind("act-bruno-1", bruno.user.id, "muebles", "Muebles", "Bodega Secreta Bruno [Empresa]", 9900000, now),
    env.DB.prepare(
      `INSERT INTO deudas (id, user_id, name, total_original, interes, total, cuota_actual, cuotas_totales, monto_mensual, prepago, completed, details, tipo, fecha_vencimiento, cuotas, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      "deuda-bruno-1", bruno.user.id, "Leasing Camioneta Bruno [Empresa]", 12000000, 0, 12000000, 1, 24, 500000, 11000000, 0,
      "Deuda confidencial de Bruno", "fija", "2027-01-20", JSON.stringify([true, false]), now,
    ),
    env.DB.prepare(
      "INSERT INTO flujos_historicos (id, user_id, month, q, ingresos, egresos, balance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind("flujo-bruno-1", bruno.user.id, "Ene 2027", "Q1", 8800000, 1200000, 7600000, now),
    env.DB.prepare(
      `INSERT INTO detalles_mensuales (id, user_id, month, type, name, value, iva, paid, is_variable, due_date, receipt_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind("det-bruno-1", bruno.user.id, "Ene 2027", "ingreso", "Venta Confidencial Bruno [Empresa] ||| category:ventas", 8800000, 0, 1, 0, "2027-01-05", null, now),
  ]);

  return { ana, bruno };
}

test("Fase 1 (Solo Lectura): OAuth PKCE S256, descubrimiento y aislamiento total entre 2 cuentas ficticias", async () => {
  const env = createMockEnv({ MCP_ALLOW_WRITE: "false", MCP_ALLOWED_EMAILS: "*" });
  try {
    // 1. Metadata solo anuncia finance:read en Fase 1 y exige PKCE S256
    const pr = await (await protectedResourceGet({ request: new Request("https://ganancy.cl/.well-known/oauth-protected-resource"), env })).json();
    assert.equal(pr.resource, "https://ganancy.cl/mcp");
    assert.deepEqual(pr.scopes_supported, ["finance:read"]);

    const asMeta = await (await authServerGet({ request: new Request("https://ganancy.cl/.well-known/oauth-authorization-server"), env })).json();
    assert.deepEqual(asMeta.code_challenge_methods_supported, ["S256"]);
    assert.deepEqual(asMeta.scopes_supported, ["finance:read"]);

    // 2. Sin token -> 401 con WWW-Authenticate resource_metadata
    const unauth = await callMcp(env, null, "tools/list");
    assert.equal(unauth.status, 401);
    assert.ok(unauth.headers.get("www-authenticate").includes("oauth-protected-resource"));

    const { ana, bruno } = await seedTwoFictionalAccounts(env);
    const client = await registerOAuthClient(env, "Claude Desktop");

    // 3. PKCE plain rechazado
    const badPkceUrl = `https://ganancy.cl/api/oauth/authorize?response_type=code&client_id=${client.client_id}&redirect_uri=${encodeURIComponent(client.redirect_uris[0])}&code_challenge=abc&code_challenge_method=plain&scope=finance:read`;
    const badPkceRes = await oauthAuthorizeGet({
      request: new Request(badPkceUrl, { headers: { cookie: ana.sessionCookie } }),
      env,
    });
    assert.equal(badPkceRes.status, 302);
    assert.equal(new URL(badPkceRes.headers.get("location")).searchParams.get("error"), "invalid_request");

    // 4. Ambos usuarios autorizan por separado con PKCE S256
    const flowAna = await runPkceOAuthFlow(env, { client, sessionCookie: ana.sessionCookie, scope: "finance:read" });
    const flowBruno = await runPkceOAuthFlow(env, { client, sessionCookie: bruno.sessionCookie, scope: "finance:read" });

    // Reutilizar el código de autorización falla (un solo uso)
    const replayRes = await oauthTokenPost({
      request: new Request("https://ganancy.cl/api/oauth/token", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: flowAna.code,
          client_id: client.client_id,
          redirect_uri: flowAna.redirectUri,
          code_verifier: flowAna.verifier,
        }),
      }),
      env,
    });
    assert.equal(replayRes.status, 400);

    // 5. tools/list en Fase 1 expone SOLO las 5 herramientas de lectura
    const listAna = await callMcp(env, flowAna.tokens.access_token, "tools/list");
    const toolNames = listAna.body.result.tools.map((t) => t.name);
    assert.deepEqual(toolNames, [
      "resumen_financiero",
      "listar_movimientos",
      "listar_deudas",
      "listar_activos",
      "flujo_proyectado",
    ]);

    // 6. Ana consulta sus datos (incluso intentando inyectar user_id de Bruno) -> solo ve datos de Ana
    const resAnaNegocio = await callMcp(env, flowAna.tokens.access_token, "tools/call", {
      name: "resumen_financiero",
      arguments: { mes: "2027-01", contexto: "negocio", user_id: bruno.user.id },
    });
    assert.equal(resAnaNegocio.body.result.isError, false);
    assert.equal(resAnaNegocio.body.result.structuredContent.ingresos_totales, 1500000);
    assert.equal(resAnaNegocio.body.result.structuredContent.egresos_totales, 0);

    const resAnaConsolidado = await callMcp(env, flowAna.tokens.access_token, "tools/call", {
      name: "resumen_financiero",
      arguments: { mes: "Ene 2027", contexto: "consolidado" },
    });
    assert.equal(resAnaConsolidado.body.result.structuredContent.ingresos_totales, 1500000);
    assert.equal(resAnaConsolidado.body.result.structuredContent.egresos_totales, 500000);

    const movsAna = await callMcp(env, flowAna.tokens.access_token, "tools/call", {
      name: "listar_movimientos",
      arguments: { desde: "2027-01-01", hasta: "2027-01-31", tipo: "todos", contexto: "consolidado", limite: 10 },
    });
    assert.equal(movsAna.body.result.structuredContent.total_encontrados, 2);
    const movsAnaText = JSON.stringify(movsAna.body.result.structuredContent);
    assert.equal(movsAnaText.includes("Bruno"), false);
    assert.equal(movsAnaText.includes("secret.jpg"), false); // No expone receipt_url

    // Deudas de Ana: redacta tarjeta y cuenta bancaria, y NO muestra la deuda de Bruno
    const deudasAna = await callMcp(env, flowAna.tokens.access_token, "tools/call", {
      name: "listar_deudas",
      arguments: {},
    });
    const deudasAnaData = deudasAna.body.result.structuredContent;
    assert.equal(deudasAnaData.cantidad, 1);
    assert.equal(deudasAnaData.deudas[0].nombre, "Crédito Pyme Ana");
    assert.equal(deudasAnaData.deudas[0].notas.includes("4532"), false);
    assert.equal(deudasAnaData.deudas[0].notas.includes("00123456789"), false);
    assert.ok(deudasAnaData.deudas[0].notas.includes("[TARJETA_REDACTADA]"));
    assert.ok(deudasAnaData.deudas[0].notas.includes("[REDACTADO]"));

    // Activos de Ana: limpia adjuntos internos y NO muestra activos de Bruno
    const activosAna = await callMcp(env, flowAna.tokens.access_token, "tools/call", {
      name: "listar_activos",
      arguments: {},
    });
    assert.equal(activosAna.body.result.structuredContent.patrimonio_activos_total, 1800000);
    assert.equal(JSON.stringify(activosAna.body.result.structuredContent).includes("Bruno"), false);
    assert.equal(JSON.stringify(activosAna.body.result.structuredContent).includes("/api/files/"), false);

    // Flujo proyectado de Ana
    const proyAna = await callMcp(env, flowAna.tokens.access_token, "tools/call", {
      name: "flujo_proyectado",
      arguments: { meses: 3 },
    });
    assert.equal(proyAna.body.result.structuredContent.proyeccion.length, 3);
    assert.equal(proyAna.body.result.structuredContent.proyeccion[0].ingresos_estimados, 3000000);
    assert.equal(proyAna.body.result.structuredContent.proyeccion[0].cuotas_deudas_estimadas, 200000);

    // 7. Bruno consulta sus datos -> solo ve datos de Bruno (cero de Ana)
    const activosBruno = await callMcp(env, flowBruno.tokens.access_token, "tools/call", {
      name: "listar_activos",
      arguments: { user_id: ana.user.id },
    });
    assert.equal(activosBruno.body.result.structuredContent.patrimonio_activos_total, 9900000);
    assert.equal(JSON.stringify(activosBruno.body.result.structuredContent).includes("Ana"), false);

    // 8. En Fase 1, llamar registrar_movimiento es bloqueado
    const blockedWrite = await callMcp(env, flowAna.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: {
        fecha: "2027-01-15",
        tipo: "egreso",
        contexto: "negocio",
        detalle: "Insumos",
        total: 50000,
        iva: 7983,
        categoria: "servicios",
        idempotency_key: "idem-ro-1",
      },
    });
    assert.equal(blockedWrite.body.result.isError, true);
    assert.ok(blockedWrite.body.result.content[0].text.includes("solo lectura"));

    // 9. Historial de auditoría registró las llamadas de Ana y Bruno por separado
    const auditAna = await env.DB.prepare("SELECT * FROM mcp_audit_log WHERE user_id = ?").bind(ana.user.id).all();
    const auditBruno = await env.DB.prepare("SELECT * FROM mcp_audit_log WHERE user_id = ?").bind(bruno.user.id).all();
    assert.ok(auditAna.results.length >= 6);
    assert.equal(auditBruno.results.length, 1);

    // 10. Revocación de token bloquea accesos posteriores
    await oauthRevokePost({
      request: new Request("https://ganancy.cl/api/oauth/revoke", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: flowBruno.tokens.access_token }),
      }),
      env,
    });
    const afterRevoke = await callMcp(env, flowBruno.tokens.access_token, "tools/list");
    assert.equal(afterRevoke.status, 401);
  } finally {
    env.DB.close();
  }
});

test("Fase 2 (Escritura habilitada): scopes separados, vista previa 5 min, confirmación única, aislamiento cruzado e idempotencia", async () => {
  const env = createMockEnv({ MCP_ALLOW_WRITE: "true", MCP_ALLOWED_EMAILS: "*" });
  try {
    const { ana, bruno } = await seedTwoFictionalAccounts(env);
    const client = await registerOAuthClient(env, "Claude Write Test");

    // Token solo lectura para Ana
    const anaReadOnly = await runPkceOAuthFlow(env, {
      client,
      sessionCookie: ana.sessionCookie,
      scope: "finance:read",
    });
    // Token lectura + escritura para Ana y Bruno
    const anaWrite = await runPkceOAuthFlow(env, {
      client,
      sessionCookie: ana.sessionCookie,
      scope: "finance:read finance:write",
    });
    const brunoWrite = await runPkceOAuthFlow(env, {
      client,
      sessionCookie: bruno.sessionCookie,
      scope: "finance:read finance:write",
    });

    const movArgs = {
      fecha: "2027-01-18",
      tipo: "egreso",
      contexto: "negocio",
      detalle: "Hosting Cloudflare Pro",
      total: 119000,
      iva: 19000,
      categoria: "suscripciones",
      idempotency_key: "op-hosting-2027-01-18",
    };

    // 1. Token solo lectura NO puede escribir aunque MCP_ALLOW_WRITE sea true
    const deniedByScope = await callMcp(env, anaReadOnly.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: movArgs,
    });
    assert.equal(deniedByScope.body.result.isError, true);
    assert.ok(deniedByScope.body.result.content[0].text.includes("finance:write"));

    // 2. Paso 1: Ana solicita vista previa (sin confirmation_id) -> NO inserta todavía
    const previewRes = await callMcp(env, anaWrite.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: movArgs,
    });
    assert.equal(previewRes.body.result.isError, false);
    const preview = previewRes.body.result.structuredContent;
    assert.equal(preview.estado, "requiere_confirmacion");
    assert.equal(preview.valido_por_segundos, 300);
    assert.equal(preview.vista_previa.neto, 100000);
    assert.equal(preview.vista_previa.iva, 19000);
    assert.ok(preview.confirmation_id.startsWith("conf_"));

    const countBefore = await env.DB.prepare("SELECT COUNT(*) AS n FROM detalles_mensuales WHERE user_id = ?").bind(ana.user.id).first();
    assert.equal(countBefore.n, 2);

    // 3. Bruno intenta confirmar usando el confirmation_id de Ana -> RECHAZADO
    const crossConfirm = await callMcp(env, brunoWrite.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: { ...movArgs, confirmation_id: preview.confirmation_id },
    });
    assert.equal(crossConfirm.body.result.isError, true);
    assert.ok(crossConfirm.body.result.content[0].text.includes("no pertenece a tu cuenta"));

    // 4. Ana intenta alterar el monto al confirmar -> RECHAZADO
    const tamperedConfirm = await callMcp(env, anaWrite.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: { ...movArgs, total: 999000, confirmation_id: preview.confirmation_id },
    });
    assert.equal(tamperedConfirm.body.result.isError, true);

    // 5. Ana confirma exactamente la vista previa -> guarda en detalles_mensuales y actualiza flujos_historicos
    const confirmRes = await callMcp(env, anaWrite.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: { ...movArgs, confirmation_id: preview.confirmation_id },
    });
    assert.equal(confirmRes.body.result.isError, false);
    assert.equal(confirmRes.body.result.structuredContent.estado, "registrado");

    const countAfter = await env.DB.prepare("SELECT COUNT(*) AS n FROM detalles_mensuales WHERE user_id = ?").bind(ana.user.id).first();
    assert.equal(countAfter.n, 3);
    const updatedFlow = await env.DB.prepare("SELECT egresos FROM flujos_historicos WHERE user_id = ? AND month = 'Ene 2027'").bind(ana.user.id).first();
    assert.equal(updatedFlow.egresos, 619000);

    // 6. Reintento con el MISMO idempotency_key devuelve resultado previo sin duplicar
    const idemRetry = await callMcp(env, anaWrite.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: movArgs,
    });
    assert.equal(idemRetry.body.result.structuredContent.duplicado_evitado, true);
    const countAfterRetry = await env.DB.prepare("SELECT COUNT(*) AS n FROM detalles_mensuales WHERE user_id = ?").bind(ana.user.id).first();
    assert.equal(countAfterRetry.n, 3);

    // 7. Reutilizar el confirmation_id con otro idempotency_key falla (un solo uso)
    const reuseConf = await callMcp(env, anaWrite.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: { ...movArgs, idempotency_key: "op-otra-clave", confirmation_id: preview.confirmation_id },
    });
    assert.equal(reuseConf.body.result.isError, true);
    assert.ok(reuseConf.body.result.content[0].text.includes("ya fue utilizado"));

    // 8. confirmation_id expirado (> 5 min) es rechazado
    const preview2Res = await callMcp(env, anaWrite.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: { ...movArgs, idempotency_key: "op-expirada-1" },
    });
    const conf2 = preview2Res.body.result.structuredContent.confirmation_id;
    await env.DB.prepare("UPDATE mcp_pending_confirmations SET expires_at = ? WHERE confirmation_id = ?")
      .bind(new Date(Date.now() - 1000).toISOString(), conf2)
      .run();
    const expiredRes = await callMcp(env, anaWrite.tokens.access_token, "tools/call", {
      name: "registrar_movimiento",
      arguments: { ...movArgs, idempotency_key: "op-expirada-1", confirmation_id: conf2 },
    });
    assert.equal(expiredRes.body.result.isError, true);
    assert.ok(expiredRes.body.result.content[0].text.includes("expiró"));
  } finally {
    env.DB.close();
  }
});

test("Restricción por correo (MCP_ALLOWED_EMAILS): solo el dueño puede autorizar y otros correos reciben 403", async () => {
  const env = createMockEnv({
    MCP_ALLOW_WRITE: "false",
    MCP_ALLOWED_EMAILS: "metincacontacto@gmail.com,contacto@ganancy.cl",
  });
  try {
    const owner = await createAccount(env, "metincacontacto@gmail.com", "Dek");
    const outsider = await createAccount(env, "otro.usuario@ejemplo.cl", "Otro");
    const client = await registerOAuthClient(env, "Claude Restricted");
    const challenge = await computeS256Challenge("v".repeat(64));
    const authUrl = `https://ganancy.cl/api/oauth/authorize?response_type=code&client_id=${client.client_id}&redirect_uri=${encodeURIComponent(client.redirect_uris[0])}&code_challenge=${challenge}&code_challenge_method=S256&scope=finance:read`;

    // Otro correo bloqueado con 403
    const outsiderRes = await oauthAuthorizeGet({
      request: new Request(authUrl, { headers: { cookie: outsider.sessionCookie } }),
      env,
    });
    assert.equal(outsiderRes.status, 403);

    // Correo autorizado sí puede ver la pantalla de consentimiento y completar flujo
    const ownerFlow = await runPkceOAuthFlow(env, {
      client,
      sessionCookie: owner.sessionCookie,
      scope: "finance:read",
    });
    assert.ok(ownerFlow.tokens.access_token.startsWith("gny_at_"));
  } finally {
    env.DB.close();
  }
});
