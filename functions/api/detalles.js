// /api/detalles — CRUD (individual y por lote) de movimientos mensuales en D1.
import { requireAuth } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";

function normalizeDetailInput(raw) {
  const type = raw.type === "ingreso" ? "ingreso" : "egreso";
  return {
    id: crypto.randomUUID(),
    month: String(raw.month || ""),
    type,
    name: String(raw.name || ""),
    value: Number(raw.value || 0),
    paid: raw.paid ? 1 : 0,
    is_variable: raw.is_variable ?? raw.isVariable ? 1 : 0,
    due_date: raw.due_date ?? raw.dueDate ?? null,
    reminder_enabled: raw.reminder_enabled ?? raw.reminderEnabled ? 1 : 0,
    reminder_email: raw.reminder_email ?? raw.reminderEmail ?? null,
    reminder_time: String(raw.reminder_time ?? raw.reminderTime ?? "3_days_before"),
    receipt_url: raw.receipt_url ?? raw.receiptUrl ?? null,
  };
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body) return jsonResponse({ error: "Cuerpo JSON inválido." }, 400);

    const isBatch = Array.isArray(body.items);
    const list = isBatch ? body.items : [body];
    if (list.length === 0) return jsonResponse({ items: [] }, 200);

    const nowIso = new Date().toISOString();
    const created = [];
    const stmts = [];

    for (const raw of list) {
      if (!raw?.month || !raw?.name) {
        return jsonResponse({ error: "Cada movimiento requiere month y name." }, 400);
      }
      const d = normalizeDetailInput(raw);
      created.push({
        id: d.id,
        month: d.month,
        type: d.type,
        name: d.name,
        value: d.value,
        paid: Boolean(d.paid),
        isVariable: Boolean(d.is_variable),
        dueDate: d.due_date || "",
        reminderEnabled: Boolean(d.reminder_enabled),
        reminderEmail: d.reminder_email || "",
        reminderTime: d.reminder_time,
        receiptUrl: d.receipt_url || "",
      });
      stmts.push(
        env.DB.prepare(
          `INSERT INTO detalles_mensuales (
            id, user_id, month, type, name, value, paid, is_variable, due_date,
            reminder_enabled, reminder_email, reminder_time, receipt_url, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).bind(
          d.id,
          auth.user.id,
          d.month,
          d.type,
          d.name,
          d.value,
          d.paid,
          d.is_variable,
          d.due_date || null,
          d.reminder_enabled,
          d.reminder_email || null,
          d.reminder_time,
          d.receipt_url || null,
          nowIso,
        ),
      );
    }

    await env.DB.batch(stmts);
    return jsonResponse(isBatch ? { items: created } : { item: created[0] }, 201);
  } catch (err) {
    console.error("POST /api/detalles error:", err);
    return jsonResponse({ error: "Error al guardar movimientos mensuales." }, 500);
  }
}

export async function onRequestPatch(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body?.id) return jsonResponse({ error: "Falta id." }, 400);

    const mapping = [
      ["month", body.month, (v) => String(v)],
      ["type", body.type, (v) => (v === "ingreso" ? "ingreso" : "egreso")],
      ["name", body.name, (v) => String(v)],
      ["value", body.value, (v) => Number(v || 0)],
      ["paid", body.paid, (v) => (v ? 1 : 0)],
      ["is_variable", body.is_variable !== undefined ? body.is_variable : body.isVariable, (v) => (v ? 1 : 0)],
      ["due_date", body.due_date !== undefined ? body.due_date : body.dueDate, (v) => (v || null)],
      ["reminder_enabled", body.reminder_enabled !== undefined ? body.reminder_enabled : body.reminderEnabled, (v) => (v ? 1 : 0)],
      ["reminder_email", body.reminder_email !== undefined ? body.reminder_email : body.reminderEmail, (v) => (v || null)],
      ["reminder_time", body.reminder_time !== undefined ? body.reminder_time : body.reminderTime, (v) => String(v || "3_days_before")],
      ["receipt_url", body.receipt_url !== undefined ? body.receipt_url : body.receiptUrl, (v) => (v || null)],
    ];

    const sets = [];
    const params = [];
    for (const [col, val, transform] of mapping) {
      if (val !== undefined) {
        sets.push(`${col} = ?`);
        params.push(transform(val));
      }
    }
    if (sets.length === 0) return jsonResponse({ error: "No hay campos para actualizar." }, 400);

    params.push(String(body.id), auth.user.id);
    const res = await env.DB.prepare(
      `UPDATE detalles_mensuales SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`,
    )
      .bind(...params)
      .run();

    return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
  } catch (err) {
    console.error("PATCH /api/detalles error:", err);
    return jsonResponse({ error: "Error al actualizar movimiento mensual." }, 500);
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
    const type = url.searchParams.get("type");

    if (id) {
      const res = await env.DB.prepare("DELETE FROM detalles_mensuales WHERE id = ? AND user_id = ?")
        .bind(id, auth.user.id)
        .run();
      return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
    }
    if (month && type) {
      const res = await env.DB.prepare(
        "DELETE FROM detalles_mensuales WHERE month = ? AND type = ? AND user_id = ?",
      )
        .bind(month, type, auth.user.id)
        .run();
      return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
    }
    if (month) {
      const res = await env.DB.prepare(
        "DELETE FROM detalles_mensuales WHERE month = ? AND user_id = ?",
      )
        .bind(month, auth.user.id)
        .run();
      return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
    }
    return jsonResponse({ error: "Falta id o month." }, 400);
  } catch (err) {
    console.error("DELETE /api/detalles error:", err);
    return jsonResponse({ error: "Error al eliminar movimiento mensual." }, 500);
  }
}
