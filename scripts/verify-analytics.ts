/**
 * Regression test suite for Google Analytics 4 and Cloudflare Web Analytics guards.
 *
 * Usage:
 *   npx tsx scripts/verify-analytics.ts
 */

import assert from "assert";
import {
  COOKIE_CONSENT_STORAGE_KEY,
  installAnalyticsTransportGuards,
  isExcludedAnalyticsPath,
  isLocalDevelopmentHost,
  isValidCloudflareToken,
  isValidGa4MeasurementId,
  sanitizeAnalyticsReferrer,
  sanitizeAnalyticsTitle,
  sanitizeAnalyticsUrl,
  shouldBlockAnalyticsRequest,
  shouldEnableCloudflareAnalytics,
  shouldEnableGa4Scripts,
} from "../lib/analytics";

function run() {
  // 1. Format validation
  assert.strictEqual(isValidGa4MeasurementId("G-ZY1TQ4CJX1"), true);
  assert.strictEqual(isValidGa4MeasurementId(""), false);
  assert.strictEqual(isValidGa4MeasurementId("UA-12345-1"), false);

  assert.strictEqual(isValidCloudflareToken("2abd28e2785d4a98a388455c85b8f445"), true);
  assert.strictEqual(isValidCloudflareToken(""), false);
  assert.strictEqual(isValidCloudflareToken("not-a-valid-token!"), false);

  // 2. Route & local host exclusions
  for (const excluded of [
    "/admin",
    "/admin/login",
    "/admin/contact-enquiries",
    "/api/contact",
    "/api/auth/session",
  ]) {
    assert.strictEqual(isExcludedAnalyticsPath(excluded), true, `Expected exclusion: ${excluded}`);
  }

  for (const pub of [
    "/",
    "/about-us",
    "/contact-us",
    "/privacy-policy",
    "/article/sail-q4-results",
    "/search",
  ]) {
    assert.strictEqual(isExcludedAnalyticsPath(pub), false, `Expected public route: ${pub}`);
  }

  for (const localHost of ["localhost", "127.0.0.1", "[::1]", "0.0.0.0", "devbox.local"]) {
    assert.strictEqual(isLocalDevelopmentHost(localHost), true, `Expected local host: ${localHost}`);
  }
  assert.strictEqual(isLocalDevelopmentHost("www.govcorpnews.com"), false);
  assert.strictEqual(isLocalDevelopmentHost("govcorpnews.com"), false);

  // 3. GA4 runtime enablement
  assert.strictEqual(
    shouldEnableGa4Scripts({
      measurementId: "G-ZY1TQ4CJX1",
      pathname: "/article/ongc-news",
      hostname: "www.govcorpnews.com",
      nodeEnv: "production",
    }),
    true
  );
  assert.strictEqual(
    shouldEnableGa4Scripts({
      measurementId: "G-ZY1TQ4CJX1",
      pathname: "/admin/login",
      hostname: "www.govcorpnews.com",
      nodeEnv: "production",
    }),
    false
  );
  assert.strictEqual(
    shouldEnableGa4Scripts({
      measurementId: "G-ZY1TQ4CJX1",
      pathname: "/",
      hostname: "localhost",
      nodeEnv: "production",
    }),
    false
  );
  assert.strictEqual(
    shouldEnableGa4Scripts({
      measurementId: "G-ZY1TQ4CJX1",
      pathname: "/",
      hostname: "www.govcorpnews.com",
      nodeEnv: "development",
    }),
    false
  );

  // 4. Cloudflare Web Analytics enablement & rejection rules
  assert.strictEqual(
    shouldEnableCloudflareAnalytics({
      token: "2abd28e2785d4a98a388455c85b8f445",
      pathname: "/article/sail-update",
      hostname: "www.govcorpnews.com",
      nodeEnv: "production",
      consentState: "unset",
    }),
    true
  );
  assert.strictEqual(
    shouldEnableCloudflareAnalytics({
      token: "2abd28e2785d4a98a388455c85b8f445",
      pathname: "/article/sail-update",
      hostname: "www.govcorpnews.com",
      nodeEnv: "production",
      consentState: "granted",
    }),
    true
  );
  assert.strictEqual(
    shouldEnableCloudflareAnalytics({
      token: "2abd28e2785d4a98a388455c85b8f445",
      pathname: "/article/sail-update",
      hostname: "www.govcorpnews.com",
      nodeEnv: "production",
      consentState: "denied",
    }),
    false
  );
  assert.strictEqual(
    shouldEnableCloudflareAnalytics({
      token: "2abd28e2785d4a98a388455c85b8f445",
      pathname: "/admin/contact-enquiries",
      hostname: "www.govcorpnews.com",
      nodeEnv: "production",
      consentState: "granted",
    }),
    false
  );

  // 5. Network transport guard rules (sendBeacon, fetch, XMLHttpRequest)
  assert.strictEqual(
    shouldBlockAnalyticsRequest({
      url: "https://region1.google-analytics.com/g/collect?v=2&tid=G-ZY1TQ4CJX1",
      consentState: "unset",
      pathname: "/article/sail",
      hostname: "www.govcorpnews.com",
    }),
    true
  );
  assert.strictEqual(
    shouldBlockAnalyticsRequest({
      url: "https://region1.google-analytics.com/g/collect?v=2&tid=G-ZY1TQ4CJX1",
      consentState: "denied",
      pathname: "/article/sail",
      hostname: "www.govcorpnews.com",
    }),
    true
  );
  assert.strictEqual(
    shouldBlockAnalyticsRequest({
      url: "https://region1.google-analytics.com/g/collect?v=2&tid=G-ZY1TQ4CJX1",
      consentState: "granted",
      pathname: "/article/sail",
      hostname: "www.govcorpnews.com",
    }),
    false
  );
  assert.strictEqual(
    shouldBlockAnalyticsRequest({
      url: "https://region1.google-analytics.com/g/collect?v=2&tid=G-ZY1TQ4CJX1",
      consentState: "granted",
      pathname: "/admin/contact-enquiries",
      hostname: "www.govcorpnews.com",
    }),
    true
  );
  assert.strictEqual(
    shouldBlockAnalyticsRequest({
      url: "https://cloudflareinsights.com/cdn-cgi/rum",
      consentState: "unset",
      pathname: "/companies",
      hostname: "www.govcorpnews.com",
    }),
    false
  );
  assert.strictEqual(
    shouldBlockAnalyticsRequest({
      url: "https://cloudflareinsights.com/cdn-cgi/rum",
      consentState: "denied",
      pathname: "/companies",
      hostname: "www.govcorpnews.com",
    }),
    true
  );
  assert.strictEqual(
    shouldBlockAnalyticsRequest({
      url: "https://cloudflareinsights.com/cdn-cgi/rum",
      consentState: "granted",
      pathname: "/admin/login",
      hostname: "www.govcorpnews.com",
    }),
    true
  );
  // Ensure site API calls are never blocked by analytics guards
  assert.strictEqual(
    shouldBlockAnalyticsRequest({
      url: "https://www.govcorpnews.com/api/contact",
      consentState: "denied",
      pathname: "/contact-us",
      hostname: "www.govcorpnews.com",
    }),
    false
  );

  // 6. PII scrubbing across page URLs, search params, referrers, and titles
  const safeSearch = sanitizeAnalyticsUrl(
    "https://www.govcorpnews.com/search?q=bhel+power&utm_source=linkedin&utm_medium=social#top"
  );
  assert.strictEqual(
    safeSearch.pagePath,
    "/search?q=bhel+power&utm_source=linkedin&utm_medium=social"
  );
  assert.strictEqual(
    safeSearch.pageLocation,
    "https://www.govcorpnews.com/search?q=bhel+power&utm_source=linkedin&utm_medium=social"
  );

  const piiUrl = sanitizeAnalyticsUrl(
    "https://www.govcorpnews.com/contact-us?email=user@example.com&phone=%2B919876543210&fullName=John+Doe&q=reader@corp.in&utm_campaign=launch"
  );
  assert.strictEqual(piiUrl.pagePath, "/contact-us?utm_campaign=launch");
  assert.strictEqual(
    piiUrl.pageLocation,
    "https://www.govcorpnews.com/contact-us?utm_campaign=launch"
  );

  const numericSearch = sanitizeAnalyticsUrl(
    "https://www.govcorpnews.com/search?q=9876543210&utm_source=x"
  );
  assert.strictEqual(numericSearch.pagePath, "/search?utm_source=x");

  const panSearch = sanitizeAnalyticsUrl(
    "https://www.govcorpnews.com/search?q=ABCDE1234F&page=2"
  );
  assert.strictEqual(panSearch.pagePath, "/search?page=2");

  const cleanRef = sanitizeAnalyticsReferrer(
    "https://www.linkedin.com/feed/?email=leak@corp.com&trk=public"
  );
  assert.strictEqual(cleanRef, "https://www.linkedin.com/feed/?trk=public");
  assert.strictEqual(
    sanitizeAnalyticsTitle("Contact reader@example.com | GovCorp News"),
    "Contact [redacted] | GovCorp News"
  );

  // 7. gtag.js requires native [object Arguments] in window.dataLayer
  const mockDataLayer: unknown[] = [];
  const gtagStub: (...args: unknown[]) => void = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    mockDataLayer.push(arguments);
  };
  gtagStub("event", "page_view", { page_path: "/" });
  assert.strictEqual(
    Object.prototype.toString.call(mockDataLayer[0]),
    "[object Arguments]"
  );

  // 8. Runtime transport wrapper test across sendBeacon, fetch, and XMLHttpRequest
  const sentBeacons: string[] = [];
  const sentFetches: string[] = [];
  const sentXhrs: string[] = [];

  class MockXmlHttpRequest {
    private targetUrl = "";
    open(_method: string, url: string | URL) {
      this.targetUrl = typeof url === "string" ? url : url.toString();
    }
    send() {
      sentXhrs.push(this.targetUrl);
    }
  }

  let storedConsentJson = JSON.stringify({
    version: 1,
    analytics: false,
    updatedAt: new Date().toISOString(),
  });

  const mockWindow = {
    location: { pathname: "/companies", hostname: "www.govcorpnews.com" },
    localStorage: {
      getItem: (key: string) =>
        key === COOKIE_CONSENT_STORAGE_KEY ? storedConsentJson : null,
    },
    fetch: async (input: RequestInfo | URL) => {
      sentFetches.push(typeof input === "string" ? input : input.toString());
      return new Response(null, { status: 200 });
    },
  };
  const mockNavigator = {
    sendBeacon: (url: string | URL) => {
      sentBeacons.push(typeof url === "string" ? url : url.toString());
      return true;
    },
  };

  const g = globalThis as unknown as {
    window?: unknown;
    XMLHttpRequest?: unknown;
  };
  const prevWin = g.window;
  const prevXhr = g.XMLHttpRequest;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");

  try {
    g.window = mockWindow;
    g.XMLHttpRequest = MockXmlHttpRequest;
    Object.defineProperty(globalThis, "navigator", {
      value: mockNavigator,
      configurable: true,
      writable: true,
    });

    installAnalyticsTransportGuards();

    // Denied consent blocks all 3 transports for Cloudflare & GA4, but allows site API calls
    assert.strictEqual(
      mockNavigator.sendBeacon("https://cloudflareinsights.com/cdn-cgi/rum"),
      true
    );
    mockWindow.fetch("https://region1.google-analytics.com/g/collect?v=2&tid=G-ZY1TQ4CJX1");
    mockWindow.fetch("https://www.govcorpnews.com/api/categories");

    const blockedXhr = new MockXmlHttpRequest();
    blockedXhr.open("POST", "https://cloudflareinsights.com/cdn-cgi/rum");
    blockedXhr.send();

    assert.strictEqual(sentBeacons.length, 0);
    assert.deepStrictEqual(sentFetches, ["https://www.govcorpnews.com/api/categories"]);
    assert.strictEqual(sentXhrs.length, 0);

    // Granted consent on public route allows transports through
    storedConsentJson = JSON.stringify({
      version: 1,
      analytics: true,
      updatedAt: new Date().toISOString(),
    });
    mockNavigator.sendBeacon("https://cloudflareinsights.com/cdn-cgi/rum");
    const allowedXhr = new MockXmlHttpRequest();
    allowedXhr.open("POST", "https://region1.google-analytics.com/g/collect?v=2");
    allowedXhr.send();

    assert.strictEqual(sentBeacons.length, 1);
    assert.strictEqual(sentXhrs.length, 1);

    // Client-side navigation to /admin blocks all 3 transports even with granted consent
    mockWindow.location.pathname = "/admin/contact-enquiries";
    mockNavigator.sendBeacon("https://cloudflareinsights.com/cdn-cgi/rum");
    mockWindow.fetch("https://www.google-analytics.com/g/collect?v=2");
    const adminXhr = new MockXmlHttpRequest();
    adminXhr.open("POST", "https://cloudflareinsights.com/cdn-cgi/rum");
    adminXhr.send();

    assert.strictEqual(sentBeacons.length, 1);
    assert.strictEqual(sentFetches.length, 1);
    assert.strictEqual(sentXhrs.length, 1);
  } finally {
    g.window = prevWin;
    g.XMLHttpRequest = prevXhr;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, "navigator", prevNavDesc);
    }
  }

  console.log("PASS: All GA4 + Cloudflare regression and multi-transport guard tests passed.");
}

run();
