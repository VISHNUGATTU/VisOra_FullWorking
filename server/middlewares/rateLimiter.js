/**
 * VisOra Multi-User Safe Authentication Rate Limiter.
 *
 * Designed for real university campuses where 100+ students and faculty often share
 * a single campus Wi-Fi NAT IP address at the start of class:
 *   1. Failed-attempt brute-force guard is keyed by `(ip + email)` (max 10 failed
 *      attempts per 15 min) and resets automatically on a successful login.
 *   2. A separate generous per-IP ceiling (250 requests / 15 min) protects against
 *      credential-stuffing floods without locking out legitimate concurrent users on
 *      shared campus networks.
 */

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_PER_ACCOUNT = 10;
const MAX_REQUESTS_PER_IP = 250;

const failedAccountStore = new Map();
const ipBurstStore = new Map();

// Periodic cleanup to prevent memory growth in long-running instances
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of failedAccountStore.entries()) {
    if (now > entry.resetAt) failedAccountStore.delete(key);
  }
  for (const [key, entry] of ipBurstStore.entries()) {
    if (now > entry.resetAt) ipBurstStore.delete(key);
  }
}, 5 * 60 * 1000).unref();

const getClientIp = (req) => {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
};

export const authRateLimiter = (req, res, next) => {
  const now = Date.now();
  const ip = getClientIp(req);
  const rawEmail = typeof req.body?.mail === "string" ? req.body.mail.trim().toLowerCase() : "";
  const accountKey = rawEmail ? `${ip}:${rawEmail}` : `${ip}:__anon__`;

  // 1. Broad per-IP DDoS/flood ceiling (high enough for shared campus Wi-Fi NAT)
  let ipEntry = ipBurstStore.get(ip);
  if (!ipEntry || now > ipEntry.resetAt) {
    ipEntry = { count: 1, resetAt: now + WINDOW_MS };
    ipBurstStore.set(ip, ipEntry);
  } else {
    ipEntry.count += 1;
  }

  if (ipEntry.count > MAX_REQUESTS_PER_IP) {
    const retryAfterSec = Math.max(1, Math.ceil((ipEntry.resetAt - now) / 1000));
    res.set("Retry-After", String(retryAfterSec));
    return res.status(429).json({
      success: false,
      message: `Too many requests from this network. Please retry in ${Math.ceil(retryAfterSec / 60)} minute(s).`,
    });
  }

  // 2. Strict per-(IP + account) brute-force check on FAILED attempts only
  const acctEntry = failedAccountStore.get(accountKey);
  if (acctEntry && now <= acctEntry.resetAt && acctEntry.count >= MAX_FAILED_PER_ACCOUNT) {
    const retryAfterSec = Math.max(1, Math.ceil((acctEntry.resetAt - now) / 1000));
    res.set("Retry-After", String(retryAfterSec));
    return res.status(429).json({
      success: false,
      message: `Too many failed login attempts for this account. Please try again in ${Math.ceil(retryAfterSec / 60)} minute(s).`,
    });
  }

  // Intercept res.json so we know whether login succeeded or failed (even when HTTP 200 + { success: false })
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const failed = res.statusCode >= 400 || (body && body.success === false);
    if (failed) {
      const curr = failedAccountStore.get(accountKey);
      const t = Date.now();
      if (!curr || t > curr.resetAt) {
        failedAccountStore.set(accountKey, { count: 1, resetAt: t + WINDOW_MS });
      } else {
        curr.count += 1;
      }
    } else if (body && body.success === true) {
      // Successful login clears any prior failed-attempt strikes for this account
      failedAccountStore.delete(accountKey);
    }
    return originalJson(body);
  };

  next();
};
