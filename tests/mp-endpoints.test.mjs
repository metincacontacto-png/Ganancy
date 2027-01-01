import test from "node:test";
import assert from "node:assert/strict";
import { createMockEnv, extractCookiePair } from "./helpers/mockEnv.mjs";
import { onRequestPost as registerPost } from "../functions/api/auth/register.js";
import { onRequestPost as mpCreatePost } from "../functions/api/mp-create-subscription.js";
import {
  onRequestPost as mpWebhookPost,
  verifyMercadoPagoSignature,
} from "../functions/api/mp-webhook.js";
import { onRequestPost as mpCancelPost } from "../functions/api/mp-cancel-subscription.js";

async function signWebhook(dataId, requestId, ts, secret) {
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(manifest));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `ts=${ts},v1=${hex}`;
}

test("Mercado Pago webhook verifies HMAC, updates D1 users, and ignores old-plan cancel webhooks", async () => {
  const env = createMockEnv({
    MP_ACCESS_TOKEN: "APP_USR_TEST",
    MP_WEBHOOK_SECRET: "secret-mp-2027",
  });

  const originalFetch = globalThis.fetch;
  try {
    const regRes = await registerPost({
      request: new Request("https://ganancy.cl/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: "comprador@pyme.cl", password: "PasswordSegura123" }),
      }),
      env,
    });
    const { user } = await regRes.json();
    const cookie = extractCookiePair(regRes);

    // 1. Invalid HMAC rejected with 401
    const badWebhook = await mpWebhookPost({
      request: new Request("https://ganancy.cl/api/mp-webhook?data.id=pre_1&type=subscription_preapproval", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-signature": "ts=1700000,v1=deadbeef",
          "x-request-id": "req-1",
        },
        body: JSON.stringify({ type: "subscription_preapproval", data: { id: "pre_1" } }),
      }),
      env,
    });
    assert.equal(badWebhook.status, 401);

    // 2. Valid HMAC activates plan_completo in D1
    const futureDate = new Date(Date.now() + 86400 * 20 * 1000).toISOString();
    globalThis.fetch = async (url, init) => {
      if (String(url).endsWith("/preapproval/pre_1")) {
        return new Response(
          JSON.stringify({
            id: "pre_1",
            status: "authorized",
            external_reference: `ganancy|${user.id}|plan_completo|yearly`,
            next_payment_date: futureDate,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (String(url).endsWith("/preapproval/pre_old")) {
        return new Response(
          JSON.stringify({
            id: "pre_old",
            status: "cancelled",
            external_reference: `ganancy|${user.id}|plan_personal|monthly`,
            next_payment_date: new Date(Date.now() - 10000).toISOString(),
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (init?.method === "PUT") {
        return new Response(JSON.stringify({ id: "pre_1", status: "cancelled" }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "unexpected" }), { status: 500 });
    };

    const sig1 = await signWebhook("pre_1", "req-1", "1700000000", env.MP_WEBHOOK_SECRET);
    assert.equal(
      await verifyMercadoPagoSignature({
        xSignature: sig1,
        xRequestId: "req-1",
        dataId: "pre_1",
        secret: env.MP_WEBHOOK_SECRET,
      }),
      true,
    );

    const okWebhook = await mpWebhookPost({
      request: new Request("https://ganancy.cl/api/mp-webhook?data.id=pre_1&type=subscription_preapproval", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-signature": sig1,
          "x-request-id": "req-1",
        },
        body: JSON.stringify({ type: "subscription_preapproval", data: { id: "pre_1" } }),
      }),
      env,
    });
    assert.equal(okWebhook.status, 200);

    let row = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first();
    assert.equal(row.subscription_status, "plan_completo");
    assert.equal(row.mp_preapproval_id, "pre_1");
    assert.equal(row.mp_billing_cycle, "yearly");

    // 3. Cancellation webhook from an OLD preapproval does NOT clobber active pre_1
    const sigOld = await signWebhook("pre_old", "req-2", "1700000010", env.MP_WEBHOOK_SECRET);
    await mpWebhookPost({
      request: new Request("https://ganancy.cl/api/mp-webhook?data.id=pre_old&type=subscription_preapproval", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-signature": sigOld,
          "x-request-id": "req-2",
        },
        body: JSON.stringify({ type: "subscription_preapproval", data: { id: "pre_old" } }),
      }),
      env,
    });
    row = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first();
    assert.equal(row.subscription_status, "plan_completo");
    assert.equal(row.mp_preapproval_id, "pre_1");

    // 4. User cancels active subscription via cookie-authenticated endpoint
    const cancelRes = await mpCancelPost({
      request: new Request("https://ganancy.cl/api/mp-cancel-subscription", {
        method: "POST",
        headers: { cookie },
      }),
      env,
    });
    assert.equal(cancelRes.status, 200);
    row = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(user.id).first();
    assert.equal(row.mp_status, "cancelled");

    // 5. Unauthenticated create-subscription returns 401
    const noAuth = await mpCreatePost({
      request: new Request("https://ganancy.cl/api/mp-create-subscription", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ planId: "plan_personal", billingCycle: "monthly" }),
      }),
      env,
    });
    assert.equal(noAuth.status, 401);
  } finally {
    globalThis.fetch = originalFetch;
    env.DB.close();
  }
});
