/**
 * Shared JWT token extraction & cross-origin cookie options for VisOra Auth.
 * Supports BOTH HttpOnly cookies AND `Authorization: Bearer <token>` headers so
 * authentication works reliably on localhost AND cross-origin Vercel -> Render
 * deployments even when browsers block third-party cookies.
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
  // 1. Prefer HttpOnly cookie when present
  if (req.cookies?.token) {
    return req.cookies.token;
  }

  // 2. Fallback to Authorization: Bearer <jwt> header (critical for cross-domain SPA)
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken && bearerToken !== "null" && bearerToken !== "undefined") {
      return bearerToken;
    }
  }

  return null;
};
