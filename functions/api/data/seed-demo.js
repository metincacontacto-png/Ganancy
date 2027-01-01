// POST /api/data/seed-demo — Siembra una plantilla demo limpia (sin datos personales) en D1.
import { requireAuth } from "../_lib/auth.js";
import { jsonResponse } from "../_lib/http.js";
import { loadUserFinancialData } from "../data.js";

const MONTHS_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const uid = auth.user.id;
    const now = new Date();
    const currentMonth = `${MONTHS_ES[now.getMonth()]} ${now.getFullYear()}`;
    const qNum = Math.floor(now.getMonth() / 3) + 1;
    const nowIso = now.toISOString();

    const stmts = [
      env.DB.prepare("DELETE FROM activos WHERE user_id = ?").bind(uid),
      env.DB.prepare("DELETE FROM deudas WHERE user_id = ?").bind(uid),
      env.DB.prepare("DELETE FROM ingresos_egresos_fijos WHERE user_id = ?").bind(uid),
      env.DB.prepare("DELETE FROM flujos_historicos WHERE user_id = ?").bind(uid),
      env.DB.prepare("DELETE FROM detalles_mensuales WHERE user_id = ?").bind(uid),

      // Activos ejemplo
      env.DB.prepare(
        "INSERT INTO activos (id, user_id, category_id, category_name, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), uid, "equipos", "Equipos tecnológicos", "Notebook Oficina (Ejemplo) [Empresa]", 1450000, nowIso),
      env.DB.prepare(
        "INSERT INTO activos (id, user_id, category_id, category_name, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), uid, "muebles", "Muebles", "Escritorios y Sillas (Ejemplo) [Empresa]", 800000, nowIso),

      // Deudas ejemplo
      env.DB.prepare(
        `INSERT INTO deudas (
          id, user_id, name, total_original, interes, total, cuota_actual, cuotas_totales,
          monto_mensual, prepago, completed, details, tipo, fecha_vencimiento, cuotas, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        crypto.randomUUID(),
        uid,
        "Crédito Capital de Trabajo (Ejemplo) [Empresa]",
        3600000,
        0,
        3600000,
        4,
        12,
        300000,
        2400000,
        0,
        "Crédito de demostración",
        "fija",
        null,
        JSON.stringify(Array.from({ length: 12 }, (_, i) => i < 4)),
        nowIso,
      ),

      // Ingresos / egresos fijos y variables
      env.DB.prepare(
        "INSERT INTO ingresos_egresos_fijos (id, user_id, type, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), uid, "ingreso_fijo", "Suscripción Mensual Clientes (Ejemplo) [Empresa]", 2200000, nowIso),
      env.DB.prepare(
        "INSERT INTO ingresos_egresos_fijos (id, user_id, type, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), uid, "egreso_fijo", "Arriendo Oficina (Ejemplo) [Empresa]", 550000, nowIso),
      env.DB.prepare(
        "INSERT INTO ingresos_egresos_fijos (id, user_id, type, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), uid, "ingreso_variable", "Proyecto Puntual (Ejemplo) [Empresa]", 490000, nowIso),
      env.DB.prepare(
        "INSERT INTO ingresos_egresos_fijos (id, user_id, type, name, value, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), uid, "egreso_variable", "Insumos Operacionales (Ejemplo) [Empresa]", 310000, nowIso),

      // Flujo histórico mes actual
      env.DB.prepare(
        "INSERT INTO flujos_historicos (id, user_id, month, q, ingresos, egresos, balance, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(crypto.randomUUID(), uid, currentMonth, `Q${qNum}`, 2690000, 860000, 1830000, nowIso),

      // Detalles mes actual
      env.DB.prepare(
        `INSERT INTO detalles_mensuales (
          id, user_id, month, type, name, value, paid, is_variable, due_date,
          reminder_enabled, reminder_email, reminder_time, receipt_url, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        crypto.randomUUID(),
        uid,
        currentMonth,
        "ingreso",
        "Servicios Mensuales (Ejemplo) [Empresa]",
        2200000,
        1,
        0,
        null,
        0,
        null,
        "3_days_before",
        null,
        nowIso,
      ),
      env.DB.prepare(
        `INSERT INTO detalles_mensuales (
          id, user_id, month, type, name, value, paid, is_variable, due_date,
          reminder_enabled, reminder_email, reminder_time, receipt_url, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        crypto.randomUUID(),
        uid,
        currentMonth,
        "egreso",
        "Arriendo Oficina (Ejemplo) [Empresa]",
        550000,
        1,
        0,
        null,
        0,
        null,
        "3_days_before",
        null,
        nowIso,
      ),
    ];

    await env.DB.batch(stmts);
    const data = await loadUserFinancialData(env, uid);
    return jsonResponse(data, 200);
  } catch (err) {
    console.error("POST /api/data/seed-demo error:", err);
    return jsonResponse({ error: "Error al sembrar la plantilla de demostración." }, 500);
  }
}
