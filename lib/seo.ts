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
export const DEFAULT_SITE_TITLE = "GovCorp News — India's PSU & Corporate News Network";
export const DEFAULT_SITE_DESCRIPTION =
  "Independent reporting, in-depth analysis, and exclusive insights on India's public sector undertakings (PSUs), central public enterprises, corporate governance, and government policy.";

export const DEFAULT_OG_IMAGE = "/logo.png";

export const OFFICIAL_LINKEDIN_URL = "https://www.linkedin.com/company/govcorpnews/";
export const OFFICIAL_EMAIL = "news@govcorpnews.com";

export const SOCIAL_LINKS = [OFFICIAL_LINKEDIN_URL];

export const EDITORIAL_CONTACT = {
  email: OFFICIAL_EMAIL,
};

export function getOrganizationNode(baseUrl: string) {
  return {
    "@type": "NewsMediaOrganization",
    "@id": `${baseUrl}/#organization`,
    name: SITE_NAME,
    url: `${baseUrl}/`,
    logo: {
      "@type": "ImageObject",
      url: getAbsoluteUrl("/logo.png"),
      width: 600,
      height: 60,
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
    publishingPrinciples: `${baseUrl}/about-us`,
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
