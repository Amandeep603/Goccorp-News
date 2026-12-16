"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import {
  emptyStoreSubscribe,
  getClientTrue,
  getServerFalse,
  readAdConsentSnapshot,
} from "@/lib/analytics";
import {
  type AdPlacementType,
  getPublicAdSenseConfig,
  shouldRenderAdSlot,
} from "@/lib/adsense";

declare global {
  interface Window {
    adsbygoogle?: unknown[] & { requestNonPersonalizedAds?: number };
  }
}

interface AdSlotProps {
  placement: AdPlacementType;
  slotId?: string;
  clientId?: string;
  adsEnabled?: boolean;
  isSponsoredContent?: boolean;
  className?: string;
}

const SLOT_STYLE_BY_PLACEMENT: Record<
  AdPlacementType,
  { containerClass: string; adFormat: string; fullWidthResponsive: "true" | "false" }
> = {
  "home-feed": {
    containerClass: "min-h-[100px] sm:min-h-[90px]",
    adFormat: "horizontal",
    fullWidthResponsive: "true",
  },
  "in-article": {
    containerClass: "min-h-[250px]",
    adFormat: "fluid",
    fullWidthResponsive: "true",
  },
  "article-sidebar": {
    containerClass: "min-h-[250px] lg:min-h-[600px]",
    adFormat: "vertical",
    fullWidthResponsive: "false",
  },
  category: {
    containerClass: "min-h-[100px] sm:min-h-[90px]",
    adFormat: "horizontal",
    fullWidthResponsive: "true",
  },
};

export default function AdSlot({
  placement,
  slotId,
  clientId,
  adsEnabled,
  isSponsoredContent = false,
  className = "",
}: AdSlotProps) {
  const pathname = usePathname();
  const initializedRef = useRef(false);
  const isClient = useSyncExternalStore(
    emptyStoreSubscribe,
    getClientTrue,
    getServerFalse
  );

  const config = getPublicAdSenseConfig();
  const resolvedClientId = (clientId || config.clientId).trim();
  const resolvedAdsEnabled =
    typeof adsEnabled === "boolean" ? adsEnabled : config.adsEnabled;
  const resolvedSlotId =
    (slotId ||
      (placement === "home-feed"
        ? config.slots.homeFeed
        : placement === "in-article"
          ? config.slots.inArticle
          : placement === "article-sidebar"
            ? config.slots.articleSidebar
            : config.slots.category)).trim();

  const canRender =
    isClient &&
    shouldRenderAdSlot({
      clientId: resolvedClientId,
      slotId: resolvedSlotId,
      adsEnabled: resolvedAdsEnabled,
      pathname,
      hostname: window.location.hostname,
      nodeEnv: process.env.NODE_ENV,
      isSponsoredContent,
    });

  useEffect(() => {
    if (!canRender || initializedRef.current || typeof window === "undefined") {
      return;
    }

    const adConsent = readAdConsentSnapshot();
    const adsbygoogleQueue = (window.adsbygoogle = window.adsbygoogle || []);
    // Enforce non-personalized ads unless a certified CMP / TCF signal explicitly authorizes ad personalization
    adsbygoogleQueue.requestNonPersonalizedAds = adConsent.adPersonalizationGranted ? 0 : 1;

    try {
      adsbygoogleQueue.push({});
      initializedRef.current = true;
    } catch {
      // AdSense queue push errors must never break article reading UX
    }
  }, [canRender]);

  // Reserve ZERO layout height and inject ZERO placeholder boxes while ads are disabled/unconfigured
  if (!canRender) {
    return null;
  }

  const slotLayout = SLOT_STYLE_BY_PLACEMENT[placement];

  return (
    <aside
      aria-label="Advertisement"
      className={`my-6 w-full border border-gray-200 bg-slate-50/70 rounded-xs p-3 text-center ${className}`}
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-gray-500 mb-2 select-none">
        Advertisement
      </p>
      <div className={`w-full overflow-hidden flex items-center justify-center ${slotLayout.containerClass}`}>
        <ins
          className="adsbygoogle block w-full"
          style={{ display: "block" }}
          data-ad-client={resolvedClientId}
          data-ad-slot={resolvedSlotId}
          data-ad-format={slotLayout.adFormat}
          data-full-width-responsive={slotLayout.fullWidthResponsive}
        />
      </div>
    </aside>
  );
}
