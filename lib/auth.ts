import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "tilikfakta_admin_session";
export const CSRF_COOKIE_NAME = "tilikfakta_csrf";
export const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60; // 8 hours max

// Default SHA-256 hash of "admin123" ONLY used in local fallback preview when env vars are unset
const FALLBACK_DEFAULT_USER = "verifikator";
const FALLBACK_DEFAULT_HASH =
  "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9";

function getSessionSecretBytes(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ||
    "tilikfakta-local-preview-secret-key-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  const realIp = request.headers.get("x-real-ip");
  return realIp?.trim() || "127.0.0.1";
}

export function hashIpAddress(ip: string): string {
  const salt = process.env.SESSION_SECRET || "tilikfakta-ip-salt";
  return crypto
    .createHmac("sha256", salt)
    .update(ip)
    .digest("hex")
    .slice(0, 24);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    // Perform dummy comparison of equal lengths to avoid leaking length via early return
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyAdminCredentials(username: string, password: string): boolean {
  const expectedUser = (process.env.ADMIN_USERNAME || FALLBACK_DEFAULT_USER).trim();
  const expectedHash = (process.env.ADMIN_PASSWORD_HASH || FALLBACK_DEFAULT_HASH).trim();

  const userOk = timingSafeStringEqual(username.trim(), expectedUser);

  let passOk = false;
  if (expectedHash.startsWith("scrypt:")) {
    const parts = expectedHash.split(":");
    if (parts.length === 3) {
      const salt = parts[1];
      const storedHex = parts[2];
      const derived = crypto.scryptSync(password, salt, storedHex.length / 2).toString("hex");
      passOk = timingSafeStringEqual(derived, storedHex);
    }
  } else {
    const shaHex = crypto.createHash("sha256").update(password).digest("hex");
    passOk = timingSafeStringEqual(shaHex, expectedHash.toLowerCase());
  }

  return userOk && passOk;
}

export interface AdminSessionPayload {
  sub: string;
  role: "admin";
  csrf: string;
}

export async function createAdminSessionToken(username: string): Promise<{
  token: string;
  csrfToken: string;
}> {
  const csrfToken = crypto.randomBytes(24).toString("hex");
  const token = await new SignJWT({
    role: "admin",
    csrf: csrfToken
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(username)
    .setIssuedAt()
    .setExpirationTime(SESSION_MAX_AGE_SECONDS + "s")
    .sign(getSessionSecretBytes());

  return { token, csrfToken };
}

export async function verifyAdminSessionToken(
  token: string | undefined | null
): Promise<AdminSessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSessionSecretBytes(), {
      algorithms: ["HS256"]
    });
    if (
      typeof payload.sub === "string" &&
      payload.role === "admin" &&
      typeof payload.csrf === "string"
    ) {
      return {
        sub: payload.sub,
        role: "admin",
        csrf: payload.csrf
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getAuthenticatedAdmin(
  request: NextRequest
): Promise<AdminSessionPayload | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}

export function attachAdminSessionCookies(
  response: NextResponse,
  token: string,
  csrfToken: string
): void {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS
  });
  // Readable by same-origin admin UI to send in X-CSRF-Token header
  response.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS
  });
}

export function clearAdminSessionCookies(response: NextResponse): void {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 0
  });
  response.cookies.set(CSRF_COOKIE_NAME, "", {
    httpOnly: false,
    secure: isProd,
    sameSite: "strict",
    path: "/",
    maxAge: 0
  });
}

export function validateOriginAndCsrf(
  request: NextRequest,
  session: AdminSessionPayload
): { ok: boolean; error?: string } {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return { ok: true };
  }

  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  if (origin) {
    try {
      const originHost = new URL(origin).host;
      if (host && originHost !== host) {
        return { ok: false, error: "Origin permintaan tidak diizinkan." };
      }
    } catch {
      return { ok: false, error: "Header Origin tidak valid." };
    }
  } else if (referer) {
    try {
      const refererHost = new URL(referer).host;
      if (host && refererHost !== host) {
        return { ok: false, error: "Referer permintaan tidak diizinkan." };
      }
    } catch {
      return { ok: false, error: "Header Referer tidak valid." };
    }
  }

  const headerCsrf = request.headers.get("x-csrf-token") || "";
  const cookieCsrf = request.cookies.get(CSRF_COOKIE_NAME)?.value || "";

  if (
    !headerCsrf ||
    !cookieCsrf ||
    !timingSafeStringEqual(headerCsrf, session.csrf) ||
    !timingSafeStringEqual(cookieCsrf, session.csrf)
  ) {
    return { ok: false, error: "Token CSRF tidak valid atau kedaluwarsa." };
  }

  return { ok: true };
}

export async function requireAdminApi(
  request: NextRequest,
  requireCsrf: boolean = true
): Promise<
  | { ok: true; session: AdminSessionPayload; ipHash: string }
  | { ok: false; response: NextResponse }
> {
  const session = await getAuthenticatedAdmin(request);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sesi verifikator tidak valid. Silakan login kembali." },
        { status: 401 }
      )
    };
  }

  if (requireCsrf) {
    const check = validateOriginAndCsrf(request, session);
    if (!check.ok) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: check.error || "Permintaan ditolak oleh validasi keamanan." },
          { status: 403 }
        )
      };
    }
  }

  return {
    ok: true,
    session,
    ipHash: hashIpAddress(getClientIp(request))
  };
}

// In-memory rate limiter (per process / warm serverless instance)
interface RateBucket {
  count: number;
  windowStart: number;
  blockedUntil: number;
}

const globalForRate = globalThis as unknown as {
  __tilikfaktaRateMap?: Map<string, RateBucket>;
};

function getRateMap(): Map<string, RateBucket> {
  if (!globalForRate.__tilikfaktaRateMap) {
    globalForRate.__tilikfaktaRateMap = new Map();
  }
  return globalForRate.__tilikfaktaRateMap;
}

export function checkRateLimit(params: {
  key: string;
  maxRequests: number;
  windowMs: number;
  blockDurationMs?: number;
}): { allowed: boolean; retryAfterSeconds: number; remaining: number } {
  const map = getRateMap();
  const now = Date.now();
  const existing = map.get(params.key);

  if (existing && existing.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((existing.blockedUntil - now) / 1000),
      remaining: 0
    };
  }

  if (!existing || now - existing.windowStart >= params.windowMs) {
    map.set(params.key, {
      count: 1,
      windowStart: now,
      blockedUntil: 0
    });
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: Math.max(0, params.maxRequests - 1)
    };
  }

  if (existing.count >= params.maxRequests) {
    const blockMs = params.blockDurationMs ?? params.windowMs;
    existing.blockedUntil = now + blockMs;
    map.set(params.key, existing);
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(blockMs / 1000),
      remaining: 0
    };
  }

  existing.count += 1;
  map.set(params.key, existing);
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, params.maxRequests - existing.count)
  };
}

// Login brute-force limiter: 5 failed attempts in 15 min -> 15 min lockout
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;

export function checkLoginLockout(ip: string): {
  locked: boolean;
  retryAfterSeconds: number;
} {
  const map = getRateMap();
  const bucket = map.get("admin-login-fail:" + ip);
  const now = Date.now();
  if (bucket && bucket.blockedUntil > now) {
    return {
      locked: true,
      retryAfterSeconds: Math.ceil((bucket.blockedUntil - now) / 1000)
    };
  }
  return { locked: false, retryAfterSeconds: 0 };
}

export function recordLoginFailure(ip: string): {
  locked: boolean;
  attemptsRemaining: number;
  retryAfterSeconds: number;
} {
  const map = getRateMap();
  const key = "admin-login-fail:" + ip;
  const now = Date.now();
  const existing = map.get(key);

  if (!existing || now - existing.windowStart >= LOGIN_WINDOW_MS) {
    map.set(key, { count: 1, windowStart: now, blockedUntil: 0 });
    return {
      locked: false,
      attemptsRemaining: LOGIN_MAX_FAILURES - 1,
      retryAfterSeconds: 0
    };
  }

  existing.count += 1;
  if (existing.count >= LOGIN_MAX_FAILURES) {
    existing.blockedUntil = now + LOGIN_WINDOW_MS;
    map.set(key, existing);
    return {
      locked: true,
      attemptsRemaining: 0,
      retryAfterSeconds: Math.ceil(LOGIN_WINDOW_MS / 1000)
    };
  }

  map.set(key, existing);
  return {
    locked: false,
    attemptsRemaining: Math.max(0, LOGIN_MAX_FAILURES - existing.count),
    retryAfterSeconds: 0
  };
}

export function clearLoginFailures(ip: string): void {
  const map = getRateMap();
  map.delete("admin-login-fail:" + ip);
}

