/**
 * Shared JWT token extraction & cross-origin cookie options for VisOra Auth.
 * Supports BOTH `Authorization: Bearer <token>` headers AND HttpOnly cookies.
 *
 * CRITICAL MULTI-USER / MULTI-TAB ISOLATION:
 * We prefer the per-tab `Authorization: Bearer <jwt>` header FIRST before falling back
 * to the browser-shared `token` cookie. That way, an Admin tab, a Faculty tab, and a
 * Student tab can all stay logged in simultaneously in the same browser without a new
 * login overwriting the shared cookie and causing 403 Forbidden errors in other tabs.
 */

export const isProdEnv = () => process.env.NODE_ENV === "production";

export const getCookieOptions = () => {
  const prod = isProdEnv();
  return {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? "none" : "lax",
    ...(prod ? { partitioned: true } : {}),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
};

export const getClearCookieOptions = () => {
  const prod = isProdEnv();
  return {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? "none" : "lax",
    ...(prod ? { partitioned: true } : {}),
  };
};

export const extractAuthToken = (req) => {
  // 1. Prefer explicit per-tab Authorization: Bearer <jwt> header
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (
      bearerToken &&
      bearerToken !== "null" &&
      bearerToken !== "undefined" &&
      bearerToken !== "cookie-auth"
    ) {
      return bearerToken;
    }
  }

  // 2. Fallback to HttpOnly cookie when no explicit Bearer token is provided
  if (req.cookies?.token) {
    return req.cookies.token;
  }

  return null;
};
