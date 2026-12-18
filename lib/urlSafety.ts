/**
 * Client- and server-safe URL validation helpers to prevent XSS (`javascript:`,
 * `data:text/html`) and SSRF-style private/internal network targets.
 */

const PRIVATE_IPV4_PATTERNS = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!lower) return true;

  if (
    lower === "localhost" ||
    lower === "localhost.localdomain" ||
    lower === "::1" ||
    lower === "::" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower.endsWith(".arpa") ||
    lower === "metadata.google.internal" ||
    lower.startsWith("fe80:") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd")
  ) {
    return true;
  }

  // Raw numeric IPv4 or shorthand integer hostnames
  if (/^\d+$/.test(lower)) return true;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(lower)) {
    return PRIVATE_IPV4_PATTERNS.some((rx) => rx.test(lower));
  }

  return false;
}

export interface UrlValidationResult {
  valid: boolean;
  url?: string;
  error?: string;
}

/**
 * Validates external or relative image URLs before saving/inserting in the editor.
 * Blocks `data:`, `javascript:`, `vbscript:`, private IPv4/IPv6 ranges, localhost,
 * metadata endpoints, and URLs with embedded credentials.
 */
export function validateImageUrlInput(rawUrl: string): UrlValidationResult {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) {
    return { valid: false, error: "Please enter an image URL." };
  }

  if (trimmed.length > 2000) {
    return { valid: false, error: "Image URL is too long." };
  }

  // Same-origin relative asset path (exclude protocol-relative `//`)
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    if (trimmed.includes("..") || /[\s<>"'`]/.test(trimmed)) {
      return { valid: false, error: "Relative image path contains invalid characters." };
    }
    return { valid: true, url: trimmed };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Please enter a valid URL starting with https:// or /." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      error: "Only HTTPS (or valid HTTP / site-relative) image URLs are allowed.",
    };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: "Image URLs must not contain embedded credentials." };
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    return { valid: false, error: "Custom ports are not permitted in external image URLs." };
  }

  if (isBlockedHostname(parsed.hostname)) {
    return {
      valid: false,
      error: "Localhost, internal, and private network image URLs are blocked for security.",
    };
  }

  return { valid: true, url: parsed.toString() };
}

/**
 * Returns true when an href points to an internal site path, fragment, or govcorpnews.com origin.
 */
export function isInternalArticleOrSiteHref(rawHref: string): boolean {
  const cleaned = (rawHref || "").replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!cleaned) return false;
  if (cleaned.startsWith("#")) return true;
  if (cleaned.startsWith("/") && !cleaned.startsWith("//")) return true;

  try {
    const parsed = new URL(cleaned);
    const host = parsed.hostname.toLowerCase();
    return host === "govcorpnews.com" || host === "www.govcorpnews.com";
  } catch {
    return false;
  }
}

/**
 * Validates editor hyperlink targets, rejecting script/data URIs and control-char obfuscation.
 */
export function validateSafeHref(rawHref: string): UrlValidationResult {
  const trimmed = (rawHref || "").replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!trimmed) {
    return { valid: false, error: "Please enter a link URL." };
  }

  if (trimmed.length > 2000) {
    return { valid: false, error: "Link URL is too long." };
  }

  if (trimmed.startsWith("#")) {
    return { valid: true, url: trimmed };
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    if (/[\s<>"'`]/.test(trimmed)) {
      return { valid: false, error: "Relative link contains invalid characters." };
    }
    return { valid: true, url: trimmed };
  }

  if (/^mailto:[^\s<>]+@[^\s<>]+$/i.test(trimmed)) {
    return { valid: true, url: trimmed };
  }

  const candidate =
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !trimmed.startsWith("//")
      ? `https://${trimmed}`
      : trimmed;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, error: "Please enter a valid URL." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      error: "Only https://, http://, mailto:, /relative, and #anchor links are allowed.",
    };
  }

  return { valid: true, url: parsed.toString() };
}
