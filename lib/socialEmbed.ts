/**
 * Social Media Embed Utility for GovCorp News
 * Supports: YouTube, X (Twitter), Instagram, and LinkedIn
 */

export type SocialPlatform = "youtube" | "twitter" | "instagram" | "linkedin";

export interface SocialEmbedInfo {
  platform: SocialPlatform;
  url: string;
  embedUrl: string;
  id?: string;
  user?: string;
  displayTitle: string;
}

export interface ValidationResult {
  valid: boolean;
  info?: SocialEmbedInfo;
  error?: string;
}

/**
 * Extract YouTube Video ID from various URL formats:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://m.youtube.com/watch?v=VIDEO_ID
 */
export function getYouTubeVideoId(rawUrl: string): string | null {
  try {
    const trimmed = rawUrl.trim();
    const match = trimmed.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/i
    );
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Extract X / Twitter Post Info:
 * - https://twitter.com/{user}/status/{id}
 * - https://x.com/{user}/status/{id}
 */
export function getTwitterPostInfo(
  rawUrl: string
): { user: string; id: string; url: string; embedUrl: string } | null {
  try {
    const trimmed = rawUrl.trim();
    const match = trimmed.match(
      /^https?:\/\/(?:www\.)?(?:twitter|x)\.com\/([a-zA-Z0-9_]{1,30})\/status\/(\d+)/i
    );
    if (!match) return null;
    const user = match[1];
    const id = match[2];
    const canonicalUrl = `https://x.com/${user}/status/${id}`;
    return {
      user,
      id,
      url: canonicalUrl,
      embedUrl: canonicalUrl,
    };
  } catch {
    return null;
  }
}

/**
 * Extract Instagram Post/Reel Info:
 * - https://www.instagram.com/p/{shortcode}/
 * - https://www.instagram.com/reel/{shortcode}/
 * - https://www.instagram.com/tv/{shortcode}/
 */
export function getInstagramPostInfo(
  rawUrl: string
): { shortcode: string; type: "p" | "reel" | "tv"; url: string; embedUrl: string } | null {
  try {
    const trimmed = rawUrl.trim();
    const match = trimmed.match(
      /^https?:\/\/(?:www\.)?instagram\.com\/(p|reel|tv)\/([a-zA-Z0-9_-]+)/i
    );
    if (!match) return null;
    const type = match[1].toLowerCase() as "p" | "reel" | "tv";
    const shortcode = match[2];
    const canonicalUrl = `https://www.instagram.com/${type}/${shortcode}/`;
    return {
      type,
      shortcode,
      url: canonicalUrl,
      embedUrl: `https://www.instagram.com/${type}/${shortcode}/embed/captioned/`,
    };
  } catch {
    return null;
  }
}

/**
 * Extract LinkedIn Post Info:
 * - https://www.linkedin.com/feed/update/urn:li:activity:{id}/
 * - https://www.linkedin.com/feed/update/urn:li:share:{id}/
 * - https://www.linkedin.com/posts/...-activity-{id}-...
 * - https://www.linkedin.com/embed/feed/update/...
 */
export function getLinkedInPostInfo(
  rawUrl: string
): { urn?: string; url: string; embedUrl: string } | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed.toLowerCase().includes("linkedin.com")) return null;

    // Already an embed URL
    if (trimmed.includes("linkedin.com/embed/feed/update/")) {
      return { url: trimmed, embedUrl: trimmed };
    }

    // URN format (activity or share)
    const urnMatch = trimmed.match(/urn:li:(activity|share|ugcPost):(\d+)/i);
    if (urnMatch) {
      const type = urnMatch[1].toLowerCase();
      const id = urnMatch[2];
      const urn = type === "share" ? `urn:li:share:${id}` : `urn:li:activity:${id}`;
      return {
        urn,
        url: trimmed,
        embedUrl: `https://www.linkedin.com/embed/feed/update/${urn}`,
      };
    }

    // Activity ID format in post slug (activity-7288494943920197632)
    const activityMatch = trimmed.match(/activity[_-](\d+)/i);
    if (activityMatch) {
      const urn = `urn:li:activity:${activityMatch[1]}`;
      return {
        urn,
        url: trimmed,
        embedUrl: `https://www.linkedin.com/embed/feed/update/${urn}`,
      };
    }

    // Standard LinkedIn post or update
    if (trimmed.match(/linkedin\.com\/(?:posts|feed\/update)/i)) {
      return {
        url: trimmed,
        embedUrl: trimmed,
      };
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Validate and categorize a social media URL
 */
export function validateSocialUrl(input: string): ValidationResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { valid: false, error: "Please paste a social media link." };
  }

  // YouTube Check
  const ytId = getYouTubeVideoId(trimmed);
  if (ytId) {
    return {
      valid: true,
      info: {
        platform: "youtube",
        url: `https://www.youtube.com/watch?v=${ytId}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
        id: ytId,
        displayTitle: "YouTube Video",
      },
    };
  }

  // Twitter / X Check
  const twInfo = getTwitterPostInfo(trimmed);
  if (twInfo) {
    return {
      valid: true,
      info: {
        platform: "twitter",
        url: twInfo.url,
        embedUrl: twInfo.embedUrl,
        id: twInfo.id,
        user: twInfo.user,
        displayTitle: `X (Twitter) Post by @${twInfo.user}`,
      },
    };
  }

  // Instagram Check
  const igInfo = getInstagramPostInfo(trimmed);
  if (igInfo) {
    const isReel = igInfo.type === "reel";
    return {
      valid: true,
      info: {
        platform: "instagram",
        url: igInfo.url,
        embedUrl: igInfo.embedUrl,
        id: igInfo.shortcode,
        displayTitle: isReel ? "Instagram Reel" : "Instagram Post",
      },
    };
  }

  // LinkedIn Check
  const liInfo = getLinkedInPostInfo(trimmed);
  if (liInfo) {
    return {
      valid: true,
      info: {
        platform: "linkedin",
        url: liInfo.url,
        embedUrl: liInfo.embedUrl,
        displayTitle: "LinkedIn Post",
      },
    };
  }

  return {
    valid: false,
    error:
      "Invalid link. Please provide a valid URL from YouTube (video/shorts), X/Twitter (post), Instagram (post/reel), or LinkedIn.",
  };
}
