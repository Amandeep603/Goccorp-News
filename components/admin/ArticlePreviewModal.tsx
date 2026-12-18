"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import ArticleView, { type ArticleData } from "@/components/public/ArticleView";

interface ArticlePreviewModalProps {
  open: boolean;
  onClose: () => void;
  articleId?: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  imageUrl?: string;
  status: string;
  scheduledDisplay?: string | null;
  authorName?: string;
  categoryName?: string;
  categorySlug?: string;
  companyName?: string;
  companySlug?: string;
  companySector?: string | null;
  tags: string[];
}

export default function ArticlePreviewModal(props: ArticlePreviewModalProps) {
  if (!props.open) return null;
  return <ArticlePreviewModalContent {...props} />;
}

function ArticlePreviewModalContent({
  onClose,
  articleId,
  title,
  slug,
  summary,
  content,
  imageUrl,
  status,
  scheduledDisplay,
  authorName,
  categoryName,
  categorySlug,
  companyName,
  companySlug,
  companySector,
  tags,
}: ArticlePreviewModalProps) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [creatingLink, setCreatingLink] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const previewArticle: ArticleData = {
    id: articleId || "live-preview",
    title: title.trim() || "Untitled Article Headline",
    slug: slug.trim() || "preview-article",
    summary: summary.trim() || null,
    content: content || "<p>Start writing article body content to preview...</p>",
    imageUrl: imageUrl?.trim() || null,
    publishedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    author: authorName ? { name: authorName } : null,
    category: categoryName
      ? { name: categoryName, slug: categorySlug || "news" }
      : { name: "News", slug: "news" },
    company: companyName
      ? {
          name: companyName,
          slug: companySlug || "company",
          sector: companySector || null,
        }
      : null,
    tags: tags.map((t, i) => ({ id: `tag-${i}`, name: t })),
  };

  const handleGenerateSharePreview = async () => {
    setCreatingLink(true);
    setShareError(null);
    try {
      const res = await fetch("/api/admin/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          articleId,
          title,
          slug,
          summary,
          content,
          imageUrl,
          status,
          scheduledDisplay,
          authorName,
          categoryName,
          categorySlug,
          companyName,
          companySlug,
          companySector,
          tags,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.previewUrl) {
        setShareError(data.error || "Failed to create expiring preview link.");
      } else {
        const fullUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}${data.previewUrl}`
            : data.previewUrl;
        setShareLink(fullUrl);
        window.open(data.previewUrl, "_blank", "noopener,noreferrer");
      }
    } catch {
      setShareError("Network error while creating preview link.");
    } finally {
      setCreatingLink(false);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-preview-modal-title"
      className="fixed inset-0 z-[80] bg-navy/75 backdrop-blur-xs flex flex-col font-sans"
    >
      {/* Top Preview Control Bar */}
      <div className="bg-navy text-white border-b border-white/15 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <span className="px-2 py-0.5 rounded bg-saffron text-white text-[10px] font-extrabold uppercase tracking-wider">
            Preview
          </span>
          <div>
            <h2 id="article-preview-modal-title" className="text-sm font-bold leading-tight">
              Live Article Preview ({status})
            </h2>
            <p className="text-[11px] text-white/75">
              Uses the exact public reader layout • Not publicly visible or indexed
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Desktop / Mobile Viewport Switcher */}
          <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                viewport === "desktop"
                  ? "bg-white text-navy"
                  : "text-white/80 hover:text-white"
              }`}
            >
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              className={`px-3 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                viewport === "mobile"
                  ? "bg-white text-navy"
                  : "text-white/80 hover:text-white"
              }`}
            >
              Mobile (390px)
            </button>
          </div>

          <button
            type="button"
            disabled={creatingLink}
            onClick={handleGenerateSharePreview}
            className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold border border-white/20 disabled:opacity-50 cursor-pointer"
          >
            {creatingLink ? "Creating Link..." : "Open Expiring Tab"}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-saffron hover:bg-saffron/90 text-white text-xs font-bold cursor-pointer"
          >
            Close Preview
          </button>
        </div>
      </div>

      {/* Optional Share Link / Error Banner */}
      {(shareLink || shareError) && (
        <div
          className={`px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 border-b ${
            shareError
              ? "bg-red-50 text-red-700 border-red-200"
              : "bg-blue-50 text-navy border-blue-200"
          }`}
        >
          {shareError ? (
            <span>{shareError}</span>
          ) : (
            <>
              <span className="truncate">
                Authorized 60-minute preview link:{" "}
                <strong className="font-mono">{shareLink}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  if (shareLink) {
                    void navigator.clipboard?.writeText(shareLink);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1800);
                  }
                }}
                className="px-2.5 py-1 rounded bg-navy text-white font-semibold shrink-0 cursor-pointer"
              >
                {copiedLink ? "Copied!" : "Copy Link"}
              </button>
            </>
          )}
        </div>
      )}

      {/* Preview Stage */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-200 flex justify-center">
        <div
          className={
            viewport === "mobile"
              ? "w-[390px] max-w-full bg-background rounded-2xl shadow-2xl border-4 border-navy/80 overflow-y-auto overflow-x-hidden h-fit"
              : "w-full max-w-5xl bg-background rounded-xl shadow-2xl border border-gray-300 overflow-hidden h-fit"
          }
        >
          <ArticleView
            article={previewArticle}
            relatedArticles={[]}
            lang="en"
            baseUrl="https://www.govcorpnews.com"
            isInitial={true}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}
