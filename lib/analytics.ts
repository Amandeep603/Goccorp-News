export const COOKIE_CONSENT_STORAGE_KEY = "govcorp_cookie_consent_v1";
export const OPEN_COOKIE_PREFERENCES_EVENT = "govcorp:open-cookie-preferences";

export type AnalyticsConsentStatus = "unset" | "granted" | "denied";

export interface StoredCookieConsent {
  version: 1;
  analytics: boolean;
  updatedAt: string;
}

const GA4_ID_REGEX = /^G-[A-Z0-9]+$/i;

const SENSITIVE_QUERY_PARAM_REGEX =
  /^(?:email|e-mail|mail|phone|mobile|tel|telephone|name|full_?name|first_?name|last_?name|message|subject|organisation|organization|company|token|secret|password|pass|auth|code)$/i;

const EMAIL_IN_VALUE_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_IN_VALUE_REGEX = /(?:\+?\d[\d\s().-]{6,}\d)/;
const LONG_DIGITS_IN_VALUE_REGEX = /\b\d{8,}\b/;
const PAN_IN_VALUE_REGEX = /\b[A-Z]{5}\d{4}[A-Z]\b/i;

export function setGaDisableFlag(measurementId: string, disabled: boolean): void {
  if (typeof window === "undefined" || !isValidGa4MeasurementId(measurementId)) return;
  (window as unknown as Record<string, unknown>)[`ga-disable-${measurementId.trim()}`] =
    disabled;
}

export function isValidGa4MeasurementId(id: string | null | undefined): boolean {
  return Boolean(id && GA4_ID_REGEX.test(id.trim()));
}

export function isExcludedAnalyticsPath(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  const normalized = pathname.trim().toLowerCase();
  if (!normalized) return true;
  return (
    normalized === "/admin" ||
    normalized.startsWith("/admin/") ||
    normalized === "/api" ||
    normalized.startsWith("/api/")
  );
}

export function isLocalDevelopmentHost(hostname: string | null | undefined): boolean {
  if (!hostname) return true;
  const host = hostname.trim().toLowerCase();
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local")
  );
}

export function shouldEnableGa4Scripts(params: {
  measurementId: string;
  pathname: string | null | undefined;
  hostname: string | null | undefined;
  nodeEnv: string | undefined;
}): boolean {
  return (
    isValidGa4MeasurementId(params.measurementId) &&
    params.nodeEnv === "production" &&
    !isExcludedAnalyticsPath(params.pathname) &&
    !isLocalDevelopmentHost(params.hostname)
  );
}

/**
 * Removes potentially sensitive or PII query parameters (e.g. email, phone, contact fields)
 * before sending page_path or page_location to Google Analytics.
 */
export function sanitizeAnalyticsUrl(rawUrl: string): {
  pagePath: string;
  pageLocation: string;
} {
  try {
    const parsed = new URL(rawUrl);
    const cleanedParams = new URLSearchParams();

    parsed.searchParams.forEach((value, key) => {
      if (SENSITIVE_QUERY_PARAM_REGEX.test(key)) {
        return;
      }
      if (
        EMAIL_IN_VALUE_REGEX.test(value) ||
        PHONE_IN_VALUE_REGEX.test(value) ||
        LONG_DIGITS_IN_VALUE_REGEX.test(value) ||
        PAN_IN_VALUE_REGEX.test(value)
      ) {
        return;
      }
      cleanedParams.append(key, value);
    });

    const query = cleanedParams.toString();
    const pagePath = `${parsed.pathname}${query ? `?${query}` : ""}`;
    const pageLocation = `${parsed.origin}${pagePath}`;
    return { pagePath, pageLocation };
  } catch {
    return { pagePath: "/", pageLocation: "/" };
  }
}

export function sanitizeAnalyticsReferrer(rawReferrer: string | null | undefined): string {
  if (!rawReferrer || !rawReferrer.trim()) return "";
  try {
    const parsed = new URL(rawReferrer);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    return sanitizeAnalyticsUrl(rawReferrer).pageLocation;
  } catch {
    return "";
  }
}

export function sanitizeAnalyticsTitle(rawTitle: string | null | undefined): string {
  if (!rawTitle) return "";
  return rawTitle.replace(EMAIL_IN_VALUE_REGEX, "[redacted]").trim();
}

export function readStoredConsent(): AnalyticsConsentStatus {
  if (typeof window === "undefined") return "unset";
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return "unset";
    const parsed = JSON.parse(raw) as Partial<StoredCookieConsent>;
    if (parsed.version === 1 && typeof parsed.analytics === "boolean") {
      return parsed.analytics ? "granted" : "denied";
    }
    return "unset";
  } catch {
    return "unset";
  }
}

export function saveStoredConsent(analyticsGranted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    const payload: StoredCookieConsent = {
      version: 1,
      analytics: analyticsGranted,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode failures gracefully
  }
}

export function clearGoogleAnalyticsCookies(): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const cookieNames = document.cookie
    .split(";")
    .map((c) => c.trim().split("=")[0])
    .filter((name) => name === "_ga" || name.startsWith("_ga_") || name === "_gid");

  if (cookieNames.length === 0) return;

  const host = window.location.hostname;
  const hostParts = host.split(".");
  const domains = [host];
  if (hostParts.length >= 2) {
    domains.push(`.${hostParts.slice(-2).join(".")}`);
    if (host.startsWith("www.")) {
      domains.push(`.${host.slice(4)}`);
    }
  }

  for (const name of cookieNames) {
    document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax`;
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/; domain=${domain}; SameSite=Lax`;
    }
  }
}
