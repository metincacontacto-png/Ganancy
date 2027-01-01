// GET /api/files/[[path]] — Sirve archivos privados de R2 verificando propiedad del usuario.
import { requireAuth } from "../_lib/auth.js";
import { jsonResponse } from "../_lib/http.js";

const ALLOWED_FOLDERS = new Set(["receipts", "avatars"]);

export async function onRequestGet(context) {
  const { request, env, params } = context;

  try {
    const auth = await requireAuth(request, env);
    if (auth.response) return auth.response;

    if (!env?.BUCKET) {
      return jsonResponse({ error: "Almacenamiento R2 no configurado." }, 503);
    }

    const segments = Array.isArray(params?.path)
      ? params.path
      : typeof params?.path === "string"
        ? params.path.split("/")
        : [];

    if (
      segments.length !== 3 ||
      segments.some((s) => !s || s === "." || s === ".." || s.includes("\\"))
    ) {
      return jsonResponse({ error: "Ruta de archivo inválida." }, 400);
    }

    const [folder, ownerId, filename] = segments;
    if (!ALLOWED_FOLDERS.has(folder)) {
      return jsonResponse({ error: "Carpeta no permitida." }, 400);
    }

    if (ownerId !== auth.user.id && !auth.user.isAdmin) {
      return jsonResponse({ error: "No tienes permiso para ver este archivo." }, 403);
    }

    const key = `${folder}/${ownerId}/${filename}`;
    const obj = await env.BUCKET.get(key);
    if (!obj) {
      return jsonResponse({ error: "Archivo no encontrado." }, 404);
    }

    const headers = new Headers({
      "cache-control": "private, max-age=86400",
      "x-content-type-options": "nosniff",
    });
    if (typeof obj.writeHttpMetadata === "function") {
      obj.writeHttpMetadata(headers);
    }
    if (!headers.get("content-type") && obj.httpMetadata?.contentType) {
      headers.set("content-type", obj.httpMetadata.contentType);
    }

    return new Response(obj.body, { status: 200, headers });
  } catch (err) {
    console.error("GET /api/files error:", err);
    return jsonResponse({ error: "Error al leer el archivo." }, 500);
  }
}
