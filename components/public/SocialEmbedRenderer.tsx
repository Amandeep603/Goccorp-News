"use client";

import { useEffect, useRef } from "react";
import {
  SocialPlatform,
  getYouTubeVideoId,
  getTwitterPostInfo,
  getInstagramPostInfo,
  getLinkedInPostInfo,
} from "@/lib/socialEmbed";
import { loadTwitterWidgets, loadInstagramEmbeds } from "@/lib/socialScriptLoader";

interface SocialEmbedRendererProps {
  platform: SocialPlatform;
  url: string;
}

export default function SocialEmbedRenderer({ platform, url }: SocialEmbedRendererProps) {
  const twitterContainerRef = useRef<HTMLDivElement>(null);
  const instagramContainerRef = useRef<HTMLDivElement>(null);

  // Initialize Twitter Tweet widget via twttr.widgets.load()
  useEffect(() => {
    if (platform !== "twitter") return;

    let isMounted = true;

    const renderTwitter = () => {
      if (window.twttr?.widgets?.load) {
        window.twttr.widgets.load(twitterContainerRef.current || undefined);
        return true;
      }
      if (window.twttr?.ready) {
        window.twttr.ready((twttr) => {
          if (isMounted) {
            twttr?.widgets?.load(twitterContainerRef.current || undefined);
          }
        });
        return true;
      }
      return false;
    };

    if (!renderTwitter()) {
      loadTwitterWidgets().then(() => {
        if (isMounted) renderTwitter();
      });

      const interval = setInterval(() => {
        if (renderTwitter()) {
          clearInterval(interval);
        }
      }, 250);

      const timer = setTimeout(() => clearInterval(interval), 5000);
      return () => {
        isMounted = false;
        clearInterval(interval);
        clearTimeout(timer);
      };
    }

    return () => {
      isMounted = false;
    };
  }, [platform, url]);

  // Initialize Instagram embed via window.instgrm.Embeds.process()
  useEffect(() => {
    if (platform !== "instagram") return;

    let isMounted = true;

    const processInstagram = () => {
      if (window.instgrm?.Embeds?.process) {
        window.instgrm.Embeds.process(instagramContainerRef.current || undefined);
        return true;
      }
      return false;
    };

    if (!processInstagram()) {
      loadInstagramEmbeds().then(() => {
        if (isMounted) processInstagram();
      });

      const interval = setInterval(() => {
        if (processInstagram()) {
          clearInterval(interval);
        }
      }, 250);

      const timer = setTimeout(() => clearInterval(interval), 5000);
      return () => {
        isMounted = false;
        clearInterval(interval);
        clearTimeout(timer);
      };
    }

    return () => {
      isMounted = false;
    };
  }, [platform, url]);

  // ===================== 1. YOUTUBE EMBED =====================
  if (platform === "youtube") {
    const videoId = getYouTubeVideoId(url);
    if (!videoId) {
      return <SocialFallbackCard platform="youtube" url={url} label="Watch on YouTube" />;
    }

    return (
      <div className="my-8 w-full max-w-3xl mx-auto not-prose">
        <div className="relative w-full aspect-video rounded-xl overflow-hidden shadow-lg bg-black border border-gray-200">
          <iframe
            src={`https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`}
            title="YouTube video player"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            loading="lazy"
            className="absolute inset-0 w-full h-full border-0"
          />
        </div>
      </div>
    );
  }

  // ===================== 2. X / TWITTER EMBED =====================
  if (platform === "twitter") {
    const twInfo = getTwitterPostInfo(url);
    const cleanUrl = twInfo ? twInfo.url : url;

    return (
      <div className="my-8 flex flex-col items-center justify-center w-full not-prose">
        <div
          ref={twitterContainerRef}
          className="w-full max-w-[550px] mx-auto min-h-[160px] flex items-center justify-center"
        >
          <blockquote
            className="twitter-tweet"
            data-dnt="true"
            data-theme="light"
            data-align="center"
          >
            <p lang="en" dir="ltr">
              Loading post from X...
            </p>
            &mdash; {twInfo?.user ? `@${twInfo.user}` : "Post"}{" "}
            <a href={cleanUrl} target="_blank" rel="noopener noreferrer">
              View on X (Twitter)
            </a>
          </blockquote>
        </div>
      </div>
    );
  }

  // ===================== 3. INSTAGRAM EMBED =====================
  if (platform === "instagram") {
    const igInfo = getInstagramPostInfo(url);
    if (!igInfo) {
      return <SocialFallbackCard platform="instagram" url={url} label="View on Instagram" />;
    }

    return (
      <div className="my-8 flex flex-col items-center justify-center w-full not-prose">
        <div
          ref={instagramContainerRef}
          className="w-full max-w-[540px] mx-auto flex items-center justify-center"
        >
          <blockquote
            className="instagram-media"
            data-instgrm-captioned
            data-instgrm-permalink={igInfo.url}
            data-instgrm-version="14"
            style={{
              background: "#FFF",
              border: "1px solid #e5e7eb",
              borderRadius: "12px",
              boxShadow: "0 1px 3px 0 rgba(0, 0, 0, 0.05)",
              margin: "1px auto",
              maxWidth: "540px",
              minWidth: "min(326px, 100%)",
              padding: 0,
              width: "100%",
            }}
          >
            <div className="p-4 text-center">
              <a
                href={igInfo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-navy hover:underline text-sm font-medium"
              >
                View this post on Instagram
              </a>
            </div>
          </blockquote>
        </div>
      </div>
    );
  }

  // ===================== 4. LINKEDIN EMBED =====================
  if (platform === "linkedin") {
    const liInfo = getLinkedInPostInfo(url);
    if (!liInfo || !liInfo.embedUrl) {
      return <SocialFallbackCard platform="linkedin" url={url} label="View on LinkedIn" />;
    }

    return (
      <div className="my-8 flex flex-col items-center justify-center w-full not-prose">
        <div className="w-full max-w-[540px] mx-auto overflow-hidden rounded-xl border border-gray-200 shadow-md bg-white min-h-[560px]">
          <iframe
            src={liInfo.embedUrl}
            height="580"
            width="100%"
            frameBorder="0"
            allowFullScreen={true}
            title="Embedded LinkedIn Post"
            loading="lazy"
            className="w-full border-0"
          />
        </div>
      </div>
    );
  }

  return <SocialFallbackCard platform={platform} url={url} label={`View on ${platform}`} />;
}

/**
 * Fallback card only shown when an embed cannot load
 */
function SocialFallbackCard({
  platform,
  url,
  label,
}: {
  platform: string;
  url: string;
  label: string;
}) {
  return (
    <div className="my-6 p-4 rounded-xl border border-gray-200 bg-gray-50 text-center not-prose max-w-lg mx-auto">
      <p className="text-xs text-gray-600 mb-2">
        {platform.toUpperCase()} post could not be loaded directly.
      </p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-navy hover:bg-navy/90 rounded-lg shadow-xs transition-colors"
      >
        <span>{label}</span>
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
          />
        </svg>
      </a>
    </div>
  );
}
