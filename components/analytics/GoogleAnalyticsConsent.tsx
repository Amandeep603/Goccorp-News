"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { Cookie, ShieldCheck, X } from "lucide-react";
import {
  clearGoogleAnalyticsCookies,
  CONSENT_CHANGE_EVENT,
  emptyStoreSubscribe,
  evaluateTcfConsentSnapshot,
  getClientTrue,
  getServerConsentSnapshot,
  getServerFalse,
  installAnalyticsTransportGuards,
  isExcludedAnalyticsPath,
  isValidGa4MeasurementId,
  OPEN_COOKIE_PREFERENCES_EVENT,
  openCertifiedCmpPreferencesIfPresent,
  readStoredConsent,
  sanitizeAnalyticsReferrer,
  sanitizeAnalyticsTitle,
  sanitizeAnalyticsUrl,
  saveStoredConsent,
  setGaDisableFlag,
  shouldEnableGa4Scripts,
  subscribeToConsentStore,
} from "@/lib/analytics";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __govcorpGaConsentDefaultSet?: boolean;
    __govcorpGaConfiguredId?: string;
  }
}

function ensureGtagQueueFunction() {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    // CRITICAL: gtag.js inspects Object.prototype.toString.call(item) === "[object Arguments]".
    // Rest arrays (...args) are silently ignored by gtag.js; always push native `arguments`.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  }
}

function ensureConsentDefaults() {
  if (typeof window === "undefined") return;
  ensureGtagQueueFunction();
  if (window.__govcorpGaConsentDefaultSet) return;
  window.__govcorpGaConsentDefaultSet = true;

  // Google Consent Mode v2: deny analytics & all advertising signals by default
  window.gtag?.("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    functionality_storage: "granted",
    security_storage: "granted",
    wait_for_update: 500,
  });
}

function ensureGa4Configured(measurementId: string, analyticsGranted: boolean) {
  if (typeof window === "undefined" || !isValidGa4MeasurementId(measurementId)) return;
  ensureConsentDefaults();

  if (analyticsGranted) {
    window.gtag?.("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }

  if (window.__govcorpGaConfiguredId === measurementId) {
    return;
  }
  window.__govcorpGaConfiguredId = measurementId;

  window.gtag?.("set", "url_passthrough", false);
  window.gtag?.("set", "ads_data_redaction", true);
  window.gtag?.("js", new Date());
  window.gtag?.("config", measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    anonymize_ip: true,
  });
}

function PageViewTracker({
  measurementId,
  active,
}: {
  measurementId: string;
  active: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedUrlRef = useRef<string | null>(null);
  const searchString = searchParams.toString();

  useEffect(() => {
    if (!active || typeof window === "undefined") return;
    if (isExcludedAnalyticsPath(pathname)) return;

    const currentRouteKey = `${pathname || "/"}${searchString ? `?${searchString}` : ""}`;
    if (lastTrackedUrlRef.current === currentRouteKey) {
      return;
    }

    // Ensure gtag queue and config are initialized even when child useEffect runs before parent
    setGaDisableFlag(measurementId, false);
    ensureGa4Configured(measurementId, true);

    // Defer slightly so Next.js updates document.title on client-side navigations
    const timer = window.setTimeout(() => {
      if (typeof window.gtag !== "function") return;
      if (isExcludedAnalyticsPath(window.location.pathname)) return;

      const { pagePath, pageLocation } = sanitizeAnalyticsUrl(window.location.href);
      const pageReferrer = sanitizeAnalyticsReferrer(document.referrer);
      const pageTitle = sanitizeAnalyticsTitle(document.title);
      lastTrackedUrlRef.current = currentRouteKey;

      window.gtag("event", "page_view", {
        send_to: measurementId,
        page_path: pagePath,
        page_location: pageLocation,
        page_title: pageTitle,
        page_referrer: pageReferrer,
      });
    }, 50);

    return () => {
      window.clearTimeout(timer);
    };
  }, [active, measurementId, pathname, searchString]);

  return null;
}

export default function GoogleAnalyticsConsent({
  measurementId,
  googleCmpEnabled = false,
}: {
  measurementId: string;
  googleCmpEnabled?: boolean;
}) {
  const pathname = usePathname();
  const isExcludedRoute = isExcludedAnalyticsPath(pathname);

  const isClient = useSyncExternalStore(emptyStoreSubscribe, getClientTrue, getServerFalse);
  const consentState = useSyncExternalStore(
    subscribeToConsentStore,
    readStoredConsent,
    getServerConsentSnapshot
  );

  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [certifiedCmpActive, setCertifiedCmpActive] = useState(false);

  const gaRuntimeAllowed =
    isClient &&
    shouldEnableGa4Scripts({
      measurementId,
      pathname,
      hostname: window.location.hostname,
      nodeEnv: process.env.NODE_ENV,
    });

  useEffect(() => {
    installAnalyticsTransportGuards();
    const openHandler = () => {
      if (googleCmpEnabled && openCertifiedCmpPreferencesIfPresent()) {
        return;
      }
      setPreferencesOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openHandler);

    // Sync advertising consent strictly from a Google-certified / IAB TCF v2.2 CMP when loaded
    if (typeof window.__tcfapi === "function") {
      try {
        window.__tcfapi("addEventListener", 2, (tcData, success) => {
          if (!success || !tcData) return;
          setCertifiedCmpActive(true);
          const adSnapshot = evaluateTcfConsentSnapshot(tcData);
          window.__govcorpCmpAdConsent = adSnapshot;
          window.gtag?.("consent", "update", {
            ad_storage: adSnapshot.adStorageGranted ? "granted" : "denied",
            ad_user_data: adSnapshot.adUserDataGranted ? "granted" : "denied",
            ad_personalization: adSnapshot.adPersonalizationGranted ? "granted" : "denied",
          });
        });
      } catch {
        // Ignore third-party TCF initialization issues gracefully
      }
    }

    return () => {
      window.removeEventListener(OPEN_COOKIE_PREFERENCES_EVENT, openHandler);
    };
  }, [googleCmpEnabled]);

  useEffect(() => {
    if (typeof window === "undefined" || !isValidGa4MeasurementId(measurementId)) {
      return;
    }

    const analyticsActive = gaRuntimeAllowed && consentState === "granted";
    setGaDisableFlag(measurementId, !analyticsActive);

    if (gaRuntimeAllowed) {
      ensureConsentDefaults();
      if (analyticsActive) {
        ensureGa4Configured(measurementId, true);
      }
    }
  }, [gaRuntimeAllowed, measurementId, consentState]);

  const handleAcceptAnalytics = () => {
    saveStoredConsent(true);
    window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
    setPreferencesOpen(false);

    if (gaRuntimeAllowed && typeof window !== "undefined") {
      setGaDisableFlag(measurementId, false);
      ensureGa4Configured(measurementId, true);
    }
  };

  const handleRejectNonEssential = () => {
    // Engage official gtag kill-switch before updating consent so no further requests leave
    setGaDisableFlag(measurementId, true);
    saveStoredConsent(false);
    window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
    setPreferencesOpen(false);
    clearGoogleAnalyticsCookies();

    if (gaRuntimeAllowed && typeof window !== "undefined") {
      ensureConsentDefaults();
      window.gtag?.("consent", "update", {
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
    }
  };

  if (isExcludedRoute) {
    return null;
  }

  const shouldInjectGtagScript =
    isClient && gaRuntimeAllowed && consentState === "granted";
  const showBanner =
    isClient &&
    !(googleCmpEnabled && certifiedCmpActive) &&
    (consentState === "unset" || preferencesOpen);

  return (
    <>
      {shouldInjectGtagScript && (
        <Script
          id="ga4-gtag-js"
          src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`}
          strategy="afterInteractive"
        />
      )}

      {shouldInjectGtagScript && (
        <Suspense fallback={null}>
          <PageViewTracker
            measurementId={measurementId}
            active={shouldInjectGtagScript}
          />
        </Suspense>
      )}

      {showBanner && (
        <div
          role="region"
          aria-label="Cookie and privacy preferences"
          className="fixed bottom-0 inset-x-0 z-40 border-t-2 border-t-saffron bg-white/95 backdrop-blur-xs shadow-[0_-4px_20px_rgba(10,36,99,0.12)] font-sans"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3 max-w-3xl">
              <div className="w-8 h-8 rounded-xs bg-navy/5 border border-navy/15 flex items-center justify-center text-navy shrink-0 mt-0.5">
                <Cookie className="w-4 h-4 text-saffron" aria-hidden="true" />
              </div>
              <div className="text-xs sm:text-[13px] text-gray-700 leading-relaxed">
                <p className="font-bold text-navy flex items-center gap-1.5">
                  <span>Privacy &amp; Cookie Preferences</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-green shrink-0" aria-hidden="true" />
                </p>
                <p className="mt-1">
                  We use essential storage for security and site preferences, cookieless aggregate traffic measurement (Cloudflare Web Analytics, unless rejected), and optional Google Analytics 4 cookies (denied by default) to improve our journalism. Advertising cookies remain disabled.{" "}
                  <Link
                    href="/privacy-policy#section-3"
                    className="font-semibold text-navy underline decoration-saffron/70 underline-offset-2 hover:text-saffron transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron rounded-xs"
                  >
                    Read Privacy Policy
                  </Link>
                  .
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleRejectNonEssential}
                className="px-3.5 py-2 rounded-xs border border-gray-300 bg-white text-xs sm:text-sm font-semibold text-gray-800 hover:border-navy hover:text-navy transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2"
              >
                Reject Non-Essential
              </button>
              <button
                type="button"
                onClick={handleAcceptAnalytics}
                className="px-4 py-2 rounded-xs bg-navy text-white text-xs sm:text-sm font-semibold hover:bg-navy/90 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2"
              >
                Accept Analytics
              </button>
              {preferencesOpen && consentState !== "unset" && (
                <button
                  type="button"
                  onClick={() => setPreferencesOpen(false)}
                  aria-label="Close cookie preferences"
                  className="p-2 rounded-xs border border-gray-200 text-gray-500 hover:text-navy hover:border-gray-300 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
