/**
 * Global SEO & Site Constants and Utility Functions
 */

export const CANONICAL_PRODUCTION_URL = "https://www.govcorpnews.com";

export function getBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl && !envUrl.includes("localhost") && !envUrl.includes("127.0.0.1")) {
    return envUrl.replace(/\/$/, "");
  }
  if (process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production") {
    return CANONICAL_PRODUCTION_URL;
  }
  if (envUrl) {
    return envUrl.replace(/\/$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return CANONICAL_PRODUCTION_URL;
}

export function getAbsoluteUrl(path: string): string {
  const base = getBaseUrl();
  if (!path) return base;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath}`;
}

export const SITE_NAME = "GovCorp News";
export const SITE_TAGLINE = "India's PSU & Corporate News Network";
export const DEFAULT_SITE_TITLE =
  "GovCorp News — PSU News India, Corporate & Government Policy";
export const DEFAULT_SITE_DESCRIPTION =
  "GovCorp News delivers authoritative PSU news in India, public sector updates, PSU appointments, government policy news, and corporate developments.";

export const DEFAULT_OG_IMAGE = "/logo.png";
export const DEFAULT_OG_IMAGE_WIDTH = 540;
export const DEFAULT_OG_IMAGE_HEIGHT = 195;

export const OFFICIAL_LINKEDIN_URL = "https://www.linkedin.com/company/govcorpnews/";
export const OFFICIAL_X_URL = "https://x.com/GovCorpNews";
export const OFFICIAL_WHATSAPP_CHANNEL_URL =
  "https://whatsapp.com/channel/0029Vb8yuw7D38CTFJe1VA3J";
export const OFFICIAL_EMAIL = "news@govcorpnews.com";

export const SOCIAL_LINKS = [
  OFFICIAL_LINKEDIN_URL,
  OFFICIAL_X_URL,
  OFFICIAL_WHATSAPP_CHANNEL_URL,
];

export const EDITORIAL_CONTACT = {
  email: OFFICIAL_EMAIL,
};

export function getOrganizationNode(baseUrl: string) {
  return {
    "@type": "NewsMediaOrganization",
    "@id": `${baseUrl}/#organization`,
    name: SITE_NAME,
    alternateName: ["GovCorpNews", "Gov Corp News"],
    url: `${baseUrl}/`,
    logo: {
      "@type": "ImageObject",
      url: getAbsoluteUrl("/logo.png"),
      width: DEFAULT_OG_IMAGE_WIDTH,
      height: DEFAULT_OG_IMAGE_HEIGHT,
    },
    description: DEFAULT_SITE_DESCRIPTION,
    sameAs: SOCIAL_LINKS,
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "editorial",
        email: OFFICIAL_EMAIL,
        url: `${baseUrl}/contact-us`,
        areaServed: "IN",
        availableLanguage: ["English", "Hindi"],
      },
    ],
    publishingPrinciples: `${baseUrl}/editorial-policy`,
    correctionsPolicy: `${baseUrl}/corrections-policy`,
  };
}

/**
 * Generates Schema.org Organization and WebSite graph for the homepage
 */
export function getHomeStructuredData() {
  const baseUrl = getBaseUrl();
  const orgId = `${baseUrl}/#organization`;
  const websiteId = `${baseUrl}/#website`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      getOrganizationNode(baseUrl),
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: `${baseUrl}/`,
        name: SITE_NAME,
        alternateName: ["GovCorpNews", "Gov Corp News"],
        description: DEFAULT_SITE_DESCRIPTION,
        publisher: {
          "@id": orgId,
        },
        inLanguage: ["en-IN", "hi-IN"],
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${baseUrl}/search?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export interface BreadcrumbEntry {
  name: string;
  path: string;
}

export function buildBreadcrumbList(baseUrl: string, idUrl: string, items: BreadcrumbEntry[]) {
  return {
    "@type": "BreadcrumbList",
    "@id": `${idUrl}#breadcrumb`,
    itemListElement: items.map((entry, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: entry.name,
      item: entry.path === "/" ? `${baseUrl}/` : getAbsoluteUrl(entry.path),
    })),
  };
}

export function getAboutPageStructuredData() {
  const baseUrl = getBaseUrl();
  const pageUrl = `${baseUrl}/about-us`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      getOrganizationNode(baseUrl),
      {
        "@type": "AboutPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: "About Us | GovCorp News",
        description:
          "Learn about GovCorp News, a digital news platform covering India's PSUs, government institutions, corporate sector and industrial developments.",
        isPartOf: { "@id": `${baseUrl}/#website` },
        about: { "@id": `${baseUrl}/#organization` },
        mainEntity: { "@id": `${baseUrl}/#organization` },
        inLanguage: "en-IN",
      },
      buildBreadcrumbList(baseUrl, pageUrl, [
        { name: "Home", path: "/" },
        { name: "About Us", path: "/about-us" },
      ]),
    ],
  };
}

export function getContactPageStructuredData() {
  const baseUrl = getBaseUrl();
  const pageUrl = `${baseUrl}/contact-us`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      getOrganizationNode(baseUrl),
      {
        "@type": "ContactPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: "Contact Us | GovCorp News",
        description:
          "Contact GovCorp News for press releases, editorial submissions, corporate communications, advertising, partnerships and reader feedback.",
        isPartOf: { "@id": `${baseUrl}/#website` },
        mainEntity: { "@id": `${baseUrl}/#organization` },
        inLanguage: "en-IN",
      },
      buildBreadcrumbList(baseUrl, pageUrl, [
        { name: "Home", path: "/" },
        { name: "Contact Us", path: "/contact-us" },
      ]),
    ],
  };
}

export function getLegalPageStructuredData(options: {
  path: string;
  name: string;
  description: string;
  dateModified: string;
}) {
  const baseUrl = getBaseUrl();
  const pageUrl = getAbsoluteUrl(options.path);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `${options.name} | GovCorp News`,
        description: options.description,
        dateModified: options.dateModified,
        isPartOf: { "@id": `${baseUrl}/#website` },
        publisher: { "@id": `${baseUrl}/#organization` },
        inLanguage: "en-IN",
      },
      buildBreadcrumbList(baseUrl, pageUrl, [
        { name: "Home", path: "/" },
        { name: options.name, path: options.path },
      ]),
    ],
  };
}

/**
 * Returns canonical URL for a category, resolving subcategories to /parent/sub
 */
export function getCategoryCanonicalPath(category: {
  slug: string;
  parent?: { slug: string } | null;
  parentId?: string | null;
}): string {
  if (category.parent?.slug) {
    return `/${category.parent.slug}/${category.slug}`;
  }
  return `/${category.slug}`;
}

/**
 * Safely serializes JSON-LD payloads for inline `<script type="application/ld+json">`
 * tags, neutralizing `</script>` breakouts and Unicode line separators.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Generates high-resolution 16:9, 4:3, and 1:1 image URLs for Google News & Discover
 * when hosted on Cloudinary; otherwise returns the verified absolute URL.
 */
export function getNewsArticleImageVariants(absoluteImageUrl: string): string[] {
  if (!absoluteImageUrl) return [getAbsoluteUrl(DEFAULT_OG_IMAGE)];

  if (
    absoluteImageUrl.startsWith("https://res.cloudinary.com/") &&
    absoluteImageUrl.includes("/image/upload/")
  ) {
    const v16x9 = absoluteImageUrl.replace(
      "/image/upload/",
      "/image/upload/c_lfill,g_auto,w_1600,h_900,f_auto,q_auto/"
    );
    const v4x3 = absoluteImageUrl.replace(
      "/image/upload/",
      "/image/upload/c_lfill,g_auto,w_1200,h_900,f_auto,q_auto/"
    );
    const v1x1 = absoluteImageUrl.replace(
      "/image/upload/",
      "/image/upload/c_lfill,g_auto,w_1200,h_1200,f_auto,q_auto/"
    );
    return Array.from(new Set([absoluteImageUrl, v16x9, v4x3, v1x1]));
  }

  return [absoluteImageUrl];
}

/**
 * Validates optional editor-supplied canonical override URLs.
 * Allows relative `/article/...` paths (normalized to production origin) or public `https://` URLs.
 */
export function validateCanonicalOverride(rawUrl: string | null | undefined): {
  valid: boolean;
  url?: string;
  error?: string;
} {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return { valid: true, url: "" };

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    if (trimmed.includes("..") || /[\s<>"'`]/.test(trimmed)) {
      return { valid: false, error: "Canonical path contains invalid characters." };
    }
    return { valid: true, url: getAbsoluteUrl(trimmed) };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Canonical URL must be a valid https:// URL or /path." };
  }

  if (parsed.protocol !== "https:") {
    return { valid: false, error: "Canonical override URL must use https://." };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return { valid: false, error: "Internal or localhost URLs are not allowed as canonical URLs." };
  }

  return { valid: true, url: parsed.toString() };
}
