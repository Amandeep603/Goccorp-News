export const COOKIE_CONSENT_STORAGE_KEY = "govcorp_cookie_consent_v1";
export const OPEN_COOKIE_PREFERENCES_EVENT = "govcorp:open-cookie-preferences";
export const CONSENT_CHANGE_EVENT = "govcorp:cookie-consent-changed";

export type AnalyticsConsentStatus = "unset" | "granted" | "denied";

export interface AdConsentSnapshot {
  adStorageGranted: boolean;
  adUserDataGranted: boolean;
  adPersonalizationGranted: boolean;
  source: "default-denied" | "tcf-cmp";
}

export interface StoredCookieConsent {
  version: 1;
  analytics: boolean;
  updatedAt: string;
}

const GA4_ID_REGEX = /^G-[A-Z0-9]+$/i;
const CLOUDFLARE_TOKEN_REGEX = /^[a-f0-9]{16,64}$/i;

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

export function isValidCloudflareToken(token: string | null | undefined): boolean {
  return Boolean(token && CLOUDFLARE_TOKEN_REGEX.test(token.trim()));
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

export function shouldEnableCloudflareAnalytics(params: {
  token: string;
  pathname: string | null | undefined;
  hostname: string | null | undefined;
  nodeEnv: string | undefined;
  consentState: AnalyticsConsentStatus;
}): boolean {
  return (
    isValidCloudflareToken(params.token) &&
    params.nodeEnv === "production" &&
    !isExcludedAnalyticsPath(params.pathname) &&
    !isLocalDevelopmentHost(params.hostname) &&
    params.consentState !== "denied"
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

export function subscribeToConsentStore(callback: () => void): () => void {
  window.addEventListener(CONSENT_CHANGE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function getServerConsentSnapshot(): AnalyticsConsentStatus {
  return "unset";
}

export function getClientTrue(): boolean {
  return true;
}

export function getServerFalse(): boolean {
  return false;
}

export function emptyStoreSubscribe(): () => void {
  return () => {};
}

export function shouldBlockAnalyticsRequest(params: {
  url: string;
  consentState: AnalyticsConsentStatus;
  pathname: string | null | undefined;
  hostname: string | null | undefined;
}): boolean {
  let parsed: URL;
  try {
    parsed = new URL(params.url, "https://www.govcorpnews.com");
  } catch {
    return false;
  }

  const targetHost = parsed.hostname.toLowerCase();
  const targetPath = parsed.pathname.toLowerCase();
  const excludedRouteOrHost =
    isExcludedAnalyticsPath(params.pathname) || isLocalDevelopmentHost(params.hostname);

  const isCloudflareEndpoint =
    ((targetHost === "cloudflareinsights.com" ||
      targetHost.endsWith(".cloudflareinsights.com")) &&
      targetPath.includes("/cdn-cgi/rum")) ||
    (targetHost === "static.cloudflareinsights.com" && targetPath.includes("/beacon"));

  if (isCloudflareEndpoint) {
    return excludedRouteOrHost || params.consentState === "denied";
  }

  const isGoogleAnalyticsEndpoint =
    ((targetHost === "google-analytics.com" ||
      targetHost.endsWith(".google-analytics.com") ||
      targetHost.endsWith(".analytics.google.com")) &&
      (targetPath.includes("/collect") || targetPath.startsWith("/g/"))) ||
    (targetHost.endsWith("googletagmanager.com") && targetPath.startsWith("/gtag/js"));

  if (isGoogleAnalyticsEndpoint) {
    return excludedRouteOrHost || params.consentState !== "granted";
  }

  return false;
}

declare global {
  interface Window {
    __govcorpTransportGuardInstalled?: boolean;
    __govcorpCmpAdConsent?: AdConsentSnapshot;
    __tcfapi?: (
      command: string,
      version: number,
      callback: (tcData: unknown, success: boolean) => void,
      parameter?: unknown
    ) => void;
    googlefc?: {
      callbackQueue?: Array<() => void>;
      showRevocationMessage?: () => void;
    };
  }
}

export function readAdConsentSnapshot(): AdConsentSnapshot {
  if (typeof window !== "undefined" && window.__govcorpCmpAdConsent) {
    return window.__govcorpCmpAdConsent;
  }
  return {
    adStorageGranted: false,
    adUserDataGranted: false,
    adPersonalizationGranted: false,
    source: "default-denied",
  };
}

/**
 * Integrates with Google's certified CMP (AdSense Privacy & Messaging) or any
 * IAB TCF v2.2 CMP via window.__tcfapi when present.
 * Our custom analytics banner is NOT a certified CMP and never grants ad storage on its own.
 */
export function evaluateTcfConsentSnapshot(tcData: unknown): AdConsentSnapshot {
  const data = tcData as {
    gdprApplies?: boolean;
    eventStatus?: string;
    purpose?: { consents?: Record<string, boolean> };
  } | null;

  if (!data) {
    return {
      adStorageGranted: false,
      adUserDataGranted: false,
      adPersonalizationGranted: false,
      source: "default-denied",
    };
  }

  // Outside EEA/UK/CH where GDPR/TCF does not apply per CMP geo-detection
  if (data.gdprApplies === false) {
    return {
      adStorageGranted: true,
      adUserDataGranted: true,
      adPersonalizationGranted: true,
      source: "tcf-cmp",
    };
  }

  const consents = data.purpose?.consents || {};
  const purpose1 = Boolean(consents["1"]); // Store/access information on a device
  const purpose3 = Boolean(consents["3"]); // Create profiles for personalised ads
  const purpose4 = Boolean(consents["4"]); // Use profiles to select personalised ads
  const purpose7 = Boolean(consents["7"]); // Measure ad performance

  return {
    adStorageGranted: purpose1,
    adUserDataGranted: purpose1 && purpose7,
    adPersonalizationGranted: purpose1 && purpose3 && purpose4,
    source: "tcf-cmp",
  };
}

export function openCertifiedCmpPreferencesIfPresent(): boolean {
  if (typeof window === "undefined") return false;
  if (window.googlefc && typeof window.googlefc.showRevocationMessage === "function") {
    window.googlefc.showRevocationMessage();
    return true;
  }
  if (typeof window.__tcfapi === "function") {
    try {
      window.__tcfapi("displayConsentUi", 2, () => {});
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Enforces analytics consent rejection and /admin route exclusion across
 * navigator.sendBeacon, fetch, and XMLHttpRequest transports in-session.
 */
export function installAnalyticsTransportGuards(): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (window.__govcorpTransportGuardInstalled) return;
  window.__govcorpTransportGuardInstalled = true;

  const isBlocked = (targetUrl: string) =>
    shouldBlockAnalyticsRequest({
      url: targetUrl,
      consentState: readStoredConsent(),
      pathname: window.location.pathname,
      hostname: window.location.hostname,
    });

  if (typeof navigator.sendBeacon === "function") {
    const originalSendBeacon = navigator.sendBeacon.bind(navigator);
    navigator.sendBeacon = (url: string | URL, data?: BodyInit | null): boolean => {
      const targetUrl = typeof url === "string" ? url : url.toString();
      if (isBlocked(targetUrl)) {
        return true;
      }
      return originalSendBeacon(url, data);
    };
  }

  if (typeof window.fetch === "function") {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const targetUrl =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      if (isBlocked(targetUrl)) {
        return Promise.resolve(new Response(null, { status: 204, statusText: "No Content" }));
      }
      return originalFetch(input, init);
    };
  }

  if (typeof XMLHttpRequest !== "undefined") {
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;
    const blockedRequests = new WeakSet<XMLHttpRequest>();

    XMLHttpRequest.prototype.open = function open(
      method: string,
      url: string | URL,
      async: boolean = true,
      username?: string | null,
      password?: string | null
    ) {
      const targetUrl = typeof url === "string" ? url : url.toString();
      if (isBlocked(targetUrl)) {
        blockedRequests.add(this);
      } else {
        blockedRequests.delete(this);
      }
      return originalOpen.call(this, method, url, async, username, password);
    };

    XMLHttpRequest.prototype.send = function send(body?: Document | XMLHttpRequestBodyInit | null) {
      if (blockedRequests.has(this)) {
        return;
      }
      return originalSend.call(this, body);
    };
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
