// GET /api/auth/google — Inicia el flujo OAuth 2.0 con Google usando estado CSRF en cookie.
import { randomToken } from "../_lib/auth.js";
import { buildCookie, isHttpsRequest, jsonResponse } from "../_lib/http.js";

export const OAUTH_STATE_COOKIE = "ganancy_oauth_state";

export async function onRequestGet(context) {
  const { request, env } = context;

  if (!env?.GOOGLE_CLIENT_ID || !env?.GOOGLE_CLIENT_SECRET) {
    return jsonResponse(
      { error: "El inicio de sesión con Google aún no está configurado en el servidor." },
      503,
    );
  }

  const origin = new URL(request.url).origin;
  const redirectUri = `${origin}/api/auth/google/callback`;
  const state = randomToken(24);

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const stateCookie = buildCookie(OAUTH_STATE_COOKIE, state, {
    maxAge: 600,
    path: "/api/auth/google/callback",
    httpOnly: true,
    sameSite: "Lax",
    secure: isHttpsRequest(request),
  });

  return new Response(null, {
    status: 302,
    headers: {
      location: authUrl.toString(),
      "set-cookie": stateCookie,
      "cache-control": "no-store",
    },
  });
}
