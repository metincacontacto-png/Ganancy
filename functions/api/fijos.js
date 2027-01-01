// /api/fijos — CRUD de ingresos/egresos fijos y variables en D1.
import { requireAuth } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";

const VALID_TYPES = new Set([
  "ingreso_fijo",
  "egreso_fijo",
  "ingreso_variable",
  "egreso_variable",
]);

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body?.name || !VALID_TYPES.has(body.type)) {
      return jsonResponse({ error: "Tipo o nombre inválido." }, 400);
    }

    const id = crypto.randomUUID();
    const value = Number(body.value || 0);
    await env.DB.prepare(
      "INSERT INTO ingresos_egresos_fijos (id, user_id, type, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
      .bind(id, auth.user.id, body.type, String(body.name), value, new Date().toISOString())
      .run();

    return jsonResponse({ item: { id, type: body.type, name: String(body.name), value } }, 201);
  } catch (err) {
    console.error("POST /api/fijos error:", err);
    return jsonResponse({ error: "Error al guardar el ítem." }, 500);
  }
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body?.id) return jsonResponse({ error: "Falta id." }, 400);

    const sets = [];
    const params = [];
    if (body.name !== undefined) {
      sets.push("name = ?");
      params.push(String(body.name));
    }
    if (body.value !== undefined) {
      sets.push("value = ?");
      params.push(Number(body.value || 0));
    }
    if (body.type !== undefined) {
      if (!VALID_TYPES.has(body.type)) return jsonResponse({ error: "Tipo inválido." }, 400);
      sets.push("type = ?");
      params.push(body.type);
    }
    if (sets.length === 0) return jsonResponse({ error: "No hay campos para actualizar." }, 400);

    params.push(String(body.id), auth.user.id);
    const res = await env.DB.prepare(
      `UPDATE ingresos_egresos_fijos SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`,
    )
      .bind(...params)
      .run();

    return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
  } catch (err) {
    console.error("PATCH /api/fijos error:", err);
    return jsonResponse({ error: "Error al actualizar el ítem." }, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const id = new URL(request.url).searchParams.get("id");
    if (!id) return jsonResponse({ error: "Falta id." }, 400);

    const res = await env.DB.prepare(
      "DELETE FROM ingresos_egresos_fijos WHERE id = ? AND user_id = ?",
    )
      .bind(id, auth.user.id)
      .run();
    return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
  } catch (err) {
    console.error("DELETE /api/fijos error:", err);
    return jsonResponse({ error: "Error al eliminar el ítem." }, 500);
  }
}
