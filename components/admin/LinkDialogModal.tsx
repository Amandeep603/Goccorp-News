"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { isInternalArticleOrSiteHref, validateSafeHref } from "@/lib/urlSafety";
import type { PublishedPickerArticle } from "./AlsoReadModal";

interface LinkDialogModalProps {
  open: boolean;
  isEditingExisting: boolean;
  initialText: string;
  initialUrl: string;
  initialOpenInNewTab: boolean;
  onClose: () => void;
  onApply: (values: { text: string; url: string; openInNewTab: boolean }) => void;
  onRemove?: () => void;
}

export default function LinkDialogModal(props: LinkDialogModalProps) {
  if (!props.open) return null;
  return <LinkDialogModalContent {...props} />;
}

function LinkDialogModalContent({
  isEditingExisting,
  initialText,
  initialUrl,
  initialOpenInNewTab,
  onClose,
  onApply,
  onRemove,
}: LinkDialogModalProps) {
  const [text, setText] = useState(initialText);
  const [url, setUrl] = useState(initialUrl);
  const [openInNewTab, setOpenInNewTab] = useState<boolean>(initialOpenInNewTab);
  const [newTabManuallySet, setNewTabManuallySet] = useState(isEditingExisting);
  const [error, setError] = useState("");

  // Optional internal published article search
  const [showArticleSearch, setShowArticleSearch] = useState(false);
  const [articleQuery, setArticleQuery] = useState("");
  const [articleResults, setArticleResults] = useState<PublishedPickerArticle[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!showArticleSearch) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/search?picker=1&limit=6&q=${encodeURIComponent(articleQuery.trim())}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setArticleResults(Array.isArray(data.articles) ? data.articles : []);
        }
      } catch {
        // Ignore abort
      } finally {
        setSearching(false);
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [showArticleSearch, articleQuery]);

  const handleUrlChange = (val: string) => {
    setUrl(val);
    setError("");
    if (!newTabManuallySet && val.trim()) {
      setOpenInNewTab(!isInternalArticleOrSiteHref(val));
    }
  };

  const handleSelectArticle = (article: PublishedPickerArticle) => {
    const canonicalHref = `/article/${article.slug}`;
    setUrl(canonicalHref);
    if (!text.trim()) {
      setText(article.title);
    }
    if (!newTabManuallySet) {
      setOpenInNewTab(false);
    }
    setError("");
    setShowArticleSearch(false);
  };

  const safePreview = url.trim() ? validateSafeHref(url.trim()) : null;

  const handleSubmit = () => {
    const rawUrl = url.trim();
    if (!rawUrl) {
      if (isEditingExisting && onRemove) {
        onRemove();
        onClose();
        return;
      }
      setError("Please enter a destination URL.");
      return;
    }

    const check = validateSafeHref(rawUrl);
    if (!check.valid || !check.url) {
      setError(check.error || "Invalid or unsafe URL.");
      return;
    }

    onApply({
      text: text.trim() || check.url,
      url: check.url,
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
      aria-labelledby="link-dialog-title"
    >
      <div className="bg-white rounded-xl shadow-2xl border border-gray-200 max-w-lg w-full overflow-hidden font-sans flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 bg-gray-50/70">
          <div>
            <h3 id="link-dialog-title" className="text-sm sm:text-base font-bold text-navy">
              {isEditingExisting ? "Edit Hyperlink" : "Insert Hyperlink"}
            </h3>
            <p className="text-xs text-gray-500">
              Link selected text to an external webpage or published GovCorp News article (Ctrl+K).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close hyperlink dialog"
            className="text-gray-400 hover:text-gray-700 p-1 rounded-md cursor-pointer"
          >
            &#10005;
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-3.5 overflow-y-auto text-xs sm:text-sm">
          <div>
            <label
              htmlFor="editor-link-text"
              className="block text-xs font-semibold text-gray-700 mb-1"
            >
              Link Text
            </label>
            <input
              id="editor-link-text"
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Text to display"
              className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="editor-link-url"
                className="block text-xs font-semibold text-gray-700"
              >
                Destination URL
              </label>
              <button
                type="button"
                onClick={() => setShowArticleSearch((s) => !s)}
                className="text-[11px] font-semibold text-navy hover:text-saffron underline cursor-pointer"
              >
                {showArticleSearch ? "Hide article search" : "Search GovCorp articles"}
              </button>
            </div>
            <input
              id="editor-link-url"
              type="text"
              value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder="https://example.com or /article/story-slug"
              autoFocus
              className="w-full px-3 py-2 text-xs sm:text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy outline-none font-mono"
            />
          </div>

          {/* Search Published GovCorp News Articles */}
          {showArticleSearch && (
            <div className="p-3 rounded-lg bg-slate-50 border border-gray-200 space-y-2">
              <input
                type="text"
                value={articleQuery}
                onChange={(e) => setArticleQuery(e.target.value)}
                placeholder="Search published GovCorp articles by headline..."
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-gray-300 rounded-md focus:ring-1 focus:ring-navy outline-none"
              />
              <div className="max-h-36 overflow-y-auto divide-y divide-gray-200/70 bg-white border border-gray-200 rounded-md">
                {searching ? (
                  <p className="p-2.5 text-xs text-gray-500">Searching published articles...</p>
                ) : articleResults.length === 0 ? (
                  <p className="p-2.5 text-xs text-gray-500">No published articles match.</p>
                ) : (
                  articleResults.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => handleSelectArticle(art)}
                      className="w-full text-left px-2.5 py-1.5 hover:bg-navy/5 flex flex-col gap-0.5 cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-navy line-clamp-1">
                        {art.title}
                      </span>
                      <span className="text-[11px] text-gray-500 font-mono truncate">
                        /article/{art.slug}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Open in New Tab & Link Preview */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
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

            {safePreview?.valid && safePreview.url && (
              <a
                href={safePreview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-navy hover:text-saffron underline"
              >
                Open link &#8599;
              </a>
            )}
          </div>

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
                Remove Link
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
              {isEditingExisting ? "Update Link" : "Insert Link"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
