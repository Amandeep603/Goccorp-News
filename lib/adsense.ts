import { isLocalDevelopmentHost } from "@/lib/analytics";

export type AdPlacementType =
  | "home-feed"
  | "in-article"
  | "article-sidebar"
  | "category";

const ADSENSE_CLIENT_REGEX = /^ca-pub-\d{16}$/;
const ADSENSE_SLOT_REGEX = /^\d{6,20}$/;
const PLACEHOLDER_CLIENT_REGEX = /^ca-pub-0{16}$/;

const EXCLUDED_AD_PREFIXES = [
  "/admin",
  "/api",
  "/search",
  "/404",
  "/404-not-found",
  "/__not-found",
];

export function isValidAdSenseClientId(clientId: string | null | undefined): boolean {
  if (!clientId) return false;
  const trimmed = clientId.trim();
  if (!ADSENSE_CLIENT_REGEX.test(trimmed)) return false;
  if (PLACEHOLDER_CLIENT_REGEX.test(trimmed)) return false;
  return true;
}

export function extractPublisherId(clientId: string | null | undefined): string | null {
  if (!isValidAdSenseClientId(clientId)) return null;
  return clientId!.trim().replace(/^ca-/, "");
}

export function isValidAdSlotId(slotId: string | null | undefined): boolean {
  if (!slotId) return false;
  const trimmed = slotId.trim();
  if (!ADSENSE_SLOT_REGEX.test(trimmed)) return false;
  if (/^0+$/.test(trimmed)) return false;
  return true;
}

export function isExcludedAdPath(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  const normalized = pathname.trim().toLowerCase();
  if (!normalized) return true;
  return EXCLUDED_AD_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

export function shouldExposeAdSenseVerificationMeta(clientId: string | null | undefined): boolean {
  return isValidAdSenseClientId(clientId);
}

export function shouldLoadAdSenseScript(params: {
  clientId: string | null | undefined;
  adsEnabled: boolean;
  verificationScriptEnabled: boolean;
  pathname: string | null | undefined;
  hostname: string | null | undefined;
  nodeEnv: string | undefined;
}): boolean {
  if (!isValidAdSenseClientId(params.clientId)) return false;
  if (!params.adsEnabled && !params.verificationScriptEnabled) return false;
  if (params.nodeEnv !== "production") return false;
  if (isExcludedAdPath(params.pathname)) return false;
  if (isLocalDevelopmentHost(params.hostname)) return false;
  return true;
}

export function shouldRenderAdSlot(params: {
  clientId: string | null | undefined;
  slotId: string | null | undefined;
  adsEnabled: boolean;
  pathname: string | null | undefined;
  hostname: string | null | undefined;
  nodeEnv: string | undefined;
  isSponsoredContent?: boolean;
}): boolean {
  if (!params.adsEnabled) return false;
  if (params.isSponsoredContent) return false;
  if (!isValidAdSenseClientId(params.clientId)) return false;
  if (!isValidAdSlotId(params.slotId)) return false;
  if (params.nodeEnv !== "production") return false;
  if (isExcludedAdPath(params.pathname)) return false;
  if (isLocalDevelopmentHost(params.hostname)) return false;
  return true;
}

/**
 * Generates a valid IAB ads.txt body ONLY when a genuine AdSense publisher ID is configured.
 * Returns null when unconfigured or containing placeholder zeroes so fake records are never served.
 */
export function buildAdsTxtContent(
  clientId: string | null | undefined,
  customAdsTxtLine?: string | null
): string | null {
  const pubId = extractPublisherId(clientId);
  const trimmedCustom = customAdsTxtLine?.trim() || "";

  if (trimmedCustom) {
    if (/0{12,}|XXXX|example/i.test(trimmedCustom)) {
      return null;
    }
    const validLine = /^[^,\s]+,\s*pub-\d{16},\s*(DIRECT|RESELLER)(?:,\s*[a-zA-Z0-9]+)?$/i.test(
      trimmedCustom
    );
    if (validLine) {
      return `# Authorized Digital Sellers for GovCorp News\n${trimmedCustom}\n`;
    }
    return null;
  }

  if (!pubId) return null;
  return `# Authorized Digital Sellers for GovCorp News\ngoogle.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`;
}

export function getPublicAdSenseConfig() {
  const clientId = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID || "").trim();
  const adsEnabled = process.env.NEXT_PUBLIC_ADSENSE_ENABLED === "true";
  const verificationScriptEnabled =
    process.env.NEXT_PUBLIC_ADSENSE_VERIFICATION_SCRIPT === "true";
  const cmpEnabled = process.env.NEXT_PUBLIC_GOOGLE_CMP_ENABLED === "true";

  return {
    clientId,
    adsEnabled,
    verificationScriptEnabled,
    cmpEnabled,
    slots: {
      homeFeed: (process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME_FEED || "").trim(),
      inArticle: (process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE || "").trim(),
      articleSidebar: (process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE_SIDEBAR || "").trim(),
      category: (process.env.NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY || "").trim(),
    },
  };
}
