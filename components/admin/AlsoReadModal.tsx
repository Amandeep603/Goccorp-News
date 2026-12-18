"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ALSO_READ_LABEL_OPTIONS,
  normalizeAlsoReadLabel,
  type AlsoReadLabel,
} from "@/lib/editorialTools";
import { isInternalArticleOrSiteHref, validateSafeHref } from "@/lib/urlSafety";

export interface PublishedPickerArticle {
  id: string;
  title: string;
  slug: string;
  publishedAt?: string | null;
  category?: { name: string } | null;
}

interface AlsoReadModalProps {
  open: boolean;
  isEditingExisting?: boolean;
  initialValues?: {
    label?: string;
    title?: string;
    href?: string;
    openInNewTab?: boolean;
  };
  onClose: () => void;
  onConfirm: (values: {
    label: AlsoReadLabel;
    title: string;
    href: string;
    openInNewTab: boolean;
  }) => void;
  onRemove?: () => void;
}

export default function AlsoReadModal(props: AlsoReadModalProps) {
  if (!props.open) return null;
  return <AlsoReadModalContent {...props} />;
}

function AlsoReadModalContent({
  isEditingExisting = false,
  initialValues,
  onClose,
  onConfirm,
  onRemove,
}: AlsoReadModalProps) {
  const [label, setLabel] = useState<AlsoReadLabel>(() =>
    normalizeAlsoReadLabel(initialValues?.label)
  );
  const [title, setTitle] = useState(initialValues?.title || "");
  const [href, setHref] = useState(initialValues?.href || "");
  const [openInNewTab, setOpenInNewTab] = useState<boolean>(
    Boolean(initialValues?.openInNewTab)
  );
  const [newTabManuallySet, setNewTabManuallySet] = useState(isEditingExisting);
  const [error, setError] = useState("");

  // Published article search state
  const [searchQuery, setSearchQuery] = useState("");
  const [results, setResults] = useState<PublishedPickerArticle[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search?picker=1&limit=8&q=${encodeURIComponent(searchQuery.trim())}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setResults(Array.isArray(data.articles) ? data.articles : []);
        }
      } catch {
        // Ignore abort errors
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const handleSelectArticle = (article: PublishedPickerArticle) => {
    const canonicalHref = `/article/${article.slug}`;
    setTitle(article.title);
    setHref(canonicalHref);
    if (!newTabManuallySet) {
      setOpenInNewTab(false);
    }
    setError("");
  };

  const handleHrefChange = (val: string) => {
    setHref(val);
    setError("");
    if (!newTabManuallySet && val.trim()) {
      setOpenInNewTab(!isInternalArticleOrSiteHref(val));
    }
  };

  const handleSubmit = () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Please enter or select a display headline for this block.");
      return;
    }

    const hrefCheck = validateSafeHref(href);
    if (!hrefCheck.valid || !hrefCheck.url) {
      setError(hrefCheck.error || "Please enter a valid article URL.");
      return;
    }

    onConfirm({
      label,
      title: cleanTitle,
      href: hrefCheck.url,
      openInNewTab,
    });
    onClose();
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="also-read-modal-title"
    >
      <div className="bg-white rounded-xl shadow-2xl border border-gray-200 max-w-xl w-full overflow-hidden font-sans flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 bg-gray-50/70">
          <div>
            <h3 id="also-read-modal-title" className="text-sm sm:text-base font-bold text-navy">
              {isEditingExisting ? "Edit Related Article Block" : "Insert Related Article Block"}
            </h3>
            <p className="text-xs text-gray-500">
              Highlight another published GovCorp News report inside this story.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Also Read dialog"
            className="text-gray-400 hover:text-gray-700 p-1 rounded-md cursor-pointer"
          >
            &#10005;
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs sm:text-sm">
          {/* 1. Block Label */}
          <div>
            <span className="block text-xs font-semibold text-gray-700 mb-1.5">
              Block Label
            </span>
            <div className="grid grid-cols-3 gap-2">
              {ALSO_READ_LABEL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setLabel(opt.value)}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-bold tracking-wide transition-colors cursor-pointer ${
                    label === opt.value
                      ? "bg-navy text-white border-navy"
                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Search Published Articles */}
          <div>
            <label
              htmlFor="also-read-search"
              className="block text-xs font-semibold text-gray-700 mb-1"
            >
              Search Published GovCorp News Articles
            </label>
            <input
              id="also-read-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type headline keywords (e.g. ONGC, NTPC, Defence, Railway)..."
              className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none"
              autoFocus
            />
            <div className="mt-2 border border-gray-200 rounded-lg max-h-40 overflow-y-auto divide-y divide-gray-100 bg-gray-50/50">
              {loading ? (
                <p className="p-3 text-xs text-gray-500">Searching published articles...</p>
              ) : results.length === 0 ? (
                <p className="p-3 text-xs text-gray-500">
                  No matching published articles found. You can enter a headline and URL manually below.
                </p>
              ) : (
                results.map((art) => {
                  const selected = href === `/article/${art.slug}`;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => handleSelectArticle(art)}
                      className={`w-full text-left px-3 py-2 hover:bg-navy/5 transition-colors flex flex-col gap-0.5 cursor-pointer ${
                        selected ? "bg-navy/10" : ""
                      }`}
                    >
                      <span className="text-xs font-semibold text-navy line-clamp-1">
                        {art.title}
                      </span>
                      <span className="text-[11px] text-gray-500 flex items-center gap-2">
                        <span>{art.category?.name || "News"}</span>
                        <span>&bull;</span>
                        <span className="truncate font-mono">/article/{art.slug}</span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* 3. Editable Headline & URL */}
          <div className="space-y-3 pt-1 border-t border-gray-100">
            <div>
              <label
                htmlFor="also-read-headline"
                className="block text-xs font-semibold text-gray-700 mb-1"
              >
                Headline Display Text
              </label>
              <input
                id="also-read-headline"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError("");
                }}
                placeholder="Enter clickable headline text"
                className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="also-read-url"
                className="block text-xs font-semibold text-gray-700 mb-1"
              >
                Article URL
              </label>
              <input
                id="also-read-url"
                type="text"
                value={href}
                onChange={(e) => handleHrefChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="/article/example-slug or https://www.govcorpnews.com/..."
                className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none font-mono"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={openInNewTab}
                onChange={(e) => {
                  setNewTabManuallySet(true);
                  setOpenInNewTab(e.target.checked);
                }}
                className="rounded border-gray-300 text-navy focus:ring-navy"
              />
              <span>Open link in new tab</span>
            </label>
          </div>

          {/* Live Callout Preview */}
          {(title.trim() || href.trim()) && (
            <div className="pt-1">
              <span className="block text-[11px] font-semibold text-gray-500 mb-1">
                Preview
              </span>
              <div className="govcorp-also-read">
                <span className="govcorp-also-read-label">{label}</span>
                <span className="govcorp-also-read-link">
                  {title.trim() || "Article headline preview"}
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-gray-200 bg-gray-50 flex items-center justify-between gap-2">
          <div>
            {isEditingExisting && onRemove && (
              <button
                type="button"
                onClick={() => {
                  onRemove();
                  onClose();
                }}
                className="px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                Remove Block
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-navy hover:bg-navy/90 rounded-lg cursor-pointer"
            >
              {isEditingExisting ? "Update Block" : "Insert Block"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
