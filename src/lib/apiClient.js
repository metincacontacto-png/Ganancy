// Cliente HTTP centralizado para Cloudflare Pages Functions (mismo origen + cookies HttpOnly + timeout).

export class ApiError extends Error {
  constructor(message, status = 500, code = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch(path, options = {}) {
  const { timeoutMs = 12000, headers = {}, body, ...rest } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const finalHeaders = new Headers(headers);
  let finalBody = body;
  if (body !== undefined && body !== null && !(body instanceof FormData) && typeof body !== "string") {
    finalHeaders.set("content-type", "application/json");
    finalBody = JSON.stringify(body);
  }

  try {
    const res = await fetch(path, {
      credentials: "include",
      headers: finalHeaders,
      body: finalBody,
      signal: controller.signal,
      ...rest,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new ApiError(
        data?.error || `Error del servidor (${res.status}).`,
        res.status,
        data?.code || null,
      );
    }
    return data;
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new ApiError("La conexión tardó demasiado. Verifica tu internet e intenta nuevamente.", 408, "TIMEOUT");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function apiUpload(path, formData, timeoutMs = 20000) {
  return apiFetch(path, {
    method: "POST",
    body: formData,
    timeoutMs,
  });
}

export function dataUrlToBlob(dataUrl) {
  const [header, b64] = String(dataUrl).split(",");
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}
