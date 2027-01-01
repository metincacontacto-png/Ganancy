// GET /api/auth/google — Inicia el flujo OAuth 2.0 con Google usando estado CSRF en cookie.
import { randomToken } from "../_lib/auth.js";
import { buildCookie, isHttpsRequest, jsonResponse } from "../_lib/http.js";

export const OAUTH_STATE_COOKIE = "ganancy_oauth_state";
export const OAUTH_RETURN_COOKIE = "ganancy_oauth_return";

function isSafeOAuthReturnPath(val) {
  return typeof val === "string" && val.startsWith("/api/oauth/authorize?") && !val.startsWith("//");
}

export async function onRequestGet(context) {
  const { request, env } = context;

  if (!env?.GOOGLE_CLIENT_ID || !env?.GOOGLE_CLIENT_SECRET) {
    return jsonResponse(
      { error: "El inicio de sesión con Google aún no está configurado en el servidor." },
      503,
    );
  }

  const reqUrl = new URL(request.url);
  const origin = reqUrl.origin;
  const redirectUri = `${origin}/api/auth/google/callback`;
  const state = randomToken(24);
  const returnTo = reqUrl.searchParams.get("return_to") || "";

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("prompt", "select_account");

  const headers = new Headers({
    location: authUrl.toString(),
    "cache-control": "no-store",
  });
  headers.append(
    "set-cookie",
    buildCookie(OAUTH_STATE_COOKIE, state, {
      maxAge: 600,
      path: "/api/auth/google/callback",
      httpOnly: true,
      sameSite: "Lax",
      secure: isHttpsRequest(request),
    }),
  );
  if (isSafeOAuthReturnPath(returnTo)) {
    headers.append(
      "set-cookie",
      buildCookie(OAUTH_RETURN_COOKIE, returnTo, {
        maxAge: 600,
        path: "/api/auth/google/callback",
        httpOnly: true,
        sameSite: "Lax",
        secure: isHttpsRequest(request),
      }),
    );
  }

  return new Response(null, { status: 302, headers });
}
