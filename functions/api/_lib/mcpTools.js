// Herramientas financieras del servidor MCP remoto de Ganancy + saneamiento + auditoría.
import { randomToken } from "./auth.js";
import { isWriteEnabled, SCOPE_READ, SCOPE_WRITE } from "./oauth.js";

const MONTHS_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const MONTH_MAP = {
  ene: 0, enero: 0,
  feb: 1, febrero: 1,
  mar: 2, marzo: 2,
  abr: 3, abril: 3,
  may: 4, mayo: 4,
  jun: 5, junio: 5,
  jul: 6, julio: 6,
  ago: 7, agosto: 7,
  sep: 8, sept: 8, septiembre: 8,
  oct: 9, octubre: 9,
  nov: 10, noviembre: 10,
  dic: 11, diciembre: 11,
};

const VALID_INCOME_CATEGORIES = new Set(["sueldo", "ventas", "inversiones", "rentas", "otros"]);
const VALID_EXPENSE_CATEGORIES = new Set([
  "vivienda", "servicios", "alimentacion", "transporte", "salud_seguros",
  "impuestos", "personal_sueldos", "marketing", "educacion", "ocio",
  "suscripciones", "prestamos", "otros",
]);

const CONFIRMATION_TTL_SECONDS = 300; // 5 minutos exactos

// Sanea texto para nunca exponer tarjetas, números de cuenta bancaria ni secretos/tokens
export function redactSensitiveText(input) {
  if (!input || typeof input !== "string") return "";
  let out = input;
  // Quita adjuntos JSON o metadatos internos separados por " ||| "
  out = out.split(" ||| ")[0];
  // Quita etiquetas internas de contexto y metadatos de deuda
  out = out
    .replace(/\s*\[(Personal|Empresa)\]/gi, "")
    .replace(/\[StartMonth:[^\]]*\]/gi, "")
    .replace(/\[StartDate:[^\]]*\]/gi, "")
    .trim();

  // Redacta tokens/secretos conocidos
  out = out.replace(
    /\b(APP_USR-[A-Za-z0-9_-]+|GOCSPX-[A-Za-z0-9_-]+|sb_secret_[A-Za-z0-9_-]+|gny_(?:at|rt|code)_[A-Za-z0-9_-]+|ghp_[A-Za-z0-9]+|sk-[A-Za-z0-9_-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g,
    "[REDACTADO]",
  );
  // Redacta números con formato de tarjeta (13 a 19 dígitos con o sin espacios/guiones)
  out = out.replace(/\b(?:\d[ -]?){13,19}\b/g, "[TARJETA_REDACTADA]");
  // Redacta números de cuenta bancaria explícitos (ej: "cta cte 12345678", "cuenta 00-123456-7")
  out = out.replace(
    /\b(cuenta(?:\s+corriente|\s+vista|\s+rut|\s+ahorro)?|cta\.?\s*(?:cte\.?|vista|rut)?|nro\.?\s*cuenta|ib?an)\s*[:#-]?\s*[0-9][0-9\- ]{5,24}\b/gi,
    "$1 [REDACTADO]",
  );
  return out.trim();
}

export function extractContext(rawName) {
  return String(rawName || "").includes("[Personal]") ? "personal" : "negocio";
}

export function extractCategory(rawName) {
  const parts = String(rawName || "").split(" ||| ");
  for (const part of parts) {
    if (part.startsWith("category:")) {
      return part.slice("category:".length).trim() || "otros";
    }
  }
  return "otros";
}

function matchesContext(rawName, contexto) {
  if (!contexto || contexto === "consolidado") return true;
  return extractContext(rawName) === contexto;
}

export function normalizeMonthLabel(input) {
  const now = new Date();
  if (!input || !String(input).trim()) {
    return `${MONTHS_ES[now.getMonth()]} ${now.getFullYear()}`;
  }
  const s = String(input).trim();
  // Formato YYYY-MM o YYYY-MM-DD
  const isoMatch = s.match(/^(\d{4})-(\d{2})(?:-\d{2})?$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIdx = Number(isoMatch[2]) - 1;
    if (monthIdx >= 0 && monthIdx <= 11) {
      return `${MONTHS_ES[monthIdx]} ${year}`;
    }
  }
  // Formato "Ene 2027" o "Enero 2027"
  const parts = s.split(/\s+/);
  if (parts.length >= 2) {
    const idx = MONTH_MAP[parts[0].toLowerCase()];
    const year = Number(parts[1]);
    if (idx !== undefined && Number.isInteger(year) && year >= 2000 && year <= 2100) {
      return `${MONTHS_ES[idx]} ${year}`;
    }
  }
  return null;
}

function monthLabelToYearMonth(label) {
  const parts = String(label || "").trim().split(/\s+/);
  if (parts.length < 2) return null;
  const idx = MONTH_MAP[parts[0].toLowerCase()];
  const year = Number(parts[1]);
  if (idx === undefined || !Number.isInteger(year)) return null;
  return `${year}-${String(idx + 1).padStart(2, "0")}`;
}

function dateToMonthLabel(isoDate) {
  const m = String(isoDate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const year = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const day = Number(m[3]);
  if (monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(year, monthIdx, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== monthIdx || d.getUTCDate() !== day) {
    return null;
  }
  return {
    monthLabel: `${MONTHS_ES[monthIdx]} ${year}`,
    quarter: `Q${Math.floor(monthIdx / 3) + 1}`,
  };
}

function normalizeDateBound(input, isEnd) {
  if (!input) return null;
  const s = String(input).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}$/.test(s)) return isEnd ? `${s}-31` : `${s}-01`;
  const ym = monthLabelToYearMonth(s);
  if (ym) return isEnd ? `${ym}-31` : `${ym}-01`;
  return null;
}

export async function recordAuditLog(env, { userId, clientId, toolName, scopeUsed, status, summary }) {
  try {
    await env.DB.prepare(
      `INSERT INTO mcp_audit_log (id, user_id, client_id, tool_name, scope_used, status, summary, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        userId,
        String(clientId || "unknown"),
        String(toolName || "unknown"),
        String(scopeUsed || ""),
        String(status || "ok"),
        redactSensitiveText(String(summary || "")).slice(0, 240),
        new Date().toISOString(),
      )
      .run();
  } catch (err) {
    console.error("Failed to write mcp_audit_log:", err);
  }
}

export function getToolDefinitions(env, grantedScopes = null) {
  const readTools = [
    {
      name: "resumen_financiero",
      description:
        "Devuelve el resumen financiero de un mes (ingresos, egresos, balance proyectado, caja real cobrada/pagada, pendientes y desglose por categoría) en pesos chilenos (CLP) para la cuenta autenticada.",
      inputSchema: {
        type: "object",
        properties: {
          mes: {
            type: "string",
            description: "Mes a consultar en formato 'Ene 2027' o '2027-01'. Si se omite, usa el mes actual.",
          },
          contexto: {
            type: "string",
            enum: ["negocio", "personal", "consolidado"],
            description: "Ámbito financiero: negocio, personal o consolidado (por defecto consolidado).",
          },
        },
        additionalProperties: false,
      },
    },
    {
      name: "listar_movimientos",
      description:
        "Lista los ingresos y egresos de la cuenta autenticada filtrados por rango de fechas, tipo, contexto y límite.",
      inputSchema: {
        type: "object",
        properties: {
          desde: { type: "string", description: "Fecha inicial 'YYYY-MM-DD' o 'YYYY-MM'." },
          hasta: { type: "string", description: "Fecha final 'YYYY-MM-DD' o 'YYYY-MM'." },
          tipo: {
            type: "string",
            enum: ["ingreso", "egreso", "todos"],
            description: "Tipo de movimiento (por defecto todos).",
          },
          contexto: {
            type: "string",
            enum: ["negocio", "personal", "consolidado"],
            description: "Ámbito financiero (por defecto consolidado).",
          },
          limite: {
            type: "integer",
            minimum: 1,
            maximum: 100,
            description: "Cantidad máxima de movimientos a devolver (1 a 100, por defecto 50).",
          },
        },
        additionalProperties: false,
      },
    },
    {
      name: "listar_deudas",
      description:
        "Lista las deudas y pasivos de la cuenta autenticada con saldo pendiente, cuotas pagadas/totales y cuota mensual.",
      inputSchema: {
        type: "object",
        properties: {
          incluir_pagadas: {
            type: "boolean",
            description: "Si incluir deudas ya completadas (por defecto true).",
          },
        },
        additionalProperties: false,
      },
    },
    {
      name: "listar_activos",
      description:
        "Lista los activos de la cuenta autenticada agrupados por categoría junto al total patrimonial.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: "flujo_proyectado",
      description:
        "Proyecta el flujo de caja mes a mes para los próximos N meses usando ingresos/egresos fijos reales y cuotas pendientes de deudas.",
      inputSchema: {
        type: "object",
        properties: {
          meses: {
            type: "integer",
            minimum: 1,
            maximum: 24,
            description: "Número de meses a proyectar (1 a 24, por defecto 6).",
          },
          contexto: {
            type: "string",
            enum: ["negocio", "personal", "consolidado"],
            description: "Ámbito financiero (por defecto consolidado).",
          },
        },
        additionalProperties: false,
      },
    },
  ];

  const writeTool = {
    name: "registrar_movimiento",
    description:
      "Registra un ingreso o egreso en la cuenta autenticada en 2 pasos: primero llámalo SIN confirmation_id para obtener una vista previa y un confirmation_id de un solo uso válido por 5 minutos; solo guarda al recibir ese confirmation_id tras confirmación del usuario.",
    inputSchema: {
      type: "object",
      required: ["fecha", "tipo", "contexto", "detalle", "total", "idempotency_key"],
      properties: {
        fecha: { type: "string", description: "Fecha del movimiento en formato YYYY-MM-DD." },
        tipo: { type: "string", enum: ["ingreso", "egreso"] },
        contexto: { type: "string", enum: ["negocio", "personal"] },
        detalle: { type: "string", minLength: 2, maxLength: 160 },
        total: { type: "number", exclusiveMinimum: 0, description: "Monto total en CLP (incluyendo IVA si aplica)." },
        iva: { type: "number", minimum: 0, description: "Monto de IVA en CLP (por defecto 0)." },
        categoria: { type: "string", description: "Slug de categoría (ej. ventas, servicios, impuestos, alimentacion, otros)." },
        idempotency_key: {
          type: "string",
          minLength: 4,
          maxLength: 128,
          description: "Clave única por operación para evitar duplicados ante reintentos.",
        },
        confirmation_id: {
          type: "string",
          description: "ID de confirmación de un solo uso devuelto por la vista previa (válido por 5 minutos).",
        },
      },
      additionalProperties: false,
    },
  };

  const canWrite =
    isWriteEnabled(env) && (!grantedScopes || grantedScopes.has(SCOPE_WRITE));
  return canWrite ? [...readTools, writeTool] : readTools;
}

// ==========================================
// Implementación de herramientas de lectura
// ==========================================

async function toolResumenFinanciero(env, userId, args = {}) {
  const mes = normalizeMonthLabel(args.mes);
  if (!mes) {
    throw new Error("Formato de mes inválido. Usa 'Ene 2027' o '2027-01'.");
  }
  const contexto = ["negocio", "personal", "consolidado"].includes(args.contexto)
    ? args.contexto
    : "consolidado";

  const rowsRes = await env.DB.prepare(
    `SELECT id, month, type, name, value, iva, paid, is_variable, due_date
     FROM detalles_mensuales
     WHERE user_id = ? AND month = ?
     ORDER BY created_at ASC`,
  )
    .bind(userId, mes)
    .all();

  const rows = (rowsRes?.results || []).filter(
    (r) => !String(r.name || "").startsWith("__EXCLUDED__") && matchesContext(r.name, contexto),
  );

  let ingresosTotales = 0;
  let egresosTotales = 0;
  let ingresosRecibidos = 0;
  let egresosPagados = 0;
  let ivaTotal = 0;
  const catIngresos = {};
  const catEgresos = {};

  for (const r of rows) {
    const val = Number(r.value || 0);
    const iva = Number(r.iva || 0);
    const paid = Boolean(r.paid);
    const cat = extractCategory(r.name);
    ivaTotal += iva;

    if (r.type === "ingreso") {
      ingresosTotales += val;
      if (paid) ingresosRecibidos += val;
      catIngresos[cat] = (catIngresos[cat] || 0) + val;
    } else {
      egresosTotales += val;
      if (paid) egresosPagados += val;
      catEgresos[cat] = (catEgresos[cat] || 0) + val;
    }
  }

  return {
    mes,
    contexto,
    moneda: "CLP",
    cantidad_movimientos: rows.length,
    ingresos_totales: ingresosTotales,
    egresos_totales: egresosTotales,
    balance_proyectado: ingresosTotales - egresosTotales,
    ingresos_recibidos: ingresosRecibidos,
    egresos_pagados: egresosPagados,
    caja_real: ingresosRecibidos - egresosPagados,
    ingresos_por_recibir: ingresosTotales - ingresosRecibidos,
    egresos_por_pagar: egresosTotales - egresosPagados,
    balance_pendiente: (ingresosTotales - ingresosRecibidos) - (egresosTotales - egresosPagados),
    iva_registrado: ivaTotal,
    desglose_por_categoria: {
      ingresos: catIngresos,
      egresos: catEgresos,
    },
  };
}

async function toolListarMovimientos(env, userId, args = {}) {
  const tipo = ["ingreso", "egreso", "todos"].includes(args.tipo) ? args.tipo : "todos";
  const contexto = ["negocio", "personal", "consolidado"].includes(args.contexto)
    ? args.contexto
    : "consolidado";
  const limiteRaw = Number(args.limite ?? 50);
  const limite = Number.isFinite(limiteRaw) ? Math.min(Math.max(Math.trunc(limiteRaw), 1), 100) : 50;
  const desde = normalizeDateBound(args.desde, false);
  const hasta = normalizeDateBound(args.hasta, true);

  let sql = `SELECT id, month, type, name, value, iva, paid, is_variable, due_date, created_at
             FROM detalles_mensuales
             WHERE user_id = ?`;
  const params = [userId];
  if (tipo !== "todos") {
    sql += " AND type = ?";
    params.push(tipo);
  }
  sql += " ORDER BY COALESCE(due_date, created_at) DESC";

  const rowsRes = await env.DB.prepare(sql).bind(...params).all();
  const filtered = [];

  for (const r of rowsRes?.results || []) {
    if (String(r.name || "").startsWith("__EXCLUDED__")) continue;
    if (!matchesContext(r.name, contexto)) continue;

    const effectiveDate = r.due_date || `${monthLabelToYearMonth(r.month) || "1970-01"}-01`;
    if (desde && effectiveDate < desde) continue;
    if (hasta && effectiveDate > hasta) continue;

    filtered.push({
      id: r.id,
      fecha: r.due_date || null,
      mes: r.month,
      tipo: r.type,
      contexto: extractContext(r.name),
      detalle: redactSensitiveText(r.name),
      monto: Number(r.value || 0),
      iva: Number(r.iva || 0),
      categoria: extractCategory(r.name),
      pagado: Boolean(r.paid),
      es_variable: Boolean(r.is_variable),
    });
  }

  return {
    moneda: "CLP",
    filtros: { desde, hasta, tipo, contexto, limite },
    total_encontrados: filtered.length,
    mostrados: Math.min(filtered.length, limite),
    movimientos: filtered.slice(0, limite),
  };
}

async function toolListarDeudas(env, userId, args = {}) {
  const incluirPagadas = args.incluir_pagadas !== false;
  const rowsRes = await env.DB.prepare(
    `SELECT id, name, total_original, interes, total, cuota_actual, cuotas_totales,
            monto_mensual, prepago, completed, details, tipo, fecha_vencimiento, cuotas
     FROM deudas
     WHERE user_id = ?
     ORDER BY created_at ASC`,
  )
    .bind(userId)
    .all();

  let totalOriginal = 0;
  let saldoPendienteTotal = 0;
  let cuotaMensualActiva = 0;
  const deudas = [];

  for (const d of rowsRes?.results || []) {
    const completed = Boolean(d.completed);
    if (!incluirPagadas && completed) continue;

    let cuotasArr = [];
    try {
      const parsed = typeof d.cuotas === "string" ? JSON.parse(d.cuotas) : d.cuotas;
      if (Array.isArray(parsed)) cuotasArr = parsed;
    } catch {
      cuotasArr = [];
    }

    const total = Number(d.total || 0);
    const cuotasTotales = Number(d.cuotas_totales || 1);
    const pagadas = cuotasArr.length > 0 ? cuotasArr.filter(Boolean).length : Number(d.cuota_actual || 0);
    const montoMensual = Number(d.monto_mensual || 0);
    let saldoPendiente = 0;
    if (!completed) {
      if (cuotasTotales <= 1) {
        saldoPendiente = pagadas >= 1 ? 0 : total;
      } else {
        saldoPendiente = Math.max(0, Math.round(total * (1 - pagadas / cuotasTotales)));
      }
      cuotaMensualActiva += montoMensual;
    }

    totalOriginal += total;
    saldoPendienteTotal += saldoPendiente;

    deudas.push({
      id: d.id,
      nombre: redactSensitiveText(d.name),
      contexto: extractContext(d.name),
      tipo: d.tipo || "fija",
      total,
      saldo_pendiente: saldoPendiente,
      cuotas_pagadas: pagadas,
      cuotas_totales: cuotasTotales,
      monto_mensual: montoMensual,
      prepago: Number(d.prepago || 0),
      completada: completed,
      fecha_vencimiento: d.fecha_vencimiento || null,
      notas: redactSensitiveText(d.details || ""),
    });
  }

  return {
    moneda: "CLP",
    cantidad: deudas.length,
    total_deuda_original: totalOriginal,
    saldo_pendiente_total: saldoPendienteTotal,
    cuota_mensual_activa_total: cuotaMensualActiva,
    deudas,
  };
}

async function toolListarActivos(env, userId) {
  const rowsRes = await env.DB.prepare(
    `SELECT id, category_id, category_name, name, value
     FROM activos
     WHERE user_id = ?
     ORDER BY category_id ASC, created_at ASC`,
  )
    .bind(userId)
    .all();

  const byCat = new Map();
  let totalGlobal = 0;
  let count = 0;

  for (const r of rowsRes?.results || []) {
    const val = Number(r.value || 0);
    totalGlobal += val;
    count++;
    if (!byCat.has(r.category_id)) {
      byCat.set(r.category_id, {
        id: r.category_id,
        nombre: r.category_name || r.category_id,
        total: 0,
        items: [],
      });
    }
    const cat = byCat.get(r.category_id);
    cat.total += val;
    cat.items.push({
      id: r.id,
      nombre: redactSensitiveText(r.name),
      contexto: extractContext(r.name),
      valor: val,
    });
  }

  return {
    moneda: "CLP",
    cantidad: count,
    patrimonio_activos_total: totalGlobal,
    categorias: Array.from(byCat.values()),
  };
}

async function toolFlujoProyectado(env, userId, args = {}) {
  const mesesRaw = Number(args.meses ?? 6);
  const meses = Number.isFinite(mesesRaw) ? Math.min(Math.max(Math.trunc(mesesRaw), 1), 24) : 6;
  const contexto = ["negocio", "personal", "consolidado"].includes(args.contexto)
    ? args.contexto
    : "consolidado";

  const [fijosRes, deudasRes, flujosRes, detallesRes] = await env.DB.batch([
    env.DB.prepare("SELECT type, name, value FROM ingresos_egresos_fijos WHERE user_id = ?").bind(userId),
    env.DB.prepare(
      "SELECT name, monto_mensual, cuota_actual, cuotas_totales, completed, cuotas FROM deudas WHERE user_id = ?",
    ).bind(userId),
    env.DB.prepare("SELECT month, balance FROM flujos_historicos WHERE user_id = ? ORDER BY created_at ASC").bind(userId),
    env.DB.prepare(
      "SELECT month, type, name, value, is_variable FROM detalles_mensuales WHERE user_id = ?",
    ).bind(userId),
  ]);

  let ingresosFijosBase = 0;
  let egresosFijosBase = 0;
  for (const f of fijosRes?.results || []) {
    if (!matchesContext(f.name, contexto)) continue;
    if (f.type === "ingreso_fijo") ingresosFijosBase += Number(f.value || 0);
    if (f.type === "egreso_fijo") egresosFijosBase += Number(f.value || 0);
  }

  // Si no hay ítems en ingresos_egresos_fijos, usar los fijos del mes más reciente registrado
  if (ingresosFijosBase === 0 && egresosFijosBase === 0) {
    const detalles = (detallesRes?.results || []).filter(
      (d) =>
        !String(d.name || "").startsWith("__EXCLUDED__") &&
        !Boolean(d.is_variable) &&
        matchesContext(d.name, contexto),
    );
    const months = Array.from(new Set(detalles.map((d) => d.month))).sort((a, b) =>
      (monthLabelToYearMonth(a) || "").localeCompare(monthLabelToYearMonth(b) || ""),
    );
    const latestMonth = months[months.length - 1];
    if (latestMonth) {
      for (const d of detalles) {
        if (d.month !== latestMonth) continue;
        if (d.type === "ingreso") ingresosFijosBase += Number(d.value || 0);
        else egresosFijosBase += Number(d.value || 0);
      }
    }
  }

  // Deudas activas con cuotas pendientes
  const activeDebts = [];
  for (const d of deudasRes?.results || []) {
    if (Boolean(d.completed)) continue;
    if (!matchesContext(d.name, contexto)) continue;
    let cuotasArr = [];
    try {
      const parsed = typeof d.cuotas === "string" ? JSON.parse(d.cuotas) : d.cuotas;
      if (Array.isArray(parsed)) cuotasArr = parsed;
    } catch {
      cuotasArr = [];
    }
    const pagadas = cuotasArr.length > 0 ? cuotasArr.filter(Boolean).length : Number(d.cuota_actual || 0);
    const restantes = Math.max(0, Number(d.cuotas_totales || 1) - pagadas);
    const cuotaMensual = Number(d.monto_mensual || 0);
    if (restantes > 0 && cuotaMensual > 0) {
      activeDebts.push({ restantes, cuotaMensual });
    }
  }

  let saldoAcumulado = (flujosRes?.results || []).reduce((sum, f) => sum + Number(f.balance || 0), 0);
  const now = new Date();
  const proyeccion = [];

  for (let i = 1; i <= meses; i++) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    const mesLabel = `${MONTHS_ES[dt.getUTCMonth()]} ${dt.getUTCFullYear()}`;
    const cuotasMes = activeDebts.reduce(
      (sum, debt) => (i <= debt.restantes ? sum + debt.cuotaMensual : sum),
      0,
    );
    const egresosMes = egresosFijosBase + cuotasMes;
    const balanceMes = ingresosFijosBase - egresosMes;
    saldoAcumulado += balanceMes;

    proyeccion.push({
      mes: mesLabel,
      ingresos_estimados: ingresosFijosBase,
      egresos_fijos_estimados: egresosFijosBase,
      cuotas_deudas_estimadas: cuotasMes,
      egresos_totales_estimados: egresosMes,
      balance_mensual: balanceMes,
      saldo_acumulado: saldoAcumulado,
    });
  }

  return {
    moneda: "CLP",
    contexto,
    meses_proyectados: meses,
    base_mensual: {
      ingresos_fijos: ingresosFijosBase,
      egresos_fijos: egresosFijosBase,
    },
    proyeccion,
  };
}

// ==========================================
// Herramienta de escritura en 2 pasos (vista previa + confirmation_id 5 min + idempotencia)
// ==========================================

function validateMovementArgs(args = {}) {
  const fecha = String(args.fecha || "").trim();
  const dateInfo = dateToMonthLabel(fecha);
  if (!dateInfo) {
    throw new Error("fecha inválida. Usa el formato exacto YYYY-MM-DD.");
  }
  const tipo = String(args.tipo || "").trim();
  if (tipo !== "ingreso" && tipo !== "egreso") {
    throw new Error("tipo debe ser 'ingreso' o 'egreso'.");
  }
  const contexto = String(args.contexto || "").trim();
  if (contexto !== "negocio" && contexto !== "personal") {
    throw new Error("contexto debe ser 'negocio' o 'personal'.");
  }
  const detalle = redactSensitiveText(String(args.detalle || "").trim());
  if (detalle.length < 2 || detalle.length > 160) {
    throw new Error("detalle debe tener entre 2 y 160 caracteres.");
  }
  const total = Math.round(Number(args.total));
  if (!Number.isFinite(total) || total <= 0) {
    throw new Error("total debe ser un monto positivo en CLP.");
  }
  const iva = args.iva === undefined || args.iva === null ? 0 : Math.round(Number(args.iva));
  if (!Number.isFinite(iva) || iva < 0 || iva > total) {
    throw new Error("iva debe ser un número entre 0 y el monto total.");
  }
  const validCats = tipo === "ingreso" ? VALID_INCOME_CATEGORIES : VALID_EXPENSE_CATEGORIES;
  const rawCat = String(args.categoria || "otros").trim().toLowerCase();
  const categoria = validCats.has(rawCat) ? rawCat : "otros";

  const idempotencyKey = String(args.idempotency_key || "").trim();
  if (idempotencyKey.length < 4 || idempotencyKey.length > 128) {
    throw new Error("idempotency_key es obligatorio (entre 4 y 128 caracteres).");
  }

  return {
    fecha,
    monthLabel: dateInfo.monthLabel,
    quarter: dateInfo.quarter,
    tipo,
    contexto,
    detalle,
    total,
    iva,
    neto: total - iva,
    categoria,
    idempotencyKey,
    confirmationId: args.confirmation_id ? String(args.confirmation_id).trim() : null,
  };
}

async function recalculateHistoricalFlowForMonth(env, userId, monthLabel, quarter) {
  const detailsRes = await env.DB.prepare(
    "SELECT type, name, value FROM detalles_mensuales WHERE user_id = ? AND month = ?",
  )
    .bind(userId, monthLabel)
    .all();

  let ingresos = 0;
  let egresos = 0;
  for (const r of detailsRes?.results || []) {
    if (String(r.name || "").startsWith("__EXCLUDED__")) continue;
    if (r.type === "ingreso") ingresos += Number(r.value || 0);
    else egresos += Number(r.value || 0);
  }
  const balance = ingresos - egresos;

  const existingFlow = await env.DB.prepare(
    "SELECT id FROM flujos_historicos WHERE user_id = ? AND month = ? LIMIT 1",
  )
    .bind(userId, monthLabel)
    .first();

  if (existingFlow) {
    await env.DB.prepare(
      "UPDATE flujos_historicos SET ingresos = ?, egresos = ?, balance = ? WHERE id = ? AND user_id = ?",
    )
      .bind(ingresos, egresos, balance, existingFlow.id, userId)
      .run();
  } else {
    await env.DB.prepare(
      `INSERT INTO flujos_historicos (id, user_id, month, q, ingresos, egresos, balance, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(crypto.randomUUID(), userId, monthLabel, quarter, ingresos, egresos, balance, new Date().toISOString())
      .run();
  }
}

async function toolRegistrarMovimiento(env, userId, clientId, args = {}) {
  const input = validateMovementArgs(args);

  // Idempotencia: si esta clave ya fue procesada para este usuario, devolver resultado original
  const existingIdem = await env.DB.prepare(
    "SELECT result_json FROM mcp_idempotency_keys WHERE user_id = ? AND idempotency_key = ? LIMIT 1",
  )
    .bind(userId, input.idempotencyKey)
    .first();

  if (existingIdem?.result_json) {
    const prev = JSON.parse(existingIdem.result_json);
    return {
      estado: "ya_registrado",
      duplicado_evitado: true,
      movimiento: prev,
    };
  }

  const canonicalPayload = {
    fecha: input.fecha,
    monthLabel: input.monthLabel,
    quarter: input.quarter,
    tipo: input.tipo,
    contexto: input.contexto,
    detalle: input.detalle,
    total: input.total,
    iva: input.iva,
    neto: input.neto,
    categoria: input.categoria,
    idempotencyKey: input.idempotencyKey,
  };
  const payloadJson = JSON.stringify(canonicalPayload);

  // PASO 1: Sin confirmation_id -> generar vista previa + token de un solo uso válido 5 min
  if (!input.confirmationId) {
    const confirmationId = `conf_${randomToken(24)}`;
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const expiresAtIso = new Date(now + CONFIRMATION_TTL_SECONDS * 1000).toISOString();

    await env.DB.prepare(
      `INSERT INTO mcp_pending_confirmations (
        confirmation_id, user_id, client_id, payload_json, idempotency_key, expires_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(confirmationId, userId, clientId, payloadJson, input.idempotencyKey, expiresAtIso, nowIso)
      .run();

    return {
      estado: "requiere_confirmacion",
      confirmation_id: confirmationId,
      un_solo_uso: true,
      valido_por_segundos: CONFIRMATION_TTL_SECONDS,
      expira_en: expiresAtIso,
      vista_previa: {
        fecha: input.fecha,
        mes_contable: input.monthLabel,
        tipo: input.tipo,
        contexto: input.contexto,
        detalle: input.detalle,
        categoria: input.categoria,
        neto: input.neto,
        iva: input.iva,
        total: input.total,
        moneda: "CLP",
        idempotency_key: input.idempotencyKey,
      },
      instruccion:
        "Muestra esta vista previa al usuario y vuelve a llamar registrar_movimiento con exactamente los mismos datos más este confirmation_id solo cuando el usuario confirme.",
    };
  }

  // PASO 2: Con confirmation_id -> verificar pertenencia, vigencia (5 min), uso único y payload exacto
  const nowIso = new Date().toISOString();
  const pending = await env.DB.prepare(
    "SELECT * FROM mcp_pending_confirmations WHERE confirmation_id = ? LIMIT 1",
  )
    .bind(input.confirmationId)
    .first();

  if (!pending) {
    throw new Error("confirmation_id inválido o inexistente. Solicita una nueva vista previa.");
  }
  if (pending.user_id !== userId) {
    throw new Error("Permiso denegado: este confirmation_id no pertenece a tu cuenta.");
  }
  if (pending.used_at) {
    throw new Error("Este confirmation_id ya fue utilizado (es de un solo uso).");
  }
  if (pending.expires_at <= nowIso) {
    throw new Error("Este confirmation_id expiró (validez máxima: 5 minutos). Solicita una nueva vista previa.");
  }
  if (pending.payload_json !== payloadJson) {
    throw new Error(
      "Los parámetros no coinciden con la vista previa confirmada. Genera una nueva vista previa si deseas cambiar algún dato.",
    );
  }

  // Consumo atómico de un solo uso
  const consumeRes = await env.DB.prepare(
    `UPDATE mcp_pending_confirmations
     SET used_at = ?
     WHERE confirmation_id = ? AND user_id = ? AND used_at IS NULL`,
  )
    .bind(nowIso, input.confirmationId, userId)
    .run();
  if ((consumeRes.meta?.changes || 0) !== 1) {
    throw new Error("Este confirmation_id ya fue consumido.");
  }

  const contextTag = input.contexto === "personal" ? "[Personal]" : "[Empresa]";
  const storedName = `${input.detalle} ${contextTag} ||| category:${input.categoria}`;
  const detailId = crypto.randomUUID();

  await env.DB.prepare(
    `INSERT INTO detalles_mensuales (
      id, user_id, month, type, name, value, iva, paid, is_variable, due_date,
      reminder_enabled, reminder_email, reminder_time, receipt_url, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?, 0, NULL, '3_days_before', NULL, ?)`,
  )
    .bind(
      detailId,
      userId,
      input.monthLabel,
      input.tipo,
      storedName,
      input.total,
      input.iva,
      input.fecha,
      nowIso,
    )
    .run();

  await recalculateHistoricalFlowForMonth(env, userId, input.monthLabel, input.quarter);

  const savedResult = {
    id: detailId,
    fecha: input.fecha,
    mes: input.monthLabel,
    tipo: input.tipo,
    contexto: input.contexto,
    detalle: input.detalle,
    categoria: input.categoria,
    neto: input.neto,
    iva: input.iva,
    total: input.total,
    moneda: "CLP",
    idempotency_key: input.idempotencyKey,
  };

  await env.DB.prepare(
    `INSERT OR IGNORE INTO mcp_idempotency_keys (user_id, idempotency_key, detail_id, result_json, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  )
    .bind(userId, input.idempotencyKey, detailId, JSON.stringify(savedResult), nowIso)
    .run();

  return {
    estado: "registrado",
    movimiento: savedResult,
  };
}

// ==========================================
// Dispatcher central con validación estricta de permisos + auditoría
// ==========================================

const READ_TOOL_HANDLERS = {
  resumen_financiero: toolResumenFinanciero,
  listar_movimientos: toolListarMovimientos,
  listar_deudas: toolListarDeudas,
  listar_activos: toolListarActivos,
  flujo_proyectado: toolFlujoProyectado,
};

export async function executeMcpTool({ env, authContext, toolName, args }) {
  const userId = authContext.user.id;
  const clientId = authContext.clientId;
  const scopes = authContext.scopes;

  // Ignorar explícitamente cualquier user_id o id de usuario que un cliente intente inyectar
  const safeArgs = args && typeof args === "object" ? { ...args } : {};
  delete safeArgs.user_id;
  delete safeArgs.userId;

  if (Object.prototype.hasOwnProperty.call(READ_TOOL_HANDLERS, toolName)) {
    if (!scopes.has(SCOPE_READ)) {
      await recordAuditLog(env, {
        userId,
        clientId,
        toolName,
        scopeUsed: SCOPE_READ,
        status: "denied_scope",
        summary: "Token sin permiso finance:read",
      });
      const err = new Error("Permiso insuficiente: se requiere finance:read.");
      err.code = -32003;
      throw err;
    }

    try {
      const result = await READ_TOOL_HANDLERS[toolName](env, userId, safeArgs);
      await recordAuditLog(env, {
        userId,
        clientId,
        toolName,
        scopeUsed: SCOPE_READ,
        status: "ok",
        summary: `Lectura ${toolName} completada`,
      });
      return result;
    } catch (err) {
      await recordAuditLog(env, {
        userId,
        clientId,
        toolName,
        scopeUsed: SCOPE_READ,
        status: "error",
        summary: err.message || "Error de lectura",
      });
      throw err;
    }
  }

  if (toolName === "registrar_movimiento") {
    if (!isWriteEnabled(env)) {
      await recordAuditLog(env, {
        userId,
        clientId,
        toolName,
        scopeUsed: SCOPE_WRITE,
        status: "blocked_readonly_phase",
        summary: "Escritura deshabilitada (Fase 1 solo lectura)",
      });
      const err = new Error(
        "El servidor MCP está operando en modo solo lectura (Fase 1). La escritura aún no está habilitada.",
      );
      err.code = -32003;
      throw err;
    }

    if (!scopes.has(SCOPE_WRITE)) {
      await recordAuditLog(env, {
        userId,
        clientId,
        toolName,
        scopeUsed: SCOPE_WRITE,
        status: "denied_scope",
        summary: "Token sin permiso finance:write",
      });
      const err = new Error("Permiso insuficiente: se requiere finance:write.");
      err.code = -32003;
      throw err;
    }

    try {
      const result = await toolRegistrarMovimiento(env, userId, clientId, safeArgs);
      await recordAuditLog(env, {
        userId,
        clientId,
        toolName,
        scopeUsed: SCOPE_WRITE,
        status: result.estado || "ok",
        summary: `${result.estado}: ${safeArgs.tipo || ""} ${safeArgs.total || 0} CLP`,
      });
      return result;
    } catch (err) {
      await recordAuditLog(env, {
        userId,
        clientId,
        toolName,
        scopeUsed: SCOPE_WRITE,
        status: "error",
        summary: err.message || "Error de escritura",
      });
      throw err;
    }
  }

  await recordAuditLog(env, {
    userId,
    clientId,
    toolName: String(toolName || "unknown"),
    scopeUsed: "",
    status: "unknown_tool",
    summary: "Herramienta no permitida o inexistente",
  });
  const err = new Error(`Herramienta desconocida o no permitida: ${toolName}`);
  err.code = -32601;
  throw err;
}
