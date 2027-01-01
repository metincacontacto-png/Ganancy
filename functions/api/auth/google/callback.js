// GET /api/auth/google/callback — Intercambia el código de Google y crea sesión en D1.
import {
  computeInitials,
  constantTimeEqual,
  createSession,
  isAdminEmail,
  normalizeEmail,
} from "../../_lib/auth.js";
import { buildCookie, isHttpsRequest, jsonResponse, parseCookies } from "../../_lib/http.js";
import { OAUTH_RETURN_COOKIE, OAUTH_STATE_COOKIE } from "../google.js";

function redirectWithError(origin, reason, clearStateCookie) {
  const target = new URL("/", origin);
  target.searchParams.set("auth_error", reason);
  const headers = new Headers({
    location: target.toString(),
    "cache-control": "no-store",
  });
  if (clearStateCookie) headers.append("set-cookie", clearStateCookie);
  return new Response(null, { status: 302, headers });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const origin = url.origin;
  const clearStateCookie = buildCookie(OAUTH_STATE_COOKIE, "", {
    maxAge: 0,
    path: "/api/auth/google/callback",
    httpOnly: true,
    sameSite: "Lax",
    secure: isHttpsRequest(request),
  });

  try {
    if (!env?.DB || !env?.GOOGLE_CLIENT_ID || !env?.GOOGLE_CLIENT_SECRET) {
      return jsonResponse({ error: "Google OAuth o D1 no están configurados." }, 503);
    }

    const oauthError = url.searchParams.get("error");
    if (oauthError) {
      return redirectWithError(origin, "google_cancelled", clearStateCookie);
    }

    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    const cookies = parseCookies(request.headers.get("cookie"));
    const expectedState = cookies[OAUTH_STATE_COOKIE];

    if (!code || !state || !expectedState || !constantTimeEqual(state, expectedState)) {
      return jsonResponse({ error: "Estado OAuth inválido o expirado." }, 400, {
        "set-cookie": clearStateCookie,
      });
    }

    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      console.error("Google token exchange failed:", tokenRes.status);
      return redirectWithError(origin, "google_token_failed", clearStateCookie);
    }

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return redirectWithError(origin, "google_no_token", clearStateCookie);
    }

    const userInfoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userInfoRes.ok) {
      return redirectWithError(origin, "google_userinfo_failed", clearStateCookie);
    }

    const profile = await userInfoRes.json();
    const email = normalizeEmail(profile.email);
    const googleSub = String(profile.sub || "").trim();

    if (!email || !googleSub || profile.email_verified !== true) {
      return redirectWithError(origin, "google_unverified_email", clearStateCookie);
    }

    const nowIso = new Date().toISOString();
    const displayName = String(profile.name || email.split("@")[0] || "Usuario").trim();
    const picture = profile.picture || null;

    let userRow = await env.DB.prepare(
      "SELECT * FROM users WHERE google_sub = ? OR email = ? LIMIT 1",
    )
      .bind(googleSub, email)
      .first();

    let userId;
    if (userRow) {
      userId = userRow.id;
      const isAdmin = Boolean(userRow.is_admin) || isAdminEmail(email) ? 1 : 0;
      const nextSubStatus = isAdmin ? "plan_completo" : userRow.subscription_status || "trial";
      await env.DB.prepare(
        `UPDATE users
         SET google_sub = COALESCE(google_sub, ?),
             avatar_url = COALESCE(avatar_url, ?),
             is_admin = ?,
             subscription_status = ?,
             updated_at = ?
         WHERE id = ?`,
      )
        .bind(googleSub, picture, isAdmin, nextSubStatus, nowIso, userId)
        .run();
    } else {
      userId = crypto.randomUUID();
      const isAdmin = isAdminEmail(email) ? 1 : 0;
      const subStatus = isAdmin ? "plan_completo" : "trial";
      const initials = isAdmin ? "GY" : computeInitials(displayName, email);
      await env.DB.prepare(
        `INSERT INTO users (
          id, email, google_sub, display_name, avatar_initials, avatar_url,
          subscription_status, is_admin, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          userId,
          email,
          googleSub,
          displayName,
          initials,
          picture,
          subStatus,
          isAdmin,
          nowIso,
          nowIso,
        )
        .run();
    }

    const sessionCookie = await createSession(env, userId, request);
    const savedReturn = cookies[OAUTH_RETURN_COOKIE] || "";
    const safeReturn =
      savedReturn.startsWith("/api/oauth/authorize?") && !savedReturn.startsWith("//")
        ? savedReturn
        : "/";
    const clearReturnCookie = buildCookie(OAUTH_RETURN_COOKIE, "", {
      maxAge: 0,
      path: "/api/auth/google/callback",
      httpOnly: true,
      sameSite: "Lax",
      secure: isHttpsRequest(request),
    });

    const headers = new Headers({
      location: `${origin}${safeReturn}`,
      "cache-control": "no-store",
    });
    headers.append("set-cookie", clearStateCookie);
    headers.append("set-cookie", clearReturnCookie);
    headers.append("set-cookie", sessionCookie);
    return new Response(null, { status: 302, headers });
  } catch (err) {
    console.error("auth/google/callback error:", err);
    return redirectWithError(origin, "google_internal_error", clearStateCookie);
  }
}
