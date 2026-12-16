"use client";

import React, { useMemo } from "react";
import SocialEmbedRenderer from "./SocialEmbedRenderer";
import { SocialPlatform } from "@/lib/socialEmbed";

interface ArticleContentRendererProps {
  content: string;
  isHindi?: boolean;
}

type ContentSegment =
  | { type: "html"; content: string }
  | { type: "embed"; platform: SocialPlatform; url: string };

function wrapResponsiveTables(html: string): string {
  if (!html || !html.toLowerCase().includes("<table")) return html;
  return html.replace(
    /<table\b[\s\S]*?<\/table>/gi,
    (tableMatch) => `<div class="govcorp-table-scroll">${tableMatch}</div>`
  );
}

export default function ArticleContentRenderer({
  content,
  isHindi = false,
}: ArticleContentRendererProps) {
  // Parse content into alternating HTML and embed segments
  const segments = useMemo<ContentSegment[]>(() => {
    if (!content || !content.includes("data-social-embed")) {
      return [{ type: "html", content: content || "" }];
    }

    const result: ContentSegment[] = [];
    const startRegex = /<div\s+[^>]*data-social-embed[^>]*>/gi;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = startRegex.exec(content)) !== null) {
      const startIndex = match.index;
      const tagOpen = match[0];
      const platformMatch = tagOpen.match(/data-platform=["']([^"']+)["']/i);
      const urlMatch = tagOpen.match(/data-url=["']([^"']+)["']/i);

      // Preceding HTML content
      const textBefore = content.substring(lastIndex, startIndex);
      if (textBefore.trim()) {
        result.push({ type: "html", content: textBefore });
      }

      // Track depth to find matching </div>
      let searchPos = startIndex + tagOpen.length;
      let depth = 1;
      while (depth > 0 && searchPos < content.length) {
        const nextOpen = content.indexOf("<div", searchPos);
        const nextClose = content.indexOf("</div>", searchPos);

        if (nextClose === -1) {
          searchPos = content.length;
          break;
        }

        if (nextOpen !== -1 && nextOpen < nextClose) {
          depth++;
          searchPos = nextOpen + 4;
        } else {
          depth--;
          searchPos = nextClose + 6;
        }
      }

      const rawPlatform = platformMatch ? platformMatch[1].toLowerCase() : "youtube";
      const platform: SocialPlatform =
        rawPlatform === "twitter" ||
        rawPlatform === "instagram" ||
        rawPlatform === "linkedin"
          ? rawPlatform
          : "youtube";

      const url = urlMatch ? urlMatch[1] : "";

      if (url) {
        result.push({
          type: "embed",
          platform,
          url,
        });
      }

      lastIndex = searchPos;
      startRegex.lastIndex = searchPos;
    }

    // Remaining HTML content
    const textAfter = content.substring(lastIndex);
    if (textAfter.trim()) {
      result.push({ type: "html", content: textAfter });
    }

    return result.length > 0 ? result : [{ type: "html", content }];
  }, [content]);

  return (
    <div
      className={`prose prose-lg max-w-none font-sans text-gray-800 leading-relaxed space-y-4 ${
        isHindi ? "notranslate" : ""
      }`}
      translate={isHindi ? "no" : undefined}
    >
      {segments.map((seg, idx) => {
        if (seg.type === "embed") {
          return (
            <SocialEmbedRenderer
              key={`embed-${idx}-${seg.platform}-${seg.url}`}
              platform={seg.platform}
              url={seg.url}
            />
          );
        }

        return (
          <div
            key={`html-${idx}`}
            className="space-y-4 min-w-0"
            dangerouslySetInnerHTML={{ __html: wrapResponsiveTables(seg.content) }}
          />
        );
      })}
    </div>
  );
}
