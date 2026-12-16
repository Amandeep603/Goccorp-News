"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import {
  emptyStoreSubscribe,
  getClientTrue,
  getServerFalse,
} from "@/lib/analytics";
import { shouldLoadAdSenseScript } from "@/lib/adsense";

interface AdSenseScriptProps {
  clientId: string;
  adsEnabled: boolean;
  verificationScriptEnabled: boolean;
}

export default function AdSenseScript({
  clientId,
  adsEnabled,
  verificationScriptEnabled,
}: AdSenseScriptProps) {
  const pathname = usePathname();
  const isClient = useSyncExternalStore(
    emptyStoreSubscribe,
    getClientTrue,
    getServerFalse
  );

  if (!isClient) return null;

  const canLoad = shouldLoadAdSenseScript({
    clientId,
    adsEnabled,
    verificationScriptEnabled,
    pathname,
    hostname: window.location.hostname,
    nodeEnv: process.env.NODE_ENV,
  });

  if (!canLoad) return null;

  return (
    <Script
      id="google-adsense-script"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        clientId.trim()
      )}`}
      strategy="afterInteractive"
      crossOrigin="anonymous"
    />
  );
}
