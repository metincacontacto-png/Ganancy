// /api/deudas — CRUD de deudas/pasivos del usuario autenticado en D1.
import { requireAuth } from "./_lib/auth.js";
import { jsonResponse, readJson } from "./_lib/http.js";

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const body = await readJson(request);
    if (!body?.name) return jsonResponse({ error: "Falta name." }, 400);

    const id = crypto.randomUUID();
    const cuotasJson = JSON.stringify(Array.isArray(body.cuotas) ? body.cuotas : []);
    const nowIso = new Date().toISOString();

    await env.DB.prepare(
      `INSERT INTO deudas (
        id, user_id, name, total_original, interes, total, cuota_actual, cuotas_totales,
        monto_mensual, prepago, completed, details, tipo, fecha_vencimiento, cuotas, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        id,
        auth.user.id,
        String(body.name),
        Number(body.total_original ?? body.totalOriginal ?? body.total ?? 0),
        Number(body.interes ?? 0),
        Number(body.total ?? 0),
        Number(body.cuota_actual ?? body.cuotaActual ?? 0),
        Number(body.cuotas_totales ?? body.cuotasTotales ?? 1),
        Number(body.monto_mensual ?? body.montoMensual ?? 0),
        Number(body.prepago ?? 0),
        body.completed ? 1 : 0,
        String(body.details || ""),
        String(body.tipo || "fija"),
        body.fecha_vencimiento ?? body.fechaVencimiento ?? null,
        cuotasJson,
        nowIso,
      )
      .run();

    return jsonResponse({ id }, 201);
  } catch (err) {
    console.error("POST /api/deudas error:", err);
    return jsonResponse({ error: "Error al crear la deuda." }, 500);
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
      ["name", body.name, (v) => String(v)],
      ["total_original", body.total_original ?? body.totalOriginal, (v) => Number(v || 0)],
      ["interes", body.interes, (v) => Number(v || 0)],
      ["total", body.total, (v) => Number(v || 0)],
      ["cuota_actual", body.cuota_actual ?? body.cuotaActual, (v) => Number(v || 0)],
      ["cuotas_totales", body.cuotas_totales ?? body.cuotasTotales, (v) => Number(v || 1)],
      ["monto_mensual", body.monto_mensual ?? body.montoMensual, (v) => Number(v || 0)],
      ["prepago", body.prepago, (v) => Number(v || 0)],
      ["completed", body.completed, (v) => (v ? 1 : 0)],
      ["details", body.details, (v) => String(v || "")],
      ["tipo", body.tipo, (v) => String(v || "fija")],
      ["fecha_vencimiento", body.fecha_vencimiento !== undefined ? body.fecha_vencimiento : body.fechaVencimiento, (v) => (v || null)],
      ["cuotas", body.cuotas, (v) => (typeof v === "string" ? v : JSON.stringify(Array.isArray(v) ? v : []))],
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
      `UPDATE deudas SET ${sets.join(", ")} WHERE id = ? AND user_id = ?`,
    )
      .bind(...params)
      .run();

    return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
  } catch (err) {
    console.error("PATCH /api/deudas error:", err);
    return jsonResponse({ error: "Error al actualizar la deuda." }, 500);
  }
}

export async function onRequestDelete(context) {
  const { request, env } = context;
  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const id = new URL(request.url).searchParams.get("id");
    if (!id) return jsonResponse({ error: "Falta id." }, 400);

    const res = await env.DB.prepare("DELETE FROM deudas WHERE id = ? AND user_id = ?")
      .bind(id, auth.user.id)
      .run();
    return jsonResponse({ ok: true, changes: res.meta?.changes || 0 }, 200);
  } catch (err) {
    console.error("DELETE /api/deudas error:", err);
    return jsonResponse({ error: "Error al eliminar la deuda." }, 500);
  }
}
