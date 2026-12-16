"use client";

import { useState } from "react";
import { stripHtmlToPlainText } from "@/lib/editorialTools";
import { validateCanonicalOverride } from "@/lib/seo";
import { validateImageUrlInput } from "@/lib/urlSafety";

interface ArticleSeoPanelProps {
  title: string;
  slug: string;
  summary: string;
  content: string;
  featuredImageUrl: string;
  seoTitle: string;
  onSeoTitleChange: (val: string) => void;
  seoDescription: string;
  onSeoDescriptionChange: (val: string) => void;
  canonicalUrl: string;
  onCanonicalUrlChange: (val: string) => void;
  ogTitle: string;
  onOgTitleChange: (val: string) => void;
  ogDescription: string;
  onOgDescriptionChange: (val: string) => void;
  ogImageUrl: string;
  onOgImageUrlChange: (val: string) => void;
  validationErrors?: Record<string, string[]>;
}

export default function ArticleSeoPanel({
  title,
  slug,
  summary,
  content,
  featuredImageUrl,
  seoTitle,
  onSeoTitleChange,
  seoDescription,
  onSeoDescriptionChange,
  canonicalUrl,
  onCanonicalUrlChange,
  ogTitle,
  onOgTitleChange,
  ogDescription,
  onOgDescriptionChange,
  ogImageUrl,
  onOgImageUrlChange,
  validationErrors = {},
}: ArticleSeoPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const plainFallback = stripHtmlToPlainText(content).slice(0, 160);
  const effectiveSeoTitle = (seoTitle.trim() || title.trim() || "Article Headline").slice(0, 120);
  const effectiveSeoDescription =
    seoDescription.trim() || summary.trim() || plainFallback || "Article summary will appear here.";
  const defaultCanonical = `https://www.govcorpnews.com/article/${slug.trim() || "article-slug"}`;
  const canonicalCheck = validateCanonicalOverride(canonicalUrl);
  const ogImgCheck = ogImageUrl.trim() ? validateImageUrlInput(ogImageUrl) : { valid: true };
  const resolvedCanonicalPreview =
    canonicalUrl.trim() && canonicalCheck.valid && canonicalCheck.url
      ? canonicalCheck.url
      : defaultCanonical;

  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left bg-slate-50/70 hover:bg-slate-100/70 transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-navy">
              SEO Settings (Optional)
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
              Automatic SEO enabled
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Search titles, summaries, canonical links, and social tags are generated automatically.
          </p>
        </div>
        <svg
          className={`w-4 h-4 text-gray-500 shrink-0 transition-transform ${expanded ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {expanded && (
        <div className="p-5 border-t border-gray-200 space-y-5">
          {/* Google Search Preview */}
          <div className="p-3.5 rounded-lg bg-slate-50 border border-gray-200 space-y-1">
            <div className="text-[11px] font-semibold text-gray-500">
              Google Search Preview
            </div>
            <div className="text-xs text-emerald-700 truncate">
              {resolvedCanonicalPreview}
            </div>
            <div className="text-base font-medium text-[#1a0dab] leading-snug line-clamp-1">
              {effectiveSeoTitle} | GovCorp News
            </div>
            <div className="text-xs text-gray-600 leading-relaxed line-clamp-2">
              {effectiveSeoDescription}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-gray-700">
                  Optional Google Search Title
                </label>
                <span className="text-[11px] text-gray-400">
                  {effectiveSeoTitle.length} chars
                </span>
              </div>
              <input
                type="text"
                maxLength={120}
                value={seoTitle}
                onChange={(e) => onSeoTitleChange(e.target.value)}
                placeholder={title || "Uses article headline automatically"}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
              />
              {validationErrors.seoTitle && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.seoTitle[0]}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-gray-700">
                  Optional Google Search Description
                </label>
                <span className="text-[11px] text-gray-400">
                  {effectiveSeoDescription.length} chars
                </span>
              </div>
              <textarea
                rows={2}
                maxLength={320}
                value={seoDescription}
                onChange={(e) => onSeoDescriptionChange(e.target.value)}
                placeholder={summary || "Uses article summary automatically"}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
              />
              {validationErrors.seoDescription && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.seoDescription[0]}</p>
              )}
            </div>
          </div>

          {/* Nested Collapsed Advanced Settings */}
          <div className="pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className="text-xs font-semibold text-navy hover:text-saffron inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{showAdvanced ? "Hide Advanced Settings" : "Advanced Settings"}</span>
              <svg
                className={`w-3.5 h-3.5 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showAdvanced && (
              <div className="mt-3 pt-3 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Canonical URL Override
                  </label>
                  <input
                    type="url"
                    value={canonicalUrl}
                    onChange={(e) => onCanonicalUrlChange(e.target.value)}
                    placeholder={defaultCanonical}
                    className="w-full px-3 py-1.5 text-xs font-mono border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
                  />
                  {canonicalUrl.trim() && !canonicalCheck.valid && (
                    <p className="mt-1 text-[11px] text-red-600">{canonicalCheck.error}</p>
                  )}
                  {validationErrors.canonicalUrl && (
                    <p className="mt-1 text-xs text-red-600">{validationErrors.canonicalUrl[0]}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Social Share Image URL
                  </label>
                  <input
                    type="url"
                    value={ogImageUrl}
                    onChange={(e) => onOgImageUrlChange(e.target.value)}
                    placeholder={featuredImageUrl || "Uses featured image automatically"}
                    className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
                  />
                  {ogImageUrl.trim() && !ogImgCheck.valid && (
                    <p className="mt-1 text-[11px] text-red-600">
                      Invalid or unsafe image URL.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Social Share Title
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={ogTitle}
                    onChange={(e) => onOgTitleChange(e.target.value)}
                    placeholder={effectiveSeoTitle}
                    className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Social Share Description
                  </label>
                  <input
                    type="text"
                    maxLength={320}
                    value={ogDescription}
                    onChange={(e) => onOgDescriptionChange(e.target.value)}
                    placeholder={effectiveSeoDescription}
                    className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
