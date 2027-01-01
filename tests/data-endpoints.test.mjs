import test from "node:test";
import assert from "node:assert/strict";
import { createMockEnv, extractCookiePair } from "./helpers/mockEnv.mjs";
import { onRequestPost as registerPost } from "../functions/api/auth/register.js";
import { onRequestGet as dataGet } from "../functions/api/data.js";
import { onRequestPost as clearPost } from "../functions/api/data/clear.js";
import { onRequestPost as seedDemoPost } from "../functions/api/data/seed-demo.js";
import {
  onRequestPost as activosPost,
  onRequestPatch as activosPatch,
  onRequestDelete as activosDelete,
} from "../functions/api/activos.js";
import {
  onRequestPost as deudasPost,
  onRequestPatch as deudasPatch,
} from "../functions/api/deudas.js";
import {
  onRequestPost as detallesPost,
  onRequestPatch as detallesPatch,
} from "../functions/api/detalles.js";
import { onRequestPatch as profilePatch } from "../functions/api/profile.js";
import {
  onRequestGet as landingGet,
  onRequestPut as landingPut,
} from "../functions/api/landing-config.js";
import {
  onRequestGet as adminProfilesGet,
  onRequestPatch as adminProfilesPatch,
} from "../functions/api/admin/profiles.js";

async function registerUser(env, email, password = "PasswordSegura123", displayName = "User") {
  const res = await registerPost({
    request: new Request("https://ganancy.cl/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password, displayName }),
    }),
    env,
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  return { user: data.user, cookie: extractCookiePair(res) };
}

test("financial CRUD enforces strict per-user isolation and batch data loading", async () => {
  const env = createMockEnv();
  try {
    const userA = await registerUser(env, "a@pyme.cl", "PasswordSegura123", "Pyme A");
    const userB = await registerUser(env, "b@pyme.cl", "PasswordSegura123", "Pyme B");

    // User A creates asset, debt, and batch details
    const assetRes = await activosPost({
      request: new Request("https://ganancy.cl/api/activos", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: userA.cookie },
        body: JSON.stringify({
          category_id: "equipos",
          category_name: "Equipos tecnológicos",
          name: "MacBook Pro",
          value: 1500000,
        }),
      }),
      env,
    });
    assert.equal(assetRes.status, 201);
    const { item: asset } = await assetRes.json();

    const debtRes = await deudasPost({
      request: new Request("https://ganancy.cl/api/deudas", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: userA.cookie },
        body: JSON.stringify({
          name: "Crédito Banco",
          total: 1200000,
          cuotaActual: 2,
          cuotasTotales: 12,
          montoMensual: 100000,
          cuotas: [true, true, false],
        }),
      }),
      env,
    });
    assert.equal(debtRes.status, 201);
    const { id: debtId } = await debtRes.json();

    const detailsRes = await detallesPost({
      request: new Request("https://ganancy.cl/api/detalles", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: userA.cookie },
        body: JSON.stringify({
          items: [
            { month: "Ene 2027", type: "ingreso", name: "Factura 1", value: 900000, paid: true },
            { month: "Ene 2027", type: "egreso", name: "Arriendo", value: 400000, paid: false },
          ],
        }),
      }),
      env,
    });
    assert.equal(detailsRes.status, 201);
    const { items: createdDetails } = await detailsRes.json();
    assert.equal(createdDetails.length, 2);

    // User B tries to edit/delete User A's asset -> 0 rows affected
    const hijackPatch = await activosPatch({
      request: new Request("https://ganancy.cl/api/activos", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: userB.cookie },
        body: JSON.stringify({ id: asset.id, value: 1 }),
      }),
      env,
    });
    assert.equal((await hijackPatch.json()).changes, 0);

    const hijackDel = await activosDelete({
      request: new Request(`https://ganancy.cl/api/activos?id=${asset.id}`, {
        method: "DELETE",
        headers: { cookie: userB.cookie },
      }),
      env,
    });
    assert.equal((await hijackDel.json()).changes, 0);

    // User B's GET /api/data is empty
    const dataBRes = await dataGet({
      request: new Request("https://ganancy.cl/api/data", { headers: { cookie: userB.cookie } }),
      env,
    });
    const dataB = await dataBRes.json();
    assert.equal(dataB.assetsState.total, 0);
    assert.equal(dataB.debtsState.length, 0);

    // User A's GET /api/data returns all records accurately
    const dataARes = await dataGet({
      request: new Request("https://ganancy.cl/api/data", { headers: { cookie: userA.cookie } }),
      env,
    });
    const dataA = await dataARes.json();
    assert.equal(dataA.assetsState.total, 1500000);
    assert.equal(dataA.debtsState.length, 1);
    assert.deepEqual(dataA.debtsState[0].cuotas, [true, true, false]);
    assert.equal(dataA.monthlyDetailsState["Ene 2027"].ingresos.length, 1);
    assert.equal(dataA.monthlyDetailsState["Ene 2027"].egresos.length, 1);

    // User A updates debt and detail
    await deudasPatch({
      request: new Request("https://ganancy.cl/api/deudas", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: userA.cookie },
        body: JSON.stringify({ id: debtId, completed: true }),
      }),
      env,
    });
    await detallesPatch({
      request: new Request("https://ganancy.cl/api/detalles", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: userA.cookie },
        body: JSON.stringify({ id: createdDetails[1].id, paid: true }),
      }),
      env,
    });

    // Clear User A data and verify seed-demo works
    const clearRes = await clearPost({
      request: new Request("https://ganancy.cl/api/data/clear", {
        method: "POST",
        headers: { cookie: userA.cookie },
      }),
      env,
    });
    assert.equal(clearRes.status, 200);

    const seededRes = await seedDemoPost({
      request: new Request("https://ganancy.cl/api/data/seed-demo", {
        method: "POST",
        headers: { cookie: userA.cookie },
      }),
      env,
    });
    assert.equal(seededRes.status, 200);
    const seeded = await seededRes.json();
    assert.ok(seeded.assetsState.total > 0);
    assert.ok(seeded.debtsState.length > 0);
  } finally {
    env.DB.close();
  }
});

test("profile allowlist prevents self-upgrade and admin routes enforce isAdmin", async () => {
  const env = createMockEnv();
  try {
    const regular = await registerUser(env, "cliente@pyme.cl", "PasswordSegura123", "Cliente");
    const admin = await registerUser(env, "contacto@ganancy.cl", "AdminPass1234", "Dek");

    // Regular user attempts to self-upgrade subscription_status via PATCH /api/profile
    const patchRes = await profilePatch({
      request: new Request("https://ganancy.cl/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: regular.cookie },
        body: JSON.stringify({
          display_name: "Cliente Renombrado",
          subscription_status: "plan_completo",
          is_admin: 1,
        }),
      }),
      env,
    });
    assert.equal(patchRes.status, 200);
    const updated = await patchRes.json();
    assert.equal(updated.user.displayName, "Cliente Renombrado");
    assert.equal(updated.user.subscription_status, "trial");
    assert.equal(updated.user.isAdmin, false);

    // Non-admin blocked from landing PUT and admin profiles
    const deniedLanding = await landingPut({
      request: new Request("https://ganancy.cl/api/landing-config", {
        method: "PUT",
        headers: { "content-type": "application/json", cookie: regular.cookie },
        body: JSON.stringify({ data: { heroTitle: "Hacked" } }),
      }),
      env,
    });
    assert.equal(deniedLanding.status, 403);

    const deniedAdmin = await adminProfilesGet({
      request: new Request("https://ganancy.cl/api/admin/profiles", {
        headers: { cookie: regular.cookie },
      }),
      env,
    });
    assert.equal(deniedAdmin.status, 403);

    // Admin updates landing config and user plan
    const okLanding = await landingPut({
      request: new Request("https://ganancy.cl/api/landing-config", {
        method: "PUT",
        headers: { "content-type": "application/json", cookie: admin.cookie },
        body: JSON.stringify({ data: { heroTitle: "Ganancy Cloudflare" } }),
      }),
      env,
    });
    assert.equal(okLanding.status, 200);

    const pubLanding = await landingGet({
      request: new Request("https://ganancy.cl/api/landing-config"),
      env,
    });
    assert.equal((await pubLanding.json()).data.heroTitle, "Ganancy Cloudflare");

    const okAdminPatch = await adminProfilesPatch({
      request: new Request("https://ganancy.cl/api/admin/profiles", {
        method: "PATCH",
        headers: { "content-type": "application/json", cookie: admin.cookie },
        body: JSON.stringify({ userId: regular.user.id, subscription_status: "plan_personal" }),
      }),
      env,
    });
    assert.equal(okAdminPatch.status, 200);

    const listRes = await adminProfilesGet({
      request: new Request("https://ganancy.cl/api/admin/profiles", {
        headers: { cookie: admin.cookie },
      }),
      env,
    });
    const listData = await listRes.json();
    const target = listData.profiles.find((p) => p.id === regular.user.id);
    assert.equal(target.subscription_status, "plan_personal");
    assert.equal("password_hash" in target, false);
  } finally {
    env.DB.close();
  }
});
