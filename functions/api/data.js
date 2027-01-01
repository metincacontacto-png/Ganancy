// GET /api/data — Carga las 5 tablas financieras del usuario autenticado en una sola llamada DB.batch().
import { requireAuth } from "./_lib/auth.js";
import { jsonResponse } from "./_lib/http.js";

const DEFAULT_ASSET_CATEGORIES = [
  { id: "equipos", name: "Equipos tecnológicos" },
  { id: "audiovisual", name: "Audiovisual" },
  { id: "iluminacion", name: "Iluminación" },
  { id: "muebles", name: "Muebles" },
  { id: "otros", name: "Otros" },
];

export function formatUserFinancialData({
  assetsRows = [],
  debtsRows = [],
  fvRows = [],
  flowsRows = [],
  detailsRows = [],
}) {
  const categoriesMap = new Map();
  for (const cat of DEFAULT_ASSET_CATEGORIES) {
    categoriesMap.set(cat.id, { id: cat.id, name: cat.name, total: 0, items: [] });
  }
  for (const row of assetsRows) {
    if (!categoriesMap.has(row.category_id)) {
      categoriesMap.set(row.category_id, {
        id: row.category_id,
        name: row.category_name || row.category_id,
        total: 0,
        items: [],
      });
    }
    const cat = categoriesMap.get(row.category_id);
    const val = Number(row.value || 0);
    cat.items.push({ id: row.id, name: row.name, value: val });
    cat.total += val;
  }
  const categories = Array.from(categoriesMap.values());
  const assetsTotal = categories.reduce((sum, c) => sum + c.total, 0);

  const debtsState = debtsRows.map((d) => {
    const detailsStr = d.details || "";
    const startDateMatch = detailsStr.match(/\[StartDate:\s*([^\]]+)\]/);
    const fechaInicio = startDateMatch ? startDateMatch[1].trim() : "";
    let cuotas = [];
    if (Array.isArray(d.cuotas)) {
      cuotas = d.cuotas;
    } else if (typeof d.cuotas === "string" && d.cuotas.trim()) {
      try {
        const parsed = JSON.parse(d.cuotas);
        if (Array.isArray(parsed)) cuotas = parsed;
      } catch {
        cuotas = [];
      }
    }
    return {
      id: d.id,
      name: d.name,
      totalOriginal: Number(d.total_original || 0),
      interes: Number(d.interes || 0),
      total: Number(d.total || 0),
      cuotaActual: Number(d.cuota_actual || 0),
      cuotasTotales: Number(d.cuotas_totales || 1),
      montoMensual: Number(d.monto_mensual || 0),
      prepago: Number(d.prepago || 0),
      completed: Boolean(d.completed),
      details: detailsStr,
      tipo: d.tipo || "fija",
      fechaVencimiento: d.fecha_vencimiento || "",
      fechaInicio,
      cuotas,
    };
  });

  const ingresosFijosState = fvRows
    .filter((r) => r.type === "ingreso_fijo")
    .map((r) => ({ id: r.id, name: r.name, value: Number(r.value || 0) }));
  const egresosFijosState = fvRows
    .filter((r) => r.type === "egreso_fijo")
    .map((r) => ({ id: r.id, name: r.name, value: Number(r.value || 0) }));
  const ingresosVariablesState = fvRows
    .filter((r) => r.type === "ingreso_variable")
    .map((r) => ({ id: r.id, name: r.name, value: Number(r.value || 0) }));
  const egresosVariablesState = fvRows
    .filter((r) => r.type === "egreso_variable")
    .map((r) => ({ id: r.id, name: r.name, value: Number(r.value || 0) }));

  const historicalFlowsState = flowsRows.map((f) => ({
    id: f.id,
    month: f.month,
    q: f.q || "",
    ingresos: Number(f.ingresos || 0),
    egresos: Number(f.egresos || 0),
    balance: Number(f.balance || 0),
  }));

  const monthlyDetailsState = {};
  for (const f of historicalFlowsState) {
    monthlyDetailsState[f.month] = { ingresos: [], egresos: [] };
  }
  for (const row of detailsRows) {
    const targetMonth = row.month;
    if (!monthlyDetailsState[targetMonth]) {
      monthlyDetailsState[targetMonth] = { ingresos: [], egresos: [] };
    }
    const list =
      row.type === "ingreso"
        ? monthlyDetailsState[targetMonth].ingresos
        : monthlyDetailsState[targetMonth].egresos;
    list.push({
      id: row.id,
      name: row.name,
      value: Number(row.value || 0),
      paid: Boolean(row.paid),
      isVariable: Boolean(row.is_variable),
      dueDate: row.due_date || "",
      reminderEnabled: Boolean(row.reminder_enabled),
      reminderEmail: row.reminder_email || "",
      reminderTime: row.reminder_time || "3_days_before",
      receiptUrl: row.receipt_url || "",
    });
  }

  return {
    assetsState: { total: assetsTotal, categories },
    debtsState,
    ingresosFijosState,
    egresosFijosState,
    ingresosVariablesState,
    egresosVariablesState,
    historicalFlowsState,
    monthlyDetailsState,
  };
}

export async function loadUserFinancialData(env, userId) {
  const [assetsRes, debtsRes, fvRes, flowsRes, detailsRes] = await env.DB.batch([
    env.DB.prepare("SELECT * FROM activos WHERE user_id = ? ORDER BY created_at ASC").bind(userId),
    env.DB.prepare("SELECT * FROM deudas WHERE user_id = ? ORDER BY created_at ASC").bind(userId),
    env.DB.prepare("SELECT * FROM ingresos_egresos_fijos WHERE user_id = ? ORDER BY created_at ASC").bind(userId),
    env.DB.prepare("SELECT * FROM flujos_historicos WHERE user_id = ? ORDER BY created_at ASC").bind(userId),
    env.DB.prepare("SELECT * FROM detalles_mensuales WHERE user_id = ? ORDER BY created_at ASC").bind(userId),
  ]);

  return formatUserFinancialData({
    assetsRows: assetsRes?.results || [],
    debtsRows: debtsRes?.results || [],
    fvRows: fvRes?.results || [],
    flowsRows: flowsRes?.results || [],
    detailsRows: detailsRes?.results || [],
  });
}

export async function onRequestGet(context) {
  const { request, env } = context;

  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    const payload = await loadUserFinancialData(env, auth.user.id);
    return jsonResponse(payload, 200);
  } catch (err) {
    console.error("GET /api/data error:", err);
    return jsonResponse({ error: "Error al cargar los datos financieros." }, 500);
  }
}
