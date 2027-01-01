// /api/flujos — CRUD de flujos históricos mensuales del usuario autenticado en D1.
import { requireAuth } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body?.month) return jsonResponse({ error: "Falta month." }, 400);

    const id = crypto.randomUUID();
    const ingresos = Number(body.ingresos || 0);
    const egresos = Number(body.egresos || 0);
    const balance = body.balance !== undefined ? Number(body.balance) : ingresos - egresos;
    const q = String(body.q || "");

    await env.DB.prepare(
      "INSERT INTO flujos_historicos (id, user_id, month, q, ingresos, egresos, balance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(id, auth.user.id, String(body.month), q, ingresos, egresos, balance, new Date().toISOString())
      .run();

    return jsonResponse({ flow: { id, month: String(body.month), q, ingresos, egresos, balance } }, 201);
  } catch (err) {
    console.error("POST /api/flujos error:", err);
    return jsonResponse({ error: "Error al crear flujo mensual." }, 500);
  }
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body?.id && !body?.month) {
      return jsonResponse({ error: "Falta id o month." }, 400);
    }

    const sets = [];
    const params = [];
    if (body.ingresos !== undefined) {
      sets.push("ingresos = ?");
      params.push(Number(body.ingresos || 0));
    }
    if (body.egresos !== undefined) {
      sets.push("egresos = ?");
      params.push(Number(body.egresos || 0));
    }
    if (body.balance !== undefined) {
      sets.push("balance = ?");
      params.push(Number(body.balance || 0));
    }
    if (body.q !== undefined) {
      sets.push("q = ?");
      params.push(String(body.q));
    }
    if (sets.length === 0) return jsonResponse({ error: "No hay campos para actualizar." }, 400);

    let where;
    if (body.id) {
      where = "id = ? AND user_id = ?";
      params.push(String(body.id), auth.user.id);
    } else {
      where = "month = ? AND user_id = ?";
      params.push(String(body.month), auth.user.id);
    }

    const res = await env.DB.prepare(`UPDATE flujos_historicos SET ${sets.join(", ")} WHERE ${where}`)
      .bind(...params)
      .run();

    return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
  } catch (err) {
    console.error("PATCH /api/flujos error:", err);
    return jsonResponse({ error: "Error al actualizar flujo mensual." }, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    const month = url.searchParams.get("month");

    if (id) {
      const res = await env.DB.prepare("DELETE FROM flujos_historicos WHERE id = ? AND user_id = ?")
        .bind(id, auth.user.id)
        .run();
      return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
    }
    if (month) {
      const res = await env.DB.prepare("DELETE FROM flujos_historicos WHERE month = ? AND user_id = ?")
        .bind(month, auth.user.id)
        .run();
      return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
    }
    return jsonResponse({ error: "Falta id o month." }, 400);
  } catch (err) {
    console.error("DELETE /api/flujos error:", err);
    return jsonResponse({ error: "Error al eliminar flujo mensual." }, 500);
  }
}
