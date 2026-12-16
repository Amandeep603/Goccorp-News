import type { NextRequest, NextResponse } from "next/server";

export const ALLOWED_ADMIN_ROLES = ["super_admin", "admin", "editor"] as const;

const SESSION_COOKIE_BASE_NAMES = [
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
] as const;

/**
 * Reads the configured NextAuth secret from environment variables without mutating or generating
 * ephemeral runtime secrets. Returns undefined if absent (for build-time static analysis).
 */
export function getConfiguredAuthSecret(): string | undefined {
  const secret = process.env.NEXTAUTH_SECRET?.trim() || process.env.AUTH_SECRET?.trim();
  return secret ? secret : undefined;
}

/**
 * Requires an explicit server-side NEXTAUTH_SECRET during active authentication checks.
 */
export function getRequiredAuthSecret(): string {
  const secret = getConfiguredAuthSecret();
  if (!secret) {
    throw new Error(
      "Authentication misconfiguration: NEXTAUTH_SECRET environment variable must be set."
    );
  }
  return secret;
}

/**
 * Matches NextAuth's secure cookie convention consistently across route handlers and proxy.ts.
 */
export function isSecureSessionCookie(): boolean {
  const nextAuthUrl = process.env.NEXTAUTH_URL?.trim();
  if (nextAuthUrl) {
    return nextAuthUrl.startsWith("https://");
  }
  if (process.env.VERCEL) {
    return true;
  }
  return process.env.NODE_ENV === "production";
}

export function isNextAuthSessionCookieName(name: string): boolean {
  return SESSION_COOKIE_BASE_NAMES.some(
    (base) => name === base || name.startsWith(`${base}.`)
  );
}

export function hasAnyNextAuthSessionCookie(req: NextRequest): boolean {
  return req.cookies.getAll().some((cookie) => isNextAuthSessionCookieName(cookie.name));
}

/**
 * Clears all base and chunked NextAuth session cookies from the browser when decryption or
 * session validation fails, using NextAuth-compatible cookie attributes.
 */
export function clearInvalidAuthCookies(
  req: NextRequest,
  res: NextResponse
): boolean {
  const sessionCookies = req.cookies
    .getAll()
    .filter((cookie) => isNextAuthSessionCookieName(cookie.name));

  if (sessionCookies.length === 0) {
    return false;
  }

  for (const cookie of sessionCookies) {
    res.cookies.set(cookie.name, "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: cookie.name.startsWith("__Secure-") ? true : isSecureSessionCookie(),
      expires: new Date(0),
      maxAge: 0,
    });
  }

  return true;
}

export function isAllowedAdminRole(role: unknown): boolean {
  if (typeof role !== "string" || role.length === 0) {
    return true;
  }
  return (ALLOWED_ADMIN_ROLES as readonly string[]).includes(role);
}
