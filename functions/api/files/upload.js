// POST /api/files/upload — Sube boletas o avatares de forma privada a Cloudflare R2.
import { requireAuth } from "../_lib/auth.js";
import { jsonResponse } from "../_lib/http.js";

const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const MAX_SIZE_BY_KIND = {
  receipt: 5 * 1024 * 1024, // 5 MB
  avatar: 2 * 1024 * 1024, // 2 MB
};

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    if (!env?.BUCKET) {
      return jsonResponse({ error: "Almacenamiento R2 no configurado en el servidor." }, 503);
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const rawKind = String(formData.get("kind") || "receipt").trim().toLowerCase();
    const kind = rawKind === "avatar" ? "avatar" : "receipt";

    if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
      return jsonResponse({ error: "Falta el archivo en el campo 'file'." }, 400);
    }

    const contentType = String(file.type || "").toLowerCase();
    const ext = MIME_TO_EXT[contentType];
    if (!ext || (kind === "avatar" && ext === "pdf")) {
      return jsonResponse({ error: "Formato de archivo no permitido (usa JPG, PNG, WebP o PDF)." }, 400);
    }

    const maxBytes = MAX_SIZE_BY_KIND[kind];
    if (file.size > maxBytes) {
      return jsonResponse(
        { error: `El archivo excede el tamaño máximo permitido (${Math.round(maxBytes / 1024 / 1024)} MB).` },
        413,
      );
    }

    const folder = kind === "avatar" ? "avatars" : "receipts";
    const key = `${folder}/${auth.user.id}/${crypto.randomUUID()}.${ext}`;
    const bytes = await file.arrayBuffer();

    await env.BUCKET.put(key, bytes, {
      httpMetadata: { contentType },
      customMetadata: {
        userId: auth.user.id,
        kind,
        uploadedAt: new Date().toISOString(),
      },
    });

    return jsonResponse({ url: `/api/files/${key}`, key }, 201);
  } catch (err) {
    console.error("POST /api/files/upload error:", err);
    return jsonResponse({ error: "Error al subir el archivo a R2." }, 500);
  }
}
