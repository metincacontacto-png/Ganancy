#!/usr/bin/env node
/**
 * Script de migración única: Supabase (PostgreSQL + Auth) -> Cloudflare D1 (ganancy-db) + R2 (ganancy-files)
 *
 * Uso (ejecutar localmente con tu proyecto de Supabase reanudado):
 *   SUPABASE_URL="https://afkdpkttgpdcyudcfbfp.supabase.co" \
 *   SUPABASE_SERVICE_ROLE_KEY="eyJ..." \
 *   node scripts/migrate-supabase-to-d1.mjs [--dry-run]
 *
 * Reglas de seguridad:
 * - No guarda credenciales en el repositorio.
 * - Exporta el SQL temporal en /tmp/ganancy_d1_import.sql y lo borra al terminar.
 * - Convierte boletas/avatares en base64 a objetos privados en R2 (ganancy-files) y actualiza la ruta a /api/files/...
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const DRY_RUN = process.argv.includes("--dry-run");
const SUPABASE_URL = (process.env.SUPABASE_URL || "https://afkdpkttgpdcyudcfbfp.supabase.co").replace(/\/$/, "");
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const D1_DB_NAME = "ganancy-db";
const R2_BUCKET_NAME = "ganancy-files";
const ADMIN_EMAILS = new Set(["contacto@ganancy.cl", "metincacontacto@gmail.com"]);

if (!SERVICE_KEY) {
  console.error("❌ Falta SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.");
  console.error('Ejemplo:\n  SUPABASE_URL="https://afkdpkttgpdcyudcfbfp.supabase.co" SUPABASE_SERVICE_ROLE_KEY="..." node scripts/migrate-supabase-to-d1.mjs');
  process.exit(1);
}

function sqlVal(v) {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "0";
  return `'${String(v).replace(/'/g, "''")}'`;
}

function buildSupabaseHeaders() {
  // Las nuevas Secret keys (sb_secret_...) se envían solo en el header `apikey`
  // (PostgREST/GoTrue rechazan `Authorization: Bearer sb_secret_...` porque esperan JWT).
  if (SERVICE_KEY.startsWith("sb_secret_")) {
    return { apikey: SERVICE_KEY };
  }
  return {
    apikey: SERVICE_KEY,
    authorization: `Bearer ${SERVICE_KEY}`,
  };
}

async function supabaseGet(endpoint) {
  const res = await fetch(`${SUPABASE_URL}${endpoint}`, {
    headers: buildSupabaseHeaders(),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Supabase GET ${endpoint} falló (${res.status}): ${body.slice(0, 200)}`);
  }
  return res.json();
}

async function fetchAllTable(table) {
  const rows = [];
  const pageSize = 1000;
  let offset = 0;
  while (true) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&limit=${pageSize}&offset=${offset}`, {
      headers: buildSupabaseHeaders(),
    });
    if (res.status === 404) {
      console.warn(`⚠️ Tabla '${table}' no encontrada en Supabase, se omite.`);
      return [];
    }
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Error leyendo tabla '${table}' (${res.status}): ${text.slice(0, 200)}`);
    }
    const batch = await res.json();
    rows.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }
  return rows;
}

function uploadDataUrlToR2(dataUrl, folder, userId) {
  const cleaned = String(dataUrl).trim();
  const match = cleaned.match(/^data:([^;,]+)(?:;[^,]*)?;base64,([\s\S]+)$/);
  if (!match) return dataUrl;
  const contentType = match[1].toLowerCase().trim();
  const base64Data = match[2].replace(/\s+/g, "");
  const extMap = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/pdf": "pdf",
  };
  const ext = extMap[contentType] || "jpg";
  const key = userId
    ? `${folder}/${userId}/${crypto.randomUUID()}.${ext}`
    : `${folder}/${crypto.randomUUID()}.${ext}`;
  if (DRY_RUN) {
    return `/api/files/${key}`;
  }
  const tmpFile = path.join(os.tmpdir(), `ganancy_r2_${crypto.randomUUID()}.${ext}`);
  fs.writeFileSync(tmpFile, Buffer.from(base64Data, "base64"));
  try {
    execFileSync(
      "npx",
      [
        "wrangler",
        "r2",
        "object",
        "put",
        `${R2_BUCKET_NAME}/${key}`,
        `--file=${tmpFile}`,
        `--content-type=${contentType}`,
        "--remote",
      ],
      { stdio: "pipe" },
    );
  } finally {
    fs.rmSync(tmpFile, { force: true });
  }
  return `/api/files/${key}`;
}

function replaceInlineDataUrls(text, folder, userId, counter) {
  if (!text || typeof text !== "string" || !text.includes("data:")) return text;
  return text.replace(
    /data:[a-z0-9.+-]+\/[a-z0-9.+-]+(?:;[^,"'\s]+)*;base64,[A-Za-z0-9+/=]+/gi,
    (match) => {
      if (match.length < 2048) return match;
      counter.count++;
      return uploadDataUrlToR2(match, folder, userId);
    },
  );
}

function extractLandingDataUrls(node, counter) {
  if (typeof node === "string") {
    if (node.startsWith("data:") && node.includes(";base64,") && node.length > 4096) {
      counter.count++;
      return uploadDataUrlToR2(node, "landing", null);
    }
    return node;
  }
  if (Array.isArray(node)) {
    return node.map((item) => extractLandingDataUrls(item, counter));
  }
  if (node && typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = extractLandingDataUrls(v, counter);
    }
    return out;
  }
  return node;
}

async function main() {
  console.log(`🔄 Conectando a Supabase (${SUPABASE_URL})...`);

  // 1. Obtener usuarios de Supabase Auth
  const authRes = await supabaseGet("/auth/v1/admin/users?page=1&per_page=1000");
  const authUsers = authRes?.users || [];
  const authById = new Map(authUsers.map((u) => [u.id, u]));

  // 2. Obtener las 7 tablas
  const [profiles, landingConfigs, activos, deudas, fijos, flujos, detalles] = await Promise.all([
    fetchAllTable("profiles"),
    fetchAllTable("landing_config"),
    fetchAllTable("activos"),
    fetchAllTable("deudas"),
    fetchAllTable("ingresos_egresos_fijos"),
    fetchAllTable("flujos_historicos"),
    fetchAllTable("detalles_mensuales"),
  ]);

  console.log("📊 Conteos leídos desde Supabase:");
  console.log({
    authUsers: authUsers.length,
    profiles: profiles.length,
    landing_config: landingConfigs.length,
    activos: activos.length,
    deudas: deudas.length,
    ingresos_egresos_fijos: fijos.length,
    flujos_historicos: flujos.length,
    detalles_mensuales: detalles.length,
  });

  // Unificar authUsers + profiles por id
  const userIds = new Set([...authUsers.map((u) => u.id), ...profiles.map((p) => p.id)]);
  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const statements = ["PRAGMA foreign_keys = OFF;"];
  let uploadedToR2 = 0;

  for (const id of userIds) {
    const authU = authById.get(id);
    const prof = profileById.get(id);
    const email = String(authU?.email || prof?.email || "").trim().toLowerCase();
    if (!email) continue;

    const displayName =
      prof?.display_name || authU?.user_metadata?.display_name || email.split("@")[0] || "Usuario";
    const initials = prof?.avatar_initials || displayName.substring(0, 2).toUpperCase();
    let avatarUrl = prof?.avatar_url || null;
    if (avatarUrl && String(avatarUrl).startsWith("data:")) {
      avatarUrl = uploadDataUrlToR2(avatarUrl, "avatars", id);
      uploadedToR2++;
    }
    const isAdmin = ADMIN_EMAILS.has(email) ? 1 : 0;
    const subStatus = isAdmin ? "plan_completo" : prof?.subscription_status || "trial";

    statements.push(
      `INSERT OR REPLACE INTO users (id, email, password_hash, google_sub, display_name, avatar_initials, avatar_url, subscription_status, mp_preapproval_id, mp_status, mp_billing_cycle, mp_next_payment_date, is_admin, created_at, updated_at) VALUES (${[
        sqlVal(id),
        sqlVal(email),
        "NULL",
        "NULL",
        sqlVal(displayName),
        sqlVal(initials),
        sqlVal(avatarUrl),
        sqlVal(subStatus),
        sqlVal(prof?.mp_preapproval_id || null),
        sqlVal(prof?.mp_status || null),
        sqlVal(prof?.mp_billing_cycle || "monthly"),
        sqlVal(prof?.mp_next_payment_date || null),
        sqlVal(isAdmin),
        sqlVal(prof?.created_at || authU?.created_at || new Date().toISOString()),
        sqlVal(prof?.updated_at || new Date().toISOString()),
      ].join(", ")});`,
    );
  }

  const landingR2Counter = { count: 0 };
  for (const lc of landingConfigs) {
    const parsedData = typeof lc.data === "string" ? JSON.parse(lc.data || "{}") : (lc.data || {});
    const cleanedData = extractLandingDataUrls(parsedData, landingR2Counter);
    const serialized = JSON.stringify(cleanedData);
    statements.push(
      `INSERT OR REPLACE INTO landing_config (id, data, updated_at) VALUES (${sqlVal(lc.id || "default")}, ${sqlVal(serialized)}, ${sqlVal(lc.updated_at || new Date().toISOString())});`,
    );
  }
  uploadedToR2 += landingR2Counter.count;

  const inlineR2Counter = { count: 0 };
  for (const a of activos) {
    const cleanName = replaceInlineDataUrls(a.name || "", "receipts", a.user_id, inlineR2Counter);
    statements.push(
      `INSERT OR REPLACE INTO activos (id, user_id, category_id, category_name, name, value, created_at) VALUES (${[
        sqlVal(a.id || crypto.randomUUID()),
        sqlVal(a.user_id),
        sqlVal(a.category_id || "otros"),
        sqlVal(a.category_name || ""),
        sqlVal(cleanName),
        sqlVal(Number(a.value || 0)),
        sqlVal(a.created_at || new Date().toISOString()),
      ].join(", ")});`,
    );
  }

  for (const d of deudas) {
    const cuotasJson = typeof d.cuotas === "string" ? d.cuotas : JSON.stringify(Array.isArray(d.cuotas) ? d.cuotas : []);
    const cleanDetails = replaceInlineDataUrls(d.details || "", "receipts", d.user_id, inlineR2Counter);
    statements.push(
      `INSERT OR REPLACE INTO deudas (id, user_id, name, total_original, interes, total, cuota_actual, cuotas_totales, monto_mensual, prepago, completed, details, tipo, fecha_vencimiento, cuotas, created_at) VALUES (${[
        sqlVal(d.id || crypto.randomUUID()),
        sqlVal(d.user_id),
        sqlVal(d.name || ""),
        sqlVal(Number(d.total_original || 0)),
        sqlVal(Number(d.interes || 0)),
        sqlVal(Number(d.total || 0)),
        sqlVal(Number(d.cuota_actual || 0)),
        sqlVal(Number(d.cuotas_totales || 1)),
        sqlVal(Number(d.monto_mensual || 0)),
        sqlVal(Number(d.prepago || 0)),
        sqlVal(Boolean(d.completed)),
        sqlVal(cleanDetails),
        sqlVal(d.tipo || "fija"),
        sqlVal(d.fecha_vencimiento || null),
        sqlVal(cuotasJson),
        sqlVal(d.created_at || new Date().toISOString()),
      ].join(", ")});`,
    );
  }
  uploadedToR2 += inlineR2Counter.count;

  for (const f of fijos) {
    statements.push(
      `INSERT OR REPLACE INTO ingresos_egresos_fijos (id, user_id, type, name, value, created_at) VALUES (${[
        sqlVal(f.id || crypto.randomUUID()),
        sqlVal(f.user_id),
        sqlVal(f.type || "egreso_fijo"),
        sqlVal(f.name || ""),
        sqlVal(Number(f.value || 0)),
        sqlVal(f.created_at || new Date().toISOString()),
      ].join(", ")});`,
    );
  }

  for (const fl of flujos) {
    statements.push(
      `INSERT OR REPLACE INTO flujos_historicos (id, user_id, month, q, ingresos, egresos, balance, created_at) VALUES (${[
        sqlVal(fl.id || crypto.randomUUID()),
        sqlVal(fl.user_id),
        sqlVal(fl.month || ""),
        sqlVal(fl.q || ""),
        sqlVal(Number(fl.ingresos || 0)),
        sqlVal(Number(fl.egresos || 0)),
        sqlVal(Number(fl.balance || 0)),
        sqlVal(fl.created_at || new Date().toISOString()),
      ].join(", ")});`,
    );
  }

  for (const dt of detalles) {
    let receiptUrl = dt.receipt_url || null;
    if (receiptUrl && String(receiptUrl).startsWith("data:")) {
      receiptUrl = uploadDataUrlToR2(receiptUrl, "receipts", dt.user_id);
      uploadedToR2++;
    }
    statements.push(
      `INSERT OR REPLACE INTO detalles_mensuales (id, user_id, month, type, name, value, paid, is_variable, due_date, reminder_enabled, reminder_email, reminder_time, receipt_url, created_at) VALUES (${[
        sqlVal(dt.id || crypto.randomUUID()),
        sqlVal(dt.user_id),
        sqlVal(dt.month || ""),
        sqlVal(dt.type || "egreso"),
        sqlVal(dt.name || ""),
        sqlVal(Number(dt.value || 0)),
        sqlVal(Boolean(dt.paid)),
        sqlVal(Boolean(dt.is_variable)),
        sqlVal(dt.due_date || null),
        sqlVal(Boolean(dt.reminder_enabled)),
        sqlVal(dt.reminder_email || null),
        sqlVal(dt.reminder_time || "3_days_before"),
        sqlVal(receiptUrl),
        sqlVal(dt.created_at || new Date().toISOString()),
      ].join(", ")});`,
    );
  }

  statements.push("PRAGMA foreign_keys = ON;");
  let maxStmtBytes = 0;
  let maxStmtPreview = "";
  for (const st of statements) {
    const len = Buffer.byteLength(st, "utf-8");
    if (len > maxStmtBytes) {
      maxStmtBytes = len;
      maxStmtPreview = st.slice(0, 80);
    }
  }
  console.log(
    `📦 Sentencias SQL generadas: ${statements.length} | Archivos base64 movidos a R2: ${uploadedToR2} (landing: ${landingR2Counter.count}) | Max sentencia: ${maxStmtBytes} bytes`,
  );
  if (maxStmtBytes > 95000) {
    console.warn(`⚠️ Sentencia grande detectada (${maxStmtBytes} bytes): ${maxStmtPreview}...`);
  }

  if (DRY_RUN) {
    console.log("✅ --dry-run completado sin modificar D1 ni R2.");
    return;
  }

  const tmpSql = path.join(os.tmpdir(), "ganancy_d1_import.sql");
  fs.writeFileSync(tmpSql, statements.join("\n"), "utf-8");
  try {
    console.log(`🚀 Importando en Cloudflare D1 (${D1_DB_NAME} --remote)...`);
    execFileSync(
      "npx",
      ["wrangler", "d1", "execute", D1_DB_NAME, "--remote", `--file=${tmpSql}`, "--yes"],
      { stdio: "inherit" },
    );

    console.log("🔎 Verificando conteo de filas en D1 remoto:");
    execFileSync(
      "npx",
      [
        "wrangler",
        "d1",
        "execute",
        D1_DB_NAME,
        "--remote",
        "--command",
        "SELECT 'users' AS tbl, COUNT(*) AS n FROM users UNION ALL SELECT 'landing_config', COUNT(*) FROM landing_config UNION ALL SELECT 'activos', COUNT(*) FROM activos UNION ALL SELECT 'deudas', COUNT(*) FROM deudas UNION ALL SELECT 'ingresos_egresos_fijos', COUNT(*) FROM ingresos_egresos_fijos UNION ALL SELECT 'flujos_historicos', COUNT(*) FROM flujos_historicos UNION ALL SELECT 'detalles_mensuales', COUNT(*) FROM detalles_mensuales;",
      ],
      { stdio: "inherit" },
    );
  } finally {
    fs.rmSync(tmpSql, { force: true });
  }

  console.log("✅ Migración completada y archivo SQL temporal eliminado.");
}

main().catch((err) => {
  console.error("❌ Error en la migración:", err.message || err);
  process.exit(1);
});
