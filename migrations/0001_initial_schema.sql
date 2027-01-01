PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT,
  google_sub TEXT UNIQUE,
  display_name TEXT NOT NULL DEFAULT 'Usuario',
  avatar_initials TEXT NOT NULL DEFAULT 'US',
  avatar_url TEXT,
  subscription_status TEXT NOT NULL DEFAULT 'trial',
  mp_preapproval_id TEXT UNIQUE,
  mp_status TEXT,
  mp_billing_cycle TEXT NOT NULL DEFAULT 'monthly',
  mp_next_payment_date TEXT,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS landing_config (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS activos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id TEXT NOT NULL,
  category_name TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_activos_user_id ON activos(user_id);

CREATE TABLE IF NOT EXISTS deudas (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  total_original REAL NOT NULL DEFAULT 0,
  interes REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  cuota_actual INTEGER NOT NULL DEFAULT 0,
  cuotas_totales INTEGER NOT NULL DEFAULT 1,
  monto_mensual REAL NOT NULL DEFAULT 0,
  prepago REAL NOT NULL DEFAULT 0,
  completed INTEGER NOT NULL DEFAULT 0,
  details TEXT NOT NULL DEFAULT '',
  tipo TEXT NOT NULL DEFAULT 'fija',
  fecha_vencimiento TEXT,
  cuotas TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_deudas_user_id ON deudas(user_id);

CREATE TABLE IF NOT EXISTS ingresos_egresos_fijos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_fijos_user_id ON ingresos_egresos_fijos(user_id);

CREATE TABLE IF NOT EXISTS flujos_historicos (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  q TEXT NOT NULL DEFAULT '',
  ingresos REAL NOT NULL DEFAULT 0,
  egresos REAL NOT NULL DEFAULT 0,
  balance REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_flujos_user_month ON flujos_historicos(user_id, month);

CREATE TABLE IF NOT EXISTS detalles_mensuales (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  value REAL NOT NULL DEFAULT 0,
  paid INTEGER NOT NULL DEFAULT 0,
  is_variable INTEGER NOT NULL DEFAULT 0,
  due_date TEXT,
  reminder_enabled INTEGER NOT NULL DEFAULT 0,
  reminder_email TEXT,
  reminder_time TEXT NOT NULL DEFAULT '3_days_before',
  receipt_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_detalles_user_month ON detalles_mensuales(user_id, month);
