// GET / PUT /api/landing-config — Lee (público) o guarda (solo admin) la configuración de la landing en D1.
import { requireAdmin } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";

export async function onRequestGet(context) {
  const { env } = context;

  try {
    if (!env?.DB) return jsonResponse({ data: null }, 200);
    const row = await env.DB.prepare("SELECT data FROM landing_config WHERE id = 'default' LIMIT 1").first();
    if (!row?.data) return jsonResponse({ data: null }, 200);
    try {
      return jsonResponse({ data: JSON.parse(row.data) }, 200);
    } catch {
      return jsonResponse({ data: null }, 200);
    }
  } catch (err) {
    console.error("GET /api/landing-config error:", err);
    return jsonResponse({ data: null }, 200);
  }
}

export async function onRequestPut(context) {
  const { request, env } = context;

  try {
    const auth = await requireAdmin(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body || typeof body.data !== "object" || body.data === null) {
      return jsonResponse({ error: "Falta objeto data para guardar." }, 400);
    }

    const serialized = JSON.stringify(body.data);
    const nowIso = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO landing_config (id, data, updated_at)
       VALUES ('default', ?, ?)
       ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`,
    )
      .bind(serialized, nowIso)
      .run();

    return jsonResponse({ ok: true, updated_at: nowIso }, 200);
  } catch (err) {
    console.error("PUT /api/landing-config error:", err);
    return jsonResponse({ error: "Error al guardar la configuración de la landing." }, 500);
  }
}
