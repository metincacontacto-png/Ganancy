import test from "node:test";
import assert from "node:assert/strict";
import { createMockEnv, extractCookiePair } from "./helpers/mockEnv.mjs";
import {
  hashPassword,
  verifyPassword,
  createSession,
  getSessionUser,
  requireAuth,
  requireAdmin,
} from "../functions/api/_lib/auth.js";
import { onRequestPost as registerPost } from "../functions/api/auth/register.js";
import { onRequestPost as loginPost } from "../functions/api/auth/login.js";
import { onRequestPost as logoutPost } from "../functions/api/auth/logout.js";
import { onRequestGet as meGet } from "../functions/api/auth/me.js";
import { onRequestPost as setPasswordPost } from "../functions/api/auth/set-password.js";
import { onRequestGet as googleGet } from "../functions/api/auth/google.js";
import { onRequestGet as googleCallbackGet } from "../functions/api/auth/google/callback.js";

test("PBKDF2 password hashing uses unique salts and verifies accurately", async () => {
  const h1 = await hashPassword("MiClaveSegura2027");
  const h2 = await hashPassword("MiClaveSegura2027");
  assert.notEqual(h1, h2);
  assert.equal(await verifyPassword("MiClaveSegura2027", h1), true);
  assert.equal(await verifyPassword("ClaveIncorrecta", h1), false);
  assert.equal(await verifyPassword("MiClaveSegura2027", null), false);
});

test("register, me, logout, login, and set-password full flow", async () => {
  const env = createMockEnv();
  try {
    // 1. Reject short password
    const badRes = await registerPost({
      request: new Request("https://ganancy.cl/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "pyme@example.cl", password: "123", displayName: "Pyme" }),
      }),
      env,
    });
    assert.equal(badRes.status, 400);

    // 2. Register valid user
    const regRes = await registerPost({
      request: new Request("https://ganancy.cl/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "pyme@example.cl",
          password: "PasswordSegura123",
          displayName: "Mi Pyme SpA",
        }),
      }),
      env,
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.equal(regData.user.email, "pyme@example.cl");
    assert.equal(regData.user.subscription_status, "trial");
    assert.equal(regData.user.provider, "cloud");
    assert.equal("password_hash" in regData.user, false);

    const sessionCookie = extractCookiePair(regRes);
    assert.ok(sessionCookie.startsWith("ganancy_session="));

    // 3. Duplicate registration rejected with 409
    const dupRes = await registerPost({
      request: new Request("https://ganancy.cl/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "PYME@example.cl",
          password: "PasswordSegura123",
        }),
      }),
      env,
    });
    assert.equal(dupRes.status, 409);

    // 4. GET /api/auth/me with cookie returns user
    const meRes = await meGet({
      request: new Request("https://ganancy.cl/api/auth/me", {
        headers: { cookie: sessionCookie },
      }),
      env,
    });
    const meData = await meRes.json();
    assert.equal(meData.user.email, "pyme@example.cl");

    // 5. requireAdmin blocks non-admin
    const adminCheck = await requireAdmin(
      new Request("https://ganancy.cl/api/admin/profiles", { headers: { cookie: sessionCookie } }),
      env,
    );
    assert.equal(adminCheck.response.status, 403);

    // 6. Logout revokes session
    const outRes = await logoutPost({
      request: new Request("https://ganancy.cl/api/auth/logout", {
        method: "POST",
        headers: { cookie: sessionCookie },
      }),
      env,
    });
    assert.equal(outRes.status, 200);

    const meAfterLogout = await meGet({
      request: new Request("https://ganancy.cl/api/auth/me", {
        headers: { cookie: sessionCookie },
      }),
      env,
    });
    assert.equal((await meAfterLogout.json()).user, null);

    // 7. Login with wrong password -> 401
    const wrongLogin = await loginPost({
      request: new Request("https://ganancy.cl/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "pyme@example.cl", password: "wrong-password" }),
      }),
      env,
    });
    assert.equal(wrongLogin.status, 401);

    // 8. Login with right password -> 200
    const okLogin = await loginPost({
      request: new Request("https://ganancy.cl/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "pyme@example.cl", password: "PasswordSegura123" }),
      }),
      env,
    });
    assert.equal(okLogin.status, 200);
    const loginCookie = extractCookiePair(okLogin);

    // 9. set-password requires currentPassword if already set
    const badChange = await setPasswordPost({
      request: new Request("https://ganancy.cl/api/auth/set-password", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: loginCookie },
        body: JSON.stringify({ currentPassword: "wrong", newPassword: "NuevaPassword456" }),
      }),
      env,
    });
    assert.equal(badChange.status, 400);

    const okChange = await setPasswordPost({
      request: new Request("https://ganancy.cl/api/auth/set-password", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: loginCookie },
        body: JSON.stringify({
          currentPassword: "PasswordSegura123",
          newPassword: "NuevaPassword456",
        }),
      }),
      env,
    });
    assert.equal(okChange.status, 200);
  } finally {
    env.DB.close();
  }
});

test("migrated user without password gets USE_GOOGLE_LOGIN message and admin email gets admin role", async () => {
  const env = createMockEnv();
  try {
    await env.DB.prepare(
      `INSERT INTO users (id, email, display_name, avatar_initials, subscription_status, is_admin)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind("u-migrated", "contacto@ganancy.cl", "Admin", "GY", "plan_completo", 1)
      .run();

    const res = await loginPost({
      request: new Request("https://ganancy.cl/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "contacto@ganancy.cl", password: "anypassword" }),
      }),
      env,
    });
    assert.equal(res.status, 400);
    const data = await res.json();
    assert.equal(data.code, "USE_GOOGLE_LOGIN");

    // Admin session passes requireAdmin
    const setCookie = await createSession(env, "u-migrated", new Request("https://ganancy.cl/"));
    const cookiePair = setCookie.split(";")[0];
    const req = new Request("https://ganancy.cl/api/admin/profiles", {
      headers: { cookie: cookiePair },
    });
    const auth = await requireAdmin(req, env);
    assert.equal(auth.response, null);
    assert.equal(auth.user.isAdmin, true);
    assert.equal(auth.user.subscription_status, "plan_completo");

    // User without password can set one once authenticated (e.g., via Google)
    const setPwRes = await setPasswordPost({
      request: new Request("https://ganancy.cl/api/auth/set-password", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cookiePair },
        body: JSON.stringify({ newPassword: "AdminPassword2027" }),
      }),
      env,
    });
    assert.equal(setPwRes.status, 200);
  } finally {
    env.DB.close();
  }
});

test("Google OAuth start sets CSRF state cookie and callback rejects mismatched state", async () => {
  const env = createMockEnv();
  try {
    const startRes = await googleGet({
      request: new Request("https://ganancy.cl/api/auth/google"),
      env,
    });
    assert.equal(startRes.status, 302);
    const location = startRes.headers.get("location");
    assert.ok(location.startsWith("https://accounts.google.com/o/oauth2/v2/auth"));
    const stateCookie = extractCookiePair(startRes, "ganancy_oauth_state");
    assert.ok(stateCookie.startsWith("ganancy_oauth_state="));

    const badCallback = await googleCallbackGet({
      request: new Request("https://ganancy.cl/api/auth/google/callback?code=abc&state=tampered", {
        headers: { cookie: stateCookie },
      }),
      env,
    });
    assert.equal(badCallback.status, 400);

    const noAuth = await requireAuth(new Request("https://ganancy.cl/api/data"), env);
    assert.equal(noAuth.response.status, 401);
    assert.equal(await getSessionUser(new Request("https://ganancy.cl/"), env), null);
  } finally {
    env.DB.close();
  }
});
