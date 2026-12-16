/**
 * Lazy script loader for third-party social embed widgets (X/Twitter, Instagram).
 * Guarantees each script is only injected once per document lifecycle.
 */

declare global {
  interface Window {
    twttr?: {
      ready?: (callback: (twttr: NonNullable<Window["twttr"]>) => void) => void;
      widgets?: {
        load: (element?: HTMLElement | null) => void;
        createTweet?: (
          tweetId: string,
          targetEl: HTMLElement,
          options?: Record<string, unknown>
        ) => Promise<HTMLElement>;
      };
    };
    instgrm?: {
      Embeds?: {
        process: (element?: HTMLElement | null) => void;
      };
    };
  }
}

let twitterLoadPromise: Promise<void> | null = null;
let instagramLoadPromise: Promise<void> | null = null;

/**
 * Dynamically load Twitter widgets.js once
 */
export function loadTwitterWidgets(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();

  if (window.twttr?.widgets) {
    return Promise.resolve();
  }

  if (twitterLoadPromise) {
    return twitterLoadPromise;
  }

  twitterLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src*="platform.twitter.com/widgets.js"]');
    if (existing) {
      let checks = 0;
      const interval = setInterval(() => {
        checks++;
        if (window.twttr?.widgets || checks >= 10) {
          clearInterval(interval);
          resolve();
        }
      }, 100);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://platform.twitter.com/widgets.js";
    script.async = true;
    script.charset = "utf-8";
    script.onload = () => resolve();
    script.onerror = () => {
      console.warn("Failed to load Twitter widgets.js (may be blocked by ad-blocker or offline).");
      resolve(); // Resolve anyway so fallback renders smoothly
    };
    document.body.appendChild(script);
  });

  return twitterLoadPromise;
}

/**
 * Dynamically load Instagram embed.js once
 */
export function loadInstagramEmbeds(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();

  if (window.instgrm?.Embeds) {
    return Promise.resolve();
  }

  if (instagramLoadPromise) {
    return instagramLoadPromise;
  }

  instagramLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src*="instagram.com/embed.js"]');
    if (existing) {
      let checks = 0;
      const interval = setInterval(() => {
        checks++;
        if (window.instgrm?.Embeds || checks >= 10) {
          clearInterval(interval);
          resolve();
        }
      }, 100);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://www.instagram.com/embed.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      console.warn("Failed to load Instagram embed.js (may be blocked by ad-blocker or offline).");
      resolve();
    };
    document.body.appendChild(script);
  });

  return instagramLoadPromise;
}
