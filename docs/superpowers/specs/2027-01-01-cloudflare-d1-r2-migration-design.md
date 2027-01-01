# Diseño de Migración: Supabase → Cloudflare Pages Functions + D1 + R2

**Fecha:** 2027-01-01  
**Proyecto:** Ganancy (`https://ganancy.cl/`)  
**Repositorio:** `/Users/dekgiovannirepetto/Documents/DEVELOPER/GANANCY`  
**Objetivo:** Reemplazar completamente Supabase (PostgreSQL, Auth y Storage) por **Cloudflare Pages Functions + D1 + R2** sobre el proyecto actual de Cloudflare Pages (`ganancy`), garantizando disponibilidad continua 24/7 sin pausas por inactividad, eliminando el bloqueo de sincronización en el frontend y migrando los datos existentes sin pérdida.

---

## 1. Arquitectura General

- **Hosting + API:** Proyecto existente de Cloudflare Pages (`ganancy`, dominio `https://ganancy.cl/`). El frontend Vite (`dist/`) y las APIs (`functions/api/*`) comparten exactamente el mismo origen (`https://ganancy.cl`).
- **Base de datos:** Cloudflare D1 (`ganancy-db`, binding `DB`). SQLite distribuido en el edge, sin pausas por inactividad.
- **Almacenamiento de archivos:** Cloudflare R2 (`ganancy-files`, binding `BUCKET`). Bucket privado para boletas/comprobantes escaneados y avatares de usuario, servido únicamente mediante proxy autenticado.
- **Configuración de bindings:** `wrangler.toml` en la raíz del repositorio declarando `d1_databases` (`DB`) y `r2_buckets` (`BUCKET`), replicado en Cloudflare Pages → Settings → Functions → Bindings para Production y Preview.
- **Dependencias eliminadas:** `@supabase/supabase-js` se elimina de `package.json`, `src/` y `functions/api/`. Se conservan los textos legales (`/terminos`, `/privacidad`, `/reembolsos`) y los precios de planes sin cambios.

---

## 2. Esquema de Base de Datos (D1 / SQLite)

Archivo de migración inicial: `migrations/0001_initial_schema.sql`.

```sql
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
```

### Reglas de datos y tipos
- Todos los `id` son `TEXT` (UUID v4 generado con `crypto.randomUUID()` para registros nuevos; preserva los UUID existentes al migrar desde Supabase).
- Los campos booleanos (`completed`, `paid`, `is_variable`, `reminder_enabled`, `is_admin`) se almacenan como `INTEGER` (`0`/`1`) y el backend los convierte a `boolean` en las respuestas JSON.
- `deudas.cuotas` se serializa como JSON array (`"[true,false]"`).
- `landing_config.data` se serializa como JSON.

---

## 3. Autenticación, Sesiones y Seguridad

Módulo compartido: `functions/api/_lib/auth.js`.

### 3.1 Contraseñas (PBKDF2 con Web Crypto API)
- Formato almacenado en `users.password_hash`: `pbkdf2_sha256$100000$<salt_hex>$<hash_hex>`.
- Salt aleatorio de 16 bytes (`crypto.getRandomValues`), 100.000 iteraciones de `PBKDF2` con `SHA-256` (32 bytes derivados).
- Comparación en tiempo constante para evitar ataques de temporización.
- Longitud mínima de contraseña: 8 caracteres en registro nuevo.
- Si una cuenta migrada (o creada solo con Google) tiene `password_hash IS NULL` e intenta entrar con correo/contraseña, `/api/auth/login` responde `400` con un mensaje claro indicando que ingrese con **Google** (y una vez dentro puede definir una contraseña desde su perfil vía `POST /api/auth/set-password`).

### 3.2 Sesiones en Cookie HttpOnly
- Nombre de cookie: `ganancy_session`.
- Atributos: `HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000` (30 días), añadiendo `Secure` cuando el protocolo es `https:`.
- El valor en la cookie es un token aleatorio de 32 bytes en base64url; en D1 `sessions.token_hash` solo se guarda su `SHA-256` en hex (si alguien lee la tabla `sessions`, no puede suplantar sesiones activas).
- En cada `logout`, se borra el registro de `sessions` y se expira la cookie inmediatamente.
- Limpieza oportunista: al crear sesión se borran sesiones vencidas (`expires_at < now`) del usuario.

### 3.3 Google OAuth 2.0 Directo
- `GET /api/auth/google`:
  - Genera `state` aleatorio (32 bytes hex), lo guarda en cookie `ganancy_oauth_state` (`HttpOnly; SameSite=Lax; Max-Age=600; Path=/api/auth/google/callback`) y redirige a `https://accounts.google.com/o/oauth2/v2/auth` con `scope=openid email profile` y `redirect_uri=${origin}/api/auth/google/callback`.
- `GET /api/auth/google/callback`:
  - Valida `state` contra la cookie (protección CSRF) y la expira.
  - Intercambia `code` en `https://oauth2.googleapis.com/token` usando `env.GOOGLE_CLIENT_ID` y `env.GOOGLE_CLIENT_SECRET`.
  - Consulta `https://openidconnect.googleapis.com/v1/userinfo` (`sub`, `email`, `email_verified`, `name`, `picture`). Rechaza si `email_verified !== true`.
  - Busca usuario en D1 por `google_sub` o por `email` (enlazando automáticamente cuentas migradas desde Supabase). Si no existe, crea usuario nuevo en `users` con `subscription_status = 'trial'`.
  - Crea sesión en `sessions`, setea `ganancy_session` y redirige `302` a `/`.

### 3.4 Control de Acceso (reemplazo de RLS)
- `requireAuth(request, env)` valida la cookie contra `sessions JOIN users` (comprobando `expires_at > now`). Si falla devuelve `401`.
- Todas las consultas y mutaciones sobre tablas financieras filtran obligatoriamente por `WHERE user_id = ?` usando `user.id` de la sesión; jamás se acepta `user_id` del cuerpo JSON.
- `requireAdmin(request, env)` exige `user.is_admin === 1`. Las cuentas `contacto@ganancy.cl` y `metincacontacto@gmail.com` se inicializan con `is_admin = 1` y `subscription_status = 'plan_completo'`.
- `PATCH /api/profile` solo permite editar `display_name`, `avatar_initials` y `avatar_url`. Los campos `subscription_status`, `mp_*` e `is_admin` son solo modificables por webhooks de Mercado Pago o rutas admin.

---

## 4. Almacenamiento Privado en R2

- **Estructura de claves en `BUCKET` (`ganancy-files`):**
  - Boletas/comprobantes: `receipts/{userId}/{uuid}.{ext}` (`jpg`, `png`, `webp`, `pdf`).
  - Avatares: `avatars/{userId}/{uuid}.{ext}` (`jpg`, `png`, `webp`).
- **`POST /api/files/upload`:**
  - Requiere sesión (`requireAuth`).
  - Acepta `multipart/form-data` (`file`, `kind: 'receipt' | 'avatar'`).
  - Valida MIME permitido y tamaño máximo (`5 MB` para boletas, `2 MB` para avatares).
  - Sube a `env.BUCKET.put(key, arrayBuffer, { httpMetadata: { contentType } })` y responde `{ url: "/api/files/" + key, key }`.
- **`GET /api/files/[[path]]`:**
  - Requiere sesión (`requireAuth`).
  - Verifica que el segundo segmento de la ruta (`receipts/{userId}/...` o `avatars/{userId}/...`) coincida con `user.id` (o `user.is_admin === 1`). Si no, responde `403`.
  - Devuelve el objeto desde `env.BUCKET.get(key)` con `Cache-Control: private, max-age=86400` y `Content-Type` original.

---

## 5. Contrato de Endpoints API (`functions/api/`)

| Ruta | Métodos | Acceso | Propósito |
|---|---|---|---|
| `/api/auth/register` | `POST` | Público | Crea usuario en D1 (`PBKDF2`), inicia sesión por cookie |
| `/api/auth/login` | `POST` | Público | Valida email/password en D1, inicia sesión por cookie |
| `/api/auth/logout` | `POST` | Autenticado | Elimina sesión en D1 y limpia cookie |
| `/api/auth/me` | `GET` | Público/Auth | Devuelve `{ user }` o `{ user: null }` sin lanzar errores bloqueantes |
| `/api/auth/google` | `GET` | Público | Inicia flujo OAuth Google |
| `/api/auth/google/callback` | `GET` | Público | Completa OAuth Google y emite cookie de sesión |
| `/api/landing-config` | `GET`, `PUT` | Público / Admin | Lee o guarda `landing_config` (`id = 'default'`) |
| `/api/data` | `GET` | Autenticado | Devuelve las 5 tablas financieras en 1 llamada (`env.DB.batch`) |
| `/api/data/clear` | `POST` | Autenticado | Vacía las 5 tablas financieras del usuario |
| `/api/data/seed-demo` | `POST` | Autenticado | Siembra plantilla demo del usuario en D1 |
| `/api/activos` | `POST`, `PATCH`, `DELETE` | Autenticado | CRUD de activos del usuario |
| `/api/deudas` | `POST`, `PATCH`, `DELETE` | Autenticado | CRUD de deudas del usuario |
| `/api/fijos` | `POST`, `PATCH`, `DELETE` | Autenticado | CRUD de ingresos/egresos fijos y variables |
| `/api/flujos` | `POST`, `PATCH`, `DELETE` | Autenticado | CRUD de flujos históricos mensuales |
| `/api/detalles` | `POST`, `PATCH`, `DELETE` | Autenticado | CRUD de detalles mensuales (soporta lote en `POST`) |
| `/api/profile` | `PATCH` | Autenticado | Actualiza nombre, iniciales o `avatar_url` |
| `/api/files/upload` | `POST` | Autenticado | Sube boleta o avatar a R2 |
| `/api/files/[[path]]` | `GET` | Dueño / Admin | Sirve archivo privado desde R2 |
| `/api/admin/profiles` | `GET`, `PATCH` | Admin | Lista usuarios y actualiza `subscription_status` |
| `/api/mp-create-subscription` | `POST` | Autenticado | Crea suscripción en Mercado Pago Chile (lee sesión desde cookie) |
| `/api/mp-webhook` | `POST` | Firma HMAC MP | Sincroniza estado de suscripción en D1 `users` |
| `/api/mp-cancel-subscription` | `POST` | Autenticado | Cancela suscripción en MP y actualiza D1 `users` |
| `/api/mp-sync-subscription` | `POST` | Autenticado | Sincroniza retorno `?mp_return=1&preapproval_id=...` en D1 `users` |

---

## 6. Cambios en Frontend y Prevención de Bloqueos

1. **Nuevo cliente HTTP (`src/lib/apiClient.js`):**
   - Wrapper `apiFetch(path, options)` con `credentials: 'include'`, `AbortController` con timeout configurable (por defecto `12_000 ms`) y manejo uniforme de errores JSON.
   - Reemplaza `src/lib/supabaseClient.js`.
2. **Servicio financiero (`src/lib/financialService.js`):**
   - `fetchAllUserData()` llama `GET /api/data` (una sola petición HTTP + `DB.batch` en servidor).
   - `initializeDefaultUserData()` llama `POST /api/data/seed-demo`.
   - Expone helpers limpios para CRUD de `activos`, `deudas`, `fijos`, `flujos`, `detalles` y subida de archivos `uploadFileToR2(file, kind)`.
3. **Eliminación definitiva del spinner infinito en `src/App.jsx`:**
   - Se elimina la restauración ciega de `currentUser` desde `localStorage` antes de validar la sesión real. Al montar, `App.jsx` llama a `GET /api/auth/me` con timeout de `10 s`.
   - La carga financiera depende de `[currentUser?.id, currentUser?.provider]` (no del objeto `currentUser` completo) y usa bandera de cancelación para evitar carreras.
   - Si la carga tarda más de 6 segundos, la pantalla de carga muestra botones explícitos **"Reintentar"** y **"Cerrar sesión / Volver al inicio"**.
   - Todos los 44 llamados directos a `supabase.from(...)` en `App.jsx` se reemplazan por helpers de `apiClient` / `financialService`.
4. **Vistas actualizadas:**
   - `src/sections/LoginView.jsx`: usa `/api/auth/login`, `/api/auth/register` y `window.location.href = '/api/auth/google'` (elimina banner "Supabase no configurado" y OAuth simulado).
   - `src/sections/DashboardView.jsx`: tras comprimir la imagen de boleta escaneada, la sube a `/api/files/upload` (si el usuario está autenticado en la nube; en modo demo mantiene data URL local) y guarda la URL `/api/files/receipts/...`.
   - `src/sections/FlujoMensualView.jsx`: el visor de comprobantes renderiza imágenes tanto `data:`/`blob:` como `/api/files/...` y reemplaza el texto `"registrado en Supabase"` por `"respaldado en la nube"`.
   - `src/sections/SubscriptionView.jsx`: las llamadas a `/api/mp-*` usan `credentials: 'include'` (ya no piden token a `supabase.auth.getSession()`).
   - `src/sections/AdminConsoleView.jsx`: usa `GET/PATCH /api/admin/profiles`.
   - `index.html`: actualiza CSP a `connect-src 'self';` (ya no necesita `https://*.supabase.co wss://*.supabase.co`).
   - `public/sw.js`: excluye rutas `/api/*` del caché offline del Service Worker para no servir datos financieros o de sesión obsoletos.

---

## 7. Migración de Datos (Supabase → D1 + R2)

Script local de ejecución única: `scripts/migrate-supabase-to-d1.mjs` (no almacena credenciales; lee variables de entorno locales al ejecutarlo).

1. **Requisitos previos:**
   - Proyecto Supabase `afkdpkttgpdcyudcfbfp` reanudado temporalmente.
   - D1 `ganancy-db` y R2 `ganancy-files` creados en Cloudflare y migración `0001_initial_schema.sql` aplicada.
2. **Proceso automatizado del script:**
   - Descarga vía REST (con `SUPABASE_SERVICE_ROLE_KEY` en entorno local) las 7 tablas: `profiles`, `landing_config`, `activos`, `deudas`, `ingresos_egresos_fijos`, `flujos_historicos`, `detalles_mensuales`.
   - Extrae correos desde `auth.admin.listUsers` para completar `users.email` de cada perfil.
   - Detecta cualquier `receipt_url` o `avatar_url` en formato `data:image/...;base64,...`, los convierte a archivos binarios locales y los sube a R2 (`wrangler r2 object put`) reescribiendo la URL a `/api/files/...`.
   - Genera un archivo SQL idempotente (`INSERT OR REPLACE`) fuera del repo (`/tmp/ganancy_d1_import.sql`) y se ejecuta con `wrangler d1 execute ganancy-db --remote --file=/tmp/ganancy_d1_import.sql`.
   - Verifica conteos de filas tabla por tabla (`Supabase count === D1 count`).
3. **Acceso de usuarios migrados:**
   - Como los hashes bcrypt de `auth.users` no son exportables por API de Supabase, los usuarios migrados (incluido el administrador) ingresan inmediatamente usando **Continuar con Google** (enlazado automáticamente por correo) o restableciendo su contraseña inicial.
4. **Variables de entorno en Cloudflare Pages (Production):**
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `MP_ACCESS_TOKEN`
   - `MP_WEBHOOK_SECRET`
   - *(Ya no se requieren `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL` ni `SUPABASE_SERVICE_ROLE_KEY`.)*

---

## 8. Estrategia de Verificación

1. **Local / Wrangler:** pruebas con D1 local y R2 local (`wrangler pages dev` o scripts de prueba de endpoints) validando registro, login, cookie `HttpOnly`, aislamiento entre usuarios (`403`/`404` cruzado), CRUD de las 5 tablas, subida/lectura de R2 y webhooks de Mercado Pago.
2. **Migración:** conteo exacto de registros por tabla entre Supabase y D1 remoto tras importar.
3. **Build & UI:** verificación de sintaxis, build limpio de Vite (`vite build`), pruebas en navegador de landing, login, demo, carga de datos reales, subida de boleta a R2, consola sin errores y verificación de que `/terminos`, `/privacidad` y `/reembolsos` siguen intactos.
4. **Despliegue:** commit y push a `origin main` solo tras confirmación explícita de Dek.
