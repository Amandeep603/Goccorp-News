"use client";

import { useEffect, useSyncExternalStore } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import {
  emptyStoreSubscribe,
  getClientTrue,
  getServerConsentSnapshot,
  getServerFalse,
  installAnalyticsTransportGuards,
  readStoredConsent,
  shouldEnableCloudflareAnalytics,
  subscribeToConsentStore,
} from "@/lib/analytics";

interface CloudflareWebAnalyticsProps {
  token: string;
}

export default function CloudflareWebAnalytics({ token }: CloudflareWebAnalyticsProps) {
  const pathname = usePathname();
  const isClient = useSyncExternalStore(emptyStoreSubscribe, getClientTrue, getServerFalse);
  const consentState = useSyncExternalStore(
    subscribeToConsentStore,
    readStoredConsent,
    getServerConsentSnapshot
  );

  const enabled =
    isClient &&
    shouldEnableCloudflareAnalytics({
      token,
      pathname,
      hostname: window.location.hostname,
      nodeEnv: process.env.NODE_ENV,
      consentState,
    });

  useEffect(() => {
    if (isClient) {
      installAnalyticsTransportGuards();
    }
  }, [isClient]);

  if (!enabled) {
    return null;
  }

  return (
    <Script
      id="cf-web-analytics"
      type="module"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({
        token: token.trim(),
        spa: true,
      })}
      strategy="afterInteractive"
    />
  );
}
