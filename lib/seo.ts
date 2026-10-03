/**
 * Global SEO & Site Constants and Utility Functions
 */

export function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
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
export const DEFAULT_SITE_TITLE = "GovCorp News — India's PSU & Corporate News Network";
export const DEFAULT_SITE_DESCRIPTION =
  "Independent reporting, in-depth analysis, and exclusive insights on India's public sector undertakings (PSUs), central public enterprises, corporate governance, and government policy.";

export const DEFAULT_OG_IMAGE = "/logo.png";

export const SOCIAL_LINKS = [
  "https://twitter.com/govcorpnews",
  "https://www.linkedin.com/company/govcorpnews",
  "https://www.facebook.com/govcorpnews",
  "https://www.youtube.com/@govcorpnews",
];

export const EDITORIAL_CONTACT = {
  email: "editorial@govcorpnews.com",
  phone: "+91-11-23380000",
};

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
      {
        "@type": "NewsMediaOrganization",
        "@id": orgId,
        name: SITE_NAME,
        legalName: "GovCorp News Network",
        url: baseUrl,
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
            telephone: EDITORIAL_CONTACT.phone,
            contactType: "newsroom",
            email: EDITORIAL_CONTACT.email,
            areaServed: "IN",
            availableLanguage: ["English", "Hindi"],
          },
        ],
        publishingPrinciples: `${baseUrl}/about`,
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: baseUrl,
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
