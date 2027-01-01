import test from "node:test";
import assert from "node:assert/strict";
import { createMockEnv, extractCookiePair } from "./helpers/mockEnv.mjs";
import { onRequestPost as registerPost } from "../functions/api/auth/register.js";
import { onRequestPost as uploadPost } from "../functions/api/files/upload.js";
import { onRequestGet as fileGet } from "../functions/api/files/[[path]].js";

async function registerUser(env, email) {
  const res = await registerPost({
    request: new Request("https://ganancy.cl/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, password: "PasswordSegura123", displayName: "User" }),
    }),
    env,
  });
  const data = await res.json();
  return { user: data.user, cookie: extractCookiePair(res) };
}

test("R2 upload validates MIME/size and private proxy enforces owner or admin access", async () => {
  const env = createMockEnv();
  try {
    const owner = await registerUser(env, "owner@pyme.cl");
    const other = await registerUser(env, "other@pyme.cl");
    const admin = await registerUser(env, "contacto@ganancy.cl");

    // 1. Reject invalid MIME
    const badForm = new FormData();
    badForm.append("file", new File(["<script>alert(1)</script>"], "x.html", { type: "text/html" }));
    badForm.append("kind", "receipt");
    const badMimeRes = await uploadPost({
      request: new Request("https://ganancy.cl/api/files/upload", {
        method: "POST",
        headers: { cookie: owner.cookie },
        body: badForm,
      }),
      env,
    });
    assert.equal(badMimeRes.status, 400);

    // 2. Upload valid JPEG receipt
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const okForm = new FormData();
    okForm.append("file", new File([jpgBytes], "boleta.jpg", { type: "image/jpeg" }));
    okForm.append("kind", "receipt");

    const upRes = await uploadPost({
      request: new Request("https://ganancy.cl/api/files/upload", {
        method: "POST",
        headers: { cookie: owner.cookie },
        body: okForm,
      }),
      env,
    });
    assert.equal(upRes.status, 201);
    const { url, key } = await upRes.json();
    assert.ok(url.startsWith(`/api/files/receipts/${owner.user.id}/`));
    const segments = key.split("/");

    // 3. Owner can fetch
    const ownerGet = await fileGet({
      request: new Request(`https://ganancy.cl${url}`, { headers: { cookie: owner.cookie } }),
      env,
      params: { path: segments },
    });
    assert.equal(ownerGet.status, 200);
    assert.equal(ownerGet.headers.get("content-type"), "image/jpeg");
    const fetchedBytes = new Uint8Array(await ownerGet.arrayBuffer());
    assert.deepEqual(fetchedBytes, jpgBytes);

    // 4. Other user is blocked with 403
    const otherGet = await fileGet({
      request: new Request(`https://ganancy.cl${url}`, { headers: { cookie: other.cookie } }),
      env,
      params: { path: segments },
    });
    assert.equal(otherGet.status, 403);

    // 5. Admin can fetch
    const adminGet = await fileGet({
      request: new Request(`https://ganancy.cl${url}`, { headers: { cookie: admin.cookie } }),
      env,
      params: { path: segments },
    });
    assert.equal(adminGet.status, 200);

    // 6. Path traversal blocked with 400
    const traversalGet = await fileGet({
      request: new Request("https://ganancy.cl/api/files/receipts/../x", {
        headers: { cookie: owner.cookie },
      }),
      env,
      params: { path: ["receipts", "..", "secret.jpg"] },
    });
    assert.equal(traversalGet.status, 400);
  } finally {
    env.DB.close();
  }
});
