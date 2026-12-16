"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatUtcToIstParts } from "@/lib/scheduling";

export interface ArticleRow {
  id: string;
  title: string;
  slug: string;
  status: string;
  isFeatured: boolean;
  isTopStory?: boolean;
  topStoryOrder?: number;
  publishedAt: string | Date | null;
  scheduledPublishAt?: string | Date | null;
  publishError?: string | null;
  createdAt: string | Date;
  category?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  author?: {
    id: string;
    name: string;
  } | null;
  company?: {
    id: string;
    name: string;
  } | null;
}

interface ArticlesTableProps {
  initialArticles: ArticleRow[];
}

export default function ArticlesTable({ initialArticles }: ArticlesTableProps) {
  const router = useRouter();
  const [articles, setArticles] = useState<ArticleRow[]>(initialArticles);
  const [activeTab, setActiveTab] = useState<"all" | "published" | "scheduled" | "draft">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [articleToDelete, setArticleToDelete] = useState<ArticleRow | null>(null);
  const [articleToPublishNow, setArticleToPublishNow] = useState<ArticleRow | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onMouseDown = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenuId]);

  // Status Transition Handler
  const handleStatusChange = async (
    article: ArticleRow,
    targetStatus: "draft" | "published"
  ) => {
    setTogglingId(article.id);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/admin/articles/${article.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus }),
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setErrorMessage(data.error || "Failed to update article status.");
      } else {
        setArticles((prev) =>
          prev.map((a) =>
            a.id === article.id
              ? {
                  ...a,
                  status: data.status,
                  publishedAt: data.publishedAt ?? (data.status === "published" ? new Date() : null),
                  scheduledPublishAt: data.scheduledPublishAt ?? null,
                  publishError: null,
                }
              : a
          )
        );
        setArticleToPublishNow(null);
        router.refresh();
      }
    } catch {
      setErrorMessage("Something went wrong while updating article status.");
    } finally {
      setTogglingId(null);
    }
  };

  // Delete Article Handler
  const handleDeleteArticle = async () => {
    if (!articleToDelete) return;

    setDeletingId(articleToDelete.id);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/admin/articles/${articleToDelete.id}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        setErrorMessage(data.error || "Failed to delete article.");
      } else {
        setArticles((prev) => prev.filter((a) => a.id !== articleToDelete.id));
        setArticleToDelete(null);
        router.refresh();
      }
    } catch {
      setErrorMessage("Something went wrong while deleting the article.");
    } finally {
      setDeletingId(null);
    }
  };

  // Filtering
  const filteredArticles = articles.filter((article) => {
    const matchesTab =
      activeTab === "all"
        ? true
        : activeTab === "published"
          ? article.status === "published"
          : activeTab === "scheduled"
            ? article.status === "scheduled"
            : article.status === "draft";

    const matchesSearch =
      searchQuery.trim() === "" ||
      article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.category?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.author?.name.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesTab && matchesSearch;
  });

  const allCount = articles.length;
  const publishedCount = articles.filter((a) => a.status === "published").length;
  const scheduledCount = articles.filter((a) => a.status === "scheduled").length;
  const draftCount = articles.filter((a) => a.status === "draft").length;

  const formatIstDateTime = (date: string | Date | null | undefined) => {
    return formatUtcToIstParts(date).display;
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Error Message */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 shrink-0 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-500 hover:text-red-700 text-xs font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Controls Bar: Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-2xs">
        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-gray-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "all"
                ? "bg-white text-navy shadow-xs"
                : "text-gray-600 hover:text-navy"
            }`}
          >
            All ({allCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("published")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "published"
                ? "bg-white text-green shadow-xs"
                : "text-gray-600 hover:text-green"
            }`}
          >
            Published ({publishedCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("scheduled")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "scheduled"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-gray-600 hover:text-indigo-700"
            }`}
          >
            Scheduled ({scheduledCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("draft")}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "draft"
                ? "bg-white text-saffron shadow-xs"
                : "text-gray-600 hover:text-saffron"
            }`}
          >
            Drafts ({draftCount})
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-72">
          <svg
            className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search articles by title, category..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy focus:border-navy outline-none text-gray-800"
          />
        </div>
      </div>

      {/* Articles Table Card */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs">
        {filteredArticles.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left text-xs">
              <thead className="bg-gray-50 text-gray-500 uppercase tracking-wider font-semibold">
                <tr>
                  <th scope="col" className="px-5 py-3.5 rounded-tl-xl">Title</th>
                  <th scope="col" className="px-4 py-3.5">Category</th>
                  <th scope="col" className="px-4 py-3.5">Status</th>
                  <th scope="col" className="px-4 py-3.5">Date (IST)</th>
                  <th scope="col" className="px-5 py-3.5 text-right rounded-tr-xl">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {filteredArticles.map((article, rowIndex) => {
                  const isPublished = article.status === "published";
                  const isScheduled = article.status === "scheduled";
                  const isToggling = togglingId === article.id;
                  const isMenuOpen = openMenuId === article.id;
                  const openUpward = rowIndex >= filteredArticles.length - 2 && filteredArticles.length > 2;

                  return (
                    <tr key={article.id} className="hover:bg-gray-50/70 transition-colors">
                      {/* Title */}
                      <td className="px-5 py-3.5 max-w-md">
                        <div className="font-semibold text-gray-900 text-sm line-clamp-1">
                          <Link
                            href={`/admin/articles/${article.id}/edit`}
                            className="hover:text-navy hover:underline"
                          >
                            {article.title}
                          </Link>
                        </div>
                        {(article.isFeatured || article.isTopStory) && (
                          <div className="flex items-center gap-1.5 mt-1">
                            {article.isFeatured && (
                              <span className="px-1.5 py-0.5 rounded bg-saffron/15 text-saffron font-semibold text-[10px]">
                                Featured
                              </span>
                            )}
                            {article.isTopStory && (
                              <span className="px-1.5 py-0.5 rounded bg-navy/10 text-navy font-semibold text-[10px]">
                                Top Story
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Category */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {article.category ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-navy/10 text-navy border border-navy/20">
                            {article.category.name}
                          </span>
                        ) : (
                          <span className="text-gray-400">Uncategorized</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {isScheduled ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-indigo-50 text-indigo-700 border-indigo-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
                              <span>{isToggling ? "Updating..." : "Scheduled"}</span>
                            </span>
                            {article.publishError && (
                              <p className="text-[10px] text-red-600 max-w-[140px] truncate" title={article.publishError}>
                                Error: {article.publishError}
                              </p>
                            )}
                          </div>
                        ) : isPublished ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                            <span>{isToggling ? "Updating..." : "Published"}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-amber-50 text-amber-800 border-amber-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-saffron" />
                            <span>{isToggling ? "Updating..." : "Draft"}</span>
                          </span>
                        )}
                      </td>

                      {/* Date (Published / Scheduled IST) */}
                      <td className="px-4 py-3.5 whitespace-nowrap text-gray-600 text-xs">
                        {isScheduled
                          ? formatIstDateTime(article.scheduledPublishAt)
                          : isPublished
                            ? formatIstDateTime(article.publishedAt || article.createdAt)
                            : formatIstDateTime(article.createdAt)}
                      </td>

                      {/* Primary Edit + Compact Overflow Menu */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1.5 relative" ref={isMenuOpen ? menuContainerRef : undefined}>
                          <Link
                            href={`/admin/articles/${article.id}/edit`}
                            className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-navy font-semibold text-xs transition-colors"
                          >
                            Edit
                          </Link>

                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => setOpenMenuId(isMenuOpen ? null : article.id)}
                            aria-label={`More actions for ${article.title}`}
                            aria-expanded={isMenuOpen}
                            className="p-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-100 text-gray-600 hover:text-navy transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                              <circle cx="5" cy="12" r="2" />
                              <circle cx="12" cy="12" r="2" />
                              <circle cx="19" cy="12" r="2" />
                            </svg>
                          </button>

                          {isMenuOpen && (
                            <div
                              className={`absolute right-0 ${
                                openUpward ? "bottom-full mb-1" : "top-full mt-1"
                              } w-44 bg-white border border-gray-200 rounded-xl shadow-xl py-1.5 z-30 text-left text-xs`}
                            >
                              {isPublished && (
                                <Link
                                  href={`/article/${article.slug}`}
                                  target="_blank"
                                  onClick={() => setOpenMenuId(null)}
                                  className="block w-full px-3.5 py-2 text-gray-700 hover:bg-gray-50 hover:text-navy"
                                >
                                  View Live
                                </Link>
                              )}

                              {isScheduled ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      setArticleToPublishNow(article);
                                    }}
                                    className="block w-full text-left px-3.5 py-2 text-navy font-semibold hover:bg-gray-50 cursor-pointer"
                                  >
                                    Publish Now
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      void handleStatusChange(article, "draft");
                                    }}
                                    className="block w-full text-left px-3.5 py-2 text-amber-800 hover:bg-amber-50 cursor-pointer"
                                  >
                                    Cancel Schedule
                                  </button>
                                </>
                              ) : isPublished ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    void handleStatusChange(article, "draft");
                                  }}
                                  className="block w-full text-left px-3.5 py-2 text-gray-700 hover:bg-gray-50 cursor-pointer"
                                >
                                  Unpublish
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    void handleStatusChange(article, "published");
                                  }}
                                  className="block w-full text-left px-3.5 py-2 text-navy font-semibold hover:bg-gray-50 cursor-pointer"
                                >
                                  Publish Now
                                </button>
                              )}

                              <div className="my-1 border-t border-gray-100" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setArticleToDelete(article);
                                }}
                                className="block w-full text-left px-3.5 py-2 text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <svg className="w-12 h-12 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
            </svg>
            <h3 className="font-playfair font-bold text-lg text-navy mb-1">
              No articles found
            </h3>
            <p className="text-xs text-gray-500 max-w-sm mx-auto mb-5">
              {searchQuery
                ? `No articles match the search query "${searchQuery}".`
                : activeTab !== "all"
                ? `There are currently no ${activeTab} articles.`
                : "Your newsroom repository is currently empty."}
            </p>
            <Link
              href="/admin/articles/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-navy text-white text-xs font-bold rounded-lg hover:bg-navy/90 transition-colors shadow-xs"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
              </svg>
              <span>Create New Article</span>
            </Link>
          </div>
        )}
      </div>

      {/* Publish Now Confirmation Modal for Scheduled Article */}
      {articleToPublishNow && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <h3 className="font-playfair font-bold text-xl text-navy">
              Publish Scheduled Article Immediately?
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              <strong className="text-navy">&ldquo;{articleToPublishNow.title}&rdquo;</strong> is scheduled for{" "}
              <span className="font-semibold text-indigo-800">
                {formatIstDateTime(articleToPublishNow.scheduledPublishAt)}
              </span>
              . Publishing now will cancel the schedule and make it publicly visible immediately.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={togglingId === articleToPublishNow.id}
                onClick={() => setArticleToPublishNow(null)}
                className="flex-1 py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Keep Scheduled
              </button>
              <button
                type="button"
                disabled={togglingId === articleToPublishNow.id}
                onClick={() => handleStatusChange(articleToPublishNow, "published")}
                className="flex-1 py-2.5 px-4 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {togglingId === articleToPublishNow.id ? "Publishing..." : "Yes, Publish Now"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {articleToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 animate-in fade-in zoom-in duration-150">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>

            <div className="text-center mb-6">
              <h3 className="font-playfair font-bold text-xl text-navy">
                Delete Article?
              </h3>
              <p className="text-xs text-gray-500 mt-2">
                Are you sure you want to permanently delete{" "}
                <span className="font-semibold text-gray-800">
                  &ldquo;{articleToDelete.title}&rdquo;
                </span>
                ? This action cannot be undone.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={() => setArticleToDelete(null)}
                className="flex-1 py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(deletingId)}
                onClick={handleDeleteArticle}
                className="flex-1 py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
              >
                {deletingId ? (
                  <>
                    <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Yes, Delete</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
