// /api/activos — CRUD de activos del usuario autenticado en D1.
import { requireAuth } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body?.category_id || !body?.name) {
      return jsonResponse({ error: "Faltan category_id o name." }, 400);
    }

    const id = crypto.randomUUID();
    const value = Number(body.value || 0);
    const categoryName = String(body.category_name || "");
    const nowIso = new Date().toISOString();

    await env.DB.prepare(
      "INSERT INTO activos (id, user_id, category_id, category_name, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(id, auth.user.id, String(body.category_id), categoryName, String(body.name), value, nowIso)
      .run();

    return jsonResponse(
      { item: { id, category_id: String(body.category_id), category_name: categoryName, name: String(body.name), value } },
      201,
    );
  } catch (err) {
    console.error("POST /api/activos error:", err);
    return jsonResponse({ error: "Error al guardar el activo." }, 500);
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
    if (body.category_id !== undefined) {
      sets.push("category_id = ?");
      params.push(String(body.category_id));
    }
    if (body.category_name !== undefined) {
      sets.push("category_name = ?");
      params.push(String(body.category_name));
    }
    if (sets.length === 0) return jsonResponse({ error: "No hay campos para actualizar." }, 400);

    params.push(String(body.id), auth.user.id);
    const res = await env.DB.prepare(
      `UPDATE activos SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`,
    )
      .bind(...params)
      .run();

    return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
  } catch (err) {
    console.error("PATCH /api/activos error:", err);
    return jsonResponse({ error: "Error al actualizar el activo." }, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const categoryId = url.searchParams.get("category_id");

    if (id) {
      const res = await env.DB.prepare("DELETE FROM activos WHERE id = ? AND user_id = ?")
        .bind(id, auth.user.id)
        .run();
      return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
    }
    if (categoryId) {
      const res = await env.DB.prepare("DELETE FROM activos WHERE category_id = ? AND user_id = ?")
        .bind(categoryId, auth.user.id)
        .run();
      return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
    }
    return jsonResponse({ error: "Falta id o category_id." }, 400);
  } catch (err) {
    console.error("DELETE /api/activos error:", err);
    return jsonResponse({ error: "Error al eliminar el activo." }, 500);
  }
}
