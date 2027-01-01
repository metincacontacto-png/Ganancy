# Cloudflare D1 + R2 + Pages Functions Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Regla de despliegue del usuario:** No hacer `git commit`, `git push` ni `deploy` a producción sin confirmación explícita de Dek al final de la verificación.

**Goal:** Reemplazar por completo Supabase (PostgreSQL, Auth y Storage) por **Cloudflare Pages Functions + D1 (`ganancy-db`) + R2 (`ganancy-files`)** manteniendo el dominio `https://ganancy.cl/`, migrando los datos existentes de Supabase sin pérdida, soportando correo/contraseña + Google OAuth, y eliminando el bloqueo infinito del spinner de sincronización.

**Architecture:** Todo corre bajo el proyecto existente de Cloudflare Pages (`ganancy`) en el mismo origen (`https://ganancy.cl/api/*`), eliminando CORS y permitiendo sesiones con cookies `HttpOnly; Secure; SameSite=Lax` respaldadas en D1 (`sessions`). Un helper central (`functions/api/_lib/auth.js`) aplica aislamiento por `user_id` y permisos `is_admin` en cada endpoint, R2 guarda boletas y avatares en modo privado servidos tras validación de sesión, y el frontend usa un cliente HTTP con timeout (`src/lib/apiClient.js`) y `GET /api/data` en una sola transacción `DB.batch(...)`.

**Tech Stack:** Cloudflare Pages Functions (Workers runtime), Cloudflare D1 (SQLite), Cloudflare R2, Web Crypto API (PBKDF2-SHA256 + SHA-256), Google OAuth 2.0, Mercado Pago Chile Preapproval API, React 19 + Vite, Node.js `node:test`.

---

## Mapa de Archivos

**Nuevos:**
- `wrangler.toml` — Configuración de Cloudflare Pages + bindings `DB` (D1) y `BUCKET` (R2).
- `migrations/0001_initial_schema.sql` — Esquema inicial de las 8 tablas en D1.
- `functions/api/_lib/http.js` — Utilidades JSON, cookies y lectura segura de body.
- `functions/api/_lib/auth.js` — Hashing PBKDF2-SHA256, sesiones D1, `requireAuth`, `requireAdmin`, `sanitizeUser`.
- `functions/api/auth/register.js` — `POST /api/auth/register`
- `functions/api/auth/login.js` — `POST /api/auth/login`
- `functions/api/auth/logout.js` — `POST /api/auth/logout`
- `functions/api/auth/me.js` — `GET /api/auth/me`
- `functions/api/auth/set-password.js` — `POST /api/auth/set-password`
- `functions/api/auth/google.js` — `GET /api/auth/google`
- `functions/api/auth/google/callback.js` — `GET /api/auth/google/callback`
- `functions/api/landing-config.js` — `GET / PUT /api/landing-config`
- `functions/api/data.js` — `GET /api/data` (carga paralela vía `DB.batch`)
- `functions/api/data/clear.js` — `POST /api/data/clear`
- `functions/api/data/seed-demo.js` — `POST /api/data/seed-demo`
- `functions/api/activos.js` — `POST / PATCH / DELETE /api/activos`
- `functions/api/deudas.js` — `POST / PATCH / DELETE /api/deudas`
- `functions/api/fijos.js` — `POST / PATCH / DELETE /api/fijos`
- `functions/api/flujos.js` — `POST / PATCH / DELETE /api/flujos`
- `functions/api/detalles.js` — `POST / PATCH / DELETE /api/detalles`
- `functions/api/profile.js` — `PATCH /api/profile`
- `functions/api/admin/profiles.js` — `GET / PATCH /api/admin/profiles`
- `functions/api/files/upload.js` — `POST /api/files/upload` (R2)
- `functions/api/files/[[path]].js` — `GET /api/files/...` (R2 autenticado)
- `src/lib/apiClient.js` — Cliente fetch con `credentials: 'include'` y timeout `12s`.
- `scripts/migrate-supabase-to-d1.mjs` — Script local único para migrar datos de Supabase a D1 + R2.
- `tests/helpers/mockEnv.mjs` — Mock D1 + R2 en memoria para tests unitarios con `node --test`.
- `tests/auth.test.mjs`, `tests/data-endpoints.test.mjs`, `tests/files-endpoints.test.mjs`, `tests/mp-endpoints.test.mjs`.

**Modificados:**
- `functions/api/mp-create-subscription.js`, `functions/api/mp-webhook.js`, `functions/api/mp-cancel-subscription.js`, `functions/api/mp-sync-subscription.js`
- `src/lib/financialService.js`
- `src/App.jsx`
- `src/sections/LoginView.jsx`
- `src/sections/DashboardView.jsx`
- `src/sections/FlujoMensualView.jsx`
- `src/sections/SubscriptionView.jsx`
- `src/sections/AdminConsoleView.jsx`
- `index.html`, `public/sw.js`, `.env.example`, `package.json`

**Eliminados al completar la migración:**
- `src/lib/supabaseClient.js`

---

### Task 1: Crear Esquema D1, Provisionar `ganancy-db` y `ganancy-files`, y Configurar `wrangler.toml`

**Files:**
- Create: `migrations/0001_initial_schema.sql`
- Create: `wrangler.toml`

- [ ] **Step 1: Escribir `migrations/0001_initial_schema.sql`**

Crear el archivo con las 8 tablas (`users`, `sessions`, `landing_config`, `activos`, `deudas`, `ingresos_egresos_fijos`, `flujos_historicos`, `detalles_mensuales`) e índices especificados en la Sección 2 de `docs/superpowers/specs/2027-01-01-cloudflare-d1-r2-migration-design.md`.

- [ ] **Step 2: Crear base de datos D1 `ganancy-db` y bucket R2 `ganancy-files` en Cloudflare**

Run:
```bash
npx wrangler d1 create ganancy-db
npx wrangler r2 bucket create ganancy-files
```
Expected: `wrangler` devuelve el `database_id` UUID de `ganancy-db` y confirma creación del bucket `ganancy-files`.

- [ ] **Step 3: Escribir `wrangler.toml` con el `database_id` real**

```toml
name = "ganancy"
compatibility_date = "2025-04-01"
pages_build_output_dir = "dist"

[[d1_databases]]
binding = "DB"
database_name = "ganancy-db"
database_id = "<UUID_DEVUELTO_POR_WRANGLER>"
migrations_dir = "migrations"

[[r2_buckets]]
binding = "BUCKET"
bucket_name = "ganancy-files"
```

- [ ] **Step 4: Aplicar la migración SQL a D1 local y D1 remoto**

Run:
```bash
npx wrangler d1 migrations apply ganancy-db --local
npx wrangler d1 migrations apply ganancy-db --remote
npx wrangler d1 execute ganancy-db --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
```
Expected: Lista las 8 tablas (`activos`, `detalles_mensuales`, `deudas`, `flujos_historicos`, `ingresos_egresos_fijos`, `landing_config`, `sessions`, `users`).

---

### Task 2: Helpers Compartidos (`http.js`, `auth.js`) y Suite Base de Tests

**Files:**
- Create: `functions/api/_lib/http.js`
- Create: `functions/api/_lib/auth.js`
- Create: `tests/helpers/mockEnv.mjs`
- Create: `tests/auth.test.mjs`

- [ ] **Step 1: Escribir `tests/helpers/mockEnv.mjs` y `tests/auth.test.mjs` (TDD)**

El mock implementa un motor D1 ligero respaldado por SQLite real (`node:sqlite` disponible en Node 24) y un `Map` en memoria que simula `env.BUCKET` (`put`, `get`, `delete`), de modo que cada consulta SQL real se prueba contra SQLite auténtico sin mockear SQL a mano.

`tests/auth.test.mjs` verifica:
- `hashPassword` + `verifyPassword` (contraseña correcta -> `true`, incorrecta -> `false`, dos hashes de la misma clave tienen distinto salt).
- `createSession` + `getSessionUser` (lee cookie `ganancy_session`, devuelve usuario sanitizado sin `password_hash`, rechaza sesión expirada).
- `destroySession` (revoca sesión y limpia cookie).
- `requireAuth` (devuelve `401` sin cookie) y `requireAdmin` (devuelve `403` si `is_admin = 0`, pasa si `is_admin = 1`).

- [ ] **Step 2: Ejecutar el test y verificar que falla antes de implementar**

Run: `node --test tests/auth.test.mjs`
Expected: FAIL (`ERR_MODULE_NOT_FOUND`).

- [ ] **Step 3: Implementar `functions/api/_lib/http.js` y `functions/api/_lib/auth.js`**

- `http.js`: `jsonResponse(body, status, extraHeaders)`, `readJson(request)`, `parseCookies(cookieHeader)`, `buildCookie(name, value, opts)`.
- `auth.js`:
  - `ADMIN_EMAILS = new Set(['contacto@ganancy.cl', 'metincacontacto@gmail.com'])`
  - `hashPassword(password)` / `verifyPassword(password, storedHash)` usando Web Crypto `PBKDF2` (`SHA-256`, `100000` iteraciones, salt 16 bytes, comparación constante).
  - `sha256Hex(str)` y `randomToken(bytes)`.
  - `createSession(env, userId, request)` -> inserta en `sessions` (`30 días`), borra vencidas, devuelve header `Set-Cookie`.
  - `destroySession(env, request)` -> borra en `sessions`, devuelve header `Set-Cookie` expirado.
  - `getSessionUser(request, env)` -> consulta `sessions JOIN users WHERE token_hash = ? AND expires_at > ?`.
  - `requireAuth(request, env)` / `requireAdmin(request, env)` / `sanitizeUser(row)`.

- [ ] **Step 4: Correr tests y verificar PASS**

Run: `node --test tests/auth.test.mjs`
Expected: PASS (todos los casos en verde).

---

### Task 3: Endpoints de Autenticación y Google OAuth

**Files:**
- Create: `functions/api/auth/register.js`
- Create: `functions/api/auth/login.js`
- Create: `functions/api/auth/logout.js`
- Create: `functions/api/auth/me.js`
- Create: `functions/api/auth/set-password.js`
- Create: `functions/api/auth/google.js`
- Create: `functions/api/auth/google/callback.js`
- Create: `tests/auth-endpoints.test.mjs`

- [ ] **Step 1: Escribir `tests/auth-endpoints.test.mjs`**

Prueba:
- `POST /api/auth/register` (crea usuario, devuelve `201` + cookie `HttpOnly`, rechaza duplicado `409` y clave `< 8` chars `400`).
- `POST /api/auth/login` (valida clave, rechaza mala clave `401`, y si `password_hash IS NULL` devuelve `400` indicando acceso con Google).
- `GET /api/auth/me` (devuelve `{ user }` con cookie y `{ user: null }` sin cookie).
- `POST /api/auth/set-password` (permite a usuario autenticado definir/cambiar contraseña).
- `POST /api/auth/logout` (invalida sesión y `/api/auth/me` vuelve a devolver `null`).
- `GET /api/auth/google` (emite `302` hacia `accounts.google.com` + cookie `ganancy_oauth_state`).
- `GET /api/auth/google/callback` (rechaza `state` faltante o distinto con `400`).

- [ ] **Step 2: Verificar que el test falla**

Run: `node --test tests/auth-endpoints.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implementar los 7 endpoints de `functions/api/auth/`**

Cada handler valida `env.DB`, usa `auth.js` y `http.js`, aplica `is_admin = 1` + `subscription_status = 'plan_completo'` automáticamente para correos en `ADMIN_EMAILS`.

- [ ] **Step 4: Ejecutar tests y `node --check`**

Run: `node --test tests/auth-endpoints.test.mjs && node --check functions/api/auth/*.js functions/api/auth/google/*.js`
Expected: PASS y sintaxis sin errores.

---

### Task 4: Endpoints de Datos Financieros, Perfil, Landing y Admin

**Files:**
- Create: `functions/api/data.js`
- Create: `functions/api/data/clear.js`
- Create: `functions/api/data/seed-demo.js`
- Create: `functions/api/activos.js`
- Create: `functions/api/deudas.js`
- Create: `functions/api/fijos.js`
- Create: `functions/api/flujos.js`
- Create: `functions/api/detalles.js`
- Create: `functions/api/profile.js`
- Create: `functions/api/landing-config.js`
- Create: `functions/api/admin/profiles.js`
- Create: `tests/data-endpoints.test.mjs`

- [ ] **Step 1: Escribir `tests/data-endpoints.test.mjs`**

Prueba:
- `GET /api/data` devuelve el payload completo (`assetsState`, `debtsState`, `ingresosFijosState`, `egresosFijosState`, `ingresosVariablesState`, `egresosVariablesState`, `historicalFlowsState`, `monthlyDetailsState`).
- CRUD completo de `activos`, `deudas` (con array `cuotas` JSON), `fijos`, `flujos`, `detalles` (individual y lote).
- **Aislamiento de seguridad:** Usuario B no puede leer, editar ni borrar registros de Usuario A.
- `PATCH /api/profile`: actualiza `display_name`, pero ignora intentos de modificar `subscription_status`, `is_admin` o `mp_status`.
- `GET /api/landing-config` público y `PUT /api/landing-config` bloqueado (`403`) para no-admin, permitido (`200`) para admin.
- `GET / PATCH /api/admin/profiles`: bloqueado (`403`) para no-admin, permitido (`200`) para admin.
- `POST /api/data/clear`: borra solo las filas del usuario autenticado.

- [ ] **Step 2: Verificar que falla antes de implementar**

Run: `node --test tests/data-endpoints.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implementar los 11 endpoints en `functions/api/`**

Todos los endpoints:
- Llaman `requireAuth(request, env)` (o `requireAdmin(request, env)`).
- Filtran siempre por `user_id = user.id`.
- `GET /api/data` usa `env.DB.batch([...])` con las 5 consultas en una sola ronda.

- [ ] **Step 4: Ejecutar tests y verificación de sintaxis**

Run: `node --test tests/data-endpoints.test.mjs`
Expected: PASS.

---

### Task 5: Almacenamiento Privado en R2 (`upload` y proxy `[[path]]`)

**Files:**
- Create: `functions/api/files/upload.js`
- Create: `functions/api/files/[[path]].js`
- Create: `tests/files-endpoints.test.mjs`

- [ ] **Step 1: Escribir `tests/files-endpoints.test.mjs`**

Prueba:
- `POST /api/files/upload` sin sesión -> `401`.
- MIME no permitido (ej. `text/html`) -> `400`.
- Archivo demasiado grande (`> 5 MB` boleta / `> 2 MB` avatar) -> `413`.
- Subida válida de imagen `image/jpeg` -> `201` con `{ url: "/api/files/receipts/<userId>/..." }`.
- `GET /api/files/receipts/<userId>/<file>`: dueño recibe `200` + bytes originales; otro usuario recibe `403`; admin recibe `200`; ruta con `..` recibe `400`.

- [ ] **Step 2: Verificar que falla antes de implementar**

Run: `node --test tests/files-endpoints.test.mjs`
Expected: FAIL.

- [ ] **Step 3: Implementar `functions/api/files/upload.js` y `functions/api/files/[[path]].js`**

- [ ] **Step 4: Ejecutar tests**

Run: `node --test tests/files-endpoints.test.mjs`
Expected: PASS.

---

### Task 6: Migrar los 4 Endpoints de Mercado Pago de Supabase a D1 + Cookie Auth

**Files:**
- Modify: `functions/api/mp-create-subscription.js`
- Modify: `functions/api/mp-webhook.js`
- Modify: `functions/api/mp-cancel-subscription.js`
- Modify: `functions/api/mp-sync-subscription.js`
- Create: `tests/mp-endpoints.test.mjs`

- [ ] **Step 1: Escribir `tests/mp-endpoints.test.mjs`**

Prueba:
- `mp-create-subscription`: sin sesión -> `401`, con sesión pero sin `MP_ACCESS_TOKEN` -> `503`.
- `mp-webhook`: firma HMAC inválida -> `401`; firma válida + mock `fetch` de Mercado Pago -> actualiza `users.subscription_status`, `mp_preapproval_id`, `mp_status`, `mp_billing_cycle`, `mp_next_payment_date` en D1; mantiene protección anti-sobrescritura si llega cancelación del plan anterior; respeta periodo pagado vigente al cancelar.
- `mp-cancel-subscription` y `mp-sync-subscription`: validan sesión por cookie y ownership `user.id`.

- [ ] **Step 2: Actualizar los 4 archivos `functions/api/mp-*.js`**

Eliminar `import { createClient } from "@supabase/supabase-js"` y reemplazar por `requireAuth(request, env)` + consultas preparadas a `env.DB` (`users`). Mantener intactos precios CLP, validación HMAC SHA-256 y lógica de cancelación.

- [ ] **Step 3: Ejecutar tests y `node --check`**

Run: `node --test tests/mp-endpoints.test.mjs && node --check functions/api/mp-*.js`
Expected: PASS.

---

### Task 7: Nuevo Cliente Frontend (`apiClient.js`) y Servicio Financiero (`financialService.js`)

**Files:**
- Create: `src/lib/apiClient.js`
- Modify: `src/lib/financialService.js`

- [ ] **Step 1: Crear `src/lib/apiClient.js`**

Exporta `apiFetch(path, options = {})` (con `credentials: 'include'`, timeout `12_000 ms` vía `AbortController`, parsing JSON seguro y error tipado `{ status, message }`) y `apiUpload(path, formData, timeoutMs = 20000)`.

- [ ] **Step 2: Reescribir `src/lib/financialService.js`**

- Eliminar `import { supabase } from './supabaseClient'`.
- `fetchAllUserData()` -> `apiFetch('/api/data')`.
- `clearAllUserData()` -> `apiFetch('/api/data/clear', { method: 'POST' })`.
- `initializeDefaultUserData()` -> `apiFetch('/api/data/seed-demo', { method: 'POST' })`.
- Exportar helpers CRUD (`createAsset`, `updateAsset`, `deleteAsset`, `createDebt`, `updateDebt`, `deleteDebt`, `createFixedItem`, `updateFixedItem`, `deleteFixedItem`, `createFlow`, `updateFlow`, `deleteFlow`, `createDetails`, `updateDetail`, `deleteDetail`, `updateProfile`, `fetchLandingConfigApi`, `saveLandingConfigApi`, `uploadFileToR2`).

- [ ] **Step 3: Verificar sintaxis**

Run: `node --check src/lib/apiClient.js src/lib/financialService.js`
Expected: Exit code 0.

---

### Task 8: Actualizar Vistas Frontend, Eliminar Spinner Infinito, Limpiar CSP, SW y `package.json`

**Files:**
- Modify: `src/App.jsx`
- Modify: `src/sections/LoginView.jsx`
- Modify: `src/sections/DashboardView.jsx`
- Modify: `src/sections/FlujoMensualView.jsx`
- Modify: `src/sections/SubscriptionView.jsx`
- Modify: `src/sections/AdminConsoleView.jsx`
- Modify: `index.html`
- Modify: `public/sw.js`
- Modify: `.env.example`
- Modify: `package.json`
- Delete: `src/lib/supabaseClient.js`

- [ ] **Step 1: Actualizar `src/App.jsx`**
  - Reemplazar las 44 llamadas directas a `supabase` por `apiClient` / `financialService`.
  - Cambiar `provider: 'supabase'` por `provider: 'cloud'` en toda la app.
  - Al montar, llamar a `GET /api/auth/me` (con timeout `10s`, sin restaurar ciegamente `localStorage.currentUser`).
  - Dependencia de carga de datos: `[currentUser?.id, currentUser?.provider]` + bandera `cancelled` en cleanup.
  - En la pantalla `"Sincronizando datos en la nube..."`, después de 6 segundos mostrar botones **"Reintentar"** y **"Cerrar sesión / Volver al inicio"**.
  - Al cerrar sesión, llamar `POST /api/auth/logout` y limpiar estado local.

- [ ] **Step 2: Actualizar `src/sections/LoginView.jsx`**
  - Registro: `POST /api/auth/register`.
  - Inicio de sesión: `POST /api/auth/login`.
  - Google OAuth: `window.location.href = '/api/auth/google'`.
  - Eliminar banner `"Supabase no configurado"` y flujo OAuth simulado.

- [ ] **Step 3: Actualizar `src/sections/DashboardView.jsx` y `src/sections/FlujoMensualView.jsx`**
  - En `DashboardView.jsx` (`handleReceiptUpload`): si `currentUser?.provider === 'cloud'`, subir la imagen comprimida a R2 mediante `uploadFileToR2(blob, 'receipt')` y guardar la URL `/api/files/receipts/...`; en modo demo mantener el base64 local.
  - En `FlujoMensualView.jsx`: mostrar imágenes cuya URL empiece con `data:`, `blob:` o `/api/files/`, y actualizar el texto `"Archivo oficial registrado en Supabase"` -> `"Archivo oficial respaldado en la nube"`.

- [ ] **Step 4: Actualizar `src/sections/SubscriptionView.jsx` y `src/sections/AdminConsoleView.jsx`**
  - En `SubscriptionView.jsx`: llamar `/api/mp-create-subscription` y `/api/mp-cancel-subscription` con `credentials: 'include'` (sin `supabase.auth.getSession()`). Agregar sección opcional para definir/cambiar contraseña (`POST /api/auth/set-password`) si el usuario entró con Google.
  - En `AdminConsoleView.jsx`: usar `GET /api/admin/profiles` y `PATCH /api/admin/profiles`.

- [ ] **Step 5: Actualizar `index.html`, `public/sw.js`, `.env.example`, `package.json` y borrar `src/lib/supabaseClient.js`**
  - `index.html`: cambiar CSP `connect-src 'self' https://*.supabase.co wss://*.supabase.co;` a `connect-src 'self';`.
  - `public/sw.js`: ignorar peticiones cuya ruta empiece con `/api/` para que el Service Worker nunca cachee respuestas API ni sesiones.
  - `.env.example`: documentar `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`.
  - `package.json`: eliminar `@supabase/supabase-js`.
  - Eliminar `src/lib/supabaseClient.js`.

- [ ] **Step 6: Verificar cero referencias restantes a Supabase en `src/` y `functions/api/`**

Run: script Python de verificación de sintaxis, balance de llaves/backticks/imports y cero referencias a `supabase` en `src/` y `functions/api/mp-*.js`.

---

### Task 9: Script de Migración Única (`Supabase → D1 + R2`) y Ejecución

**Files:**
- Create: `scripts/migrate-supabase-to-d1.mjs`

- [ ] **Step 1: Escribir `scripts/migrate-supabase-to-d1.mjs`**

El script lee `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` únicamente desde variables de entorno al ejecutarse (cero credenciales en disco), descarga `auth.admin.listUsers` + las 7 tablas desde Supabase, sube cualquier imagen `data:image/...;base64,...` de `receipt_url` / `avatar_url` a `ganancy-files` vía `wrangler r2 object put`, escribe SQL idempotente (`INSERT OR REPLACE`) en `/tmp/ganancy_d1_import.sql`, lo aplica con `wrangler d1 execute ganancy-db --remote --file=/tmp/ganancy_d1_import.sql`, compara conteos fila por fila y borra el archivo temporal `/tmp/ganancy_d1_import.sql`.

- [ ] **Step 2: Ejecutar la migración (cuando Dek tenga Supabase reanudado y nos provea o ejecute con las variables locales)**

Run:
```bash
SUPABASE_URL="https://afkdpkttgpdcyudcfbfp.supabase.co" SUPABASE_SERVICE_ROLE_KEY="..." node scripts/migrate-supabase-to-d1.mjs
```
Expected: Conteos idénticos en las 7 tablas entre Supabase y D1 remoto.

---

### Task 10: Verificación Completa y Preparación para Despliegue

- [ ] **Step 1: Correr toda la suite de tests backend**

Run: `node --test tests/*.test.mjs`
Expected: 100% PASS.

- [ ] **Step 2: Verificar sintaxis de todas las Cloudflare Functions y archivos JS/JSX**

Run: `node --check functions/api/_lib/*.js functions/api/auth/*.js functions/api/auth/google/*.js functions/api/data/*.js functions/api/files/*.js functions/api/admin/*.js functions/api/*.js`
Expected: Exit code 0.

- [ ] **Step 3: Verificar textos legales y precios sin modificar**

Run: `git diff -- src/sections/LegalPageView.jsx`
Expected: Sin cambios en textos legales ni en precios CLP.

- [ ] **Step 4: Entregar checklist de configuración en Cloudflare Pages + Google Cloud Console y esperar confirmación explícita de Dek antes de hacer commit y push.**
