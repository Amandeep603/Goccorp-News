"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import ArticleView, { ArticleData } from "./ArticleView";
import type { PublicArticleCardProps } from "./ArticleCard";

interface InfiniteArticleFeedProps {
  initialArticle: ArticleData;
  initialRelatedArticles: PublicArticleCardProps[];
  lang?: string;
  baseUrl: string;
}

export default function InfiniteArticleFeed({
  initialArticle,
  initialRelatedArticles,
  lang,
  baseUrl,
}: InfiniteArticleFeedProps) {
  const [articles, setArticles] = useState<ArticleData[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  // Scoped container ref to avoid querying document globally
  const feedContainerRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Lifecycle & lock refs
  const isMountedRef = useRef(true);
  const isFetchingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const loadedSlugsRef = useRef<Set<string>>(new Set([initialArticle.slug]));

  // Track the last loaded article slug to query the next in line
  const lastSlugRef = useRef<string>(initialArticle.slug);
  const categoryIdRef = useRef<string | null>(
    initialArticle.category?.parentId || initialArticle.categoryId || null
  );

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Load the next article from the API
  const loadNextArticle = useCallback(async () => {
    if (!isMountedRef.current || isFetchingRef.current || !hasMoreRef.current) return;

    isFetchingRef.current = true;
    setLoading(true);

    try {
      const excludeArray = Array.from(loadedSlugsRef.current);
      const params = new URLSearchParams({
        currentSlug: lastSlugRef.current,
        exclude: excludeArray.join(","),
      });

      if (categoryIdRef.current) {
        params.set("categoryId", categoryIdRef.current);
      }

      const res = await fetch(`/api/articles/next?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Failed to load next article");
      }

      const data = await res.json();
      if (!isMountedRef.current) return;

      if (!data.article) {
        setHasMore(false);
        hasMoreRef.current = false;
      } else {
        const nextArt: ArticleData = data.article;

        // Prevent duplicate append
        if (!loadedSlugsRef.current.has(nextArt.slug)) {
          loadedSlugsRef.current.add(nextArt.slug);
          lastSlugRef.current = nextArt.slug;
          setArticles((prev) => [...prev, nextArt]);
        }

        if (data.hasMore === false) {
          setHasMore(false);
          hasMoreRef.current = false;
        }
      }
    } catch (err) {
      console.error("[INFINITE_SCROLL_NEXT_ARTICLE_ERROR]", err);
      if (isMountedRef.current) {
        setHasMore(false);
        hasMoreRef.current = false;
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
      isFetchingRef.current = false;
    }
  }, []);

  // 1. Sentinel Observer: Scoped only to article feed sentinel element
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const sentinelObserver = new IntersectionObserver(
      (entries) => {
        const first = entries[0];
        if (
          first &&
          first.isIntersecting &&
          isMountedRef.current &&
          !isFetchingRef.current &&
          hasMoreRef.current
        ) {
          loadNextArticle();
        }
      },
      {
        root: null,
        rootMargin: "500px 0px",
        threshold: 0,
      }
    );

    sentinelObserver.observe(sentinel);

    return () => {
      sentinelObserver.disconnect();
    };
  }, [loadNextArticle, articles.length]);

  // 2. Active Article IntersectionObserver: Scoped to feed container; preserves Next.js router state
  useEffect(() => {
    const container = feedContainerRef.current;
    if (!container) return;

    const articleElements = container.querySelectorAll<HTMLElement>("[data-article-slug]");
    if (articleElements.length === 0) return;

    let currentActiveSlug = initialArticle.slug;

    const activeObserver = new IntersectionObserver(
      (entries) => {
        // Guard against unmounted execution or navigating away from article route
        if (
          !isMountedRef.current ||
          typeof window === "undefined" ||
          !window.location.pathname.startsWith("/article/")
        ) {
          return;
        }

        const visibleEntries = entries.filter((e) => e.isIntersecting);
        if (visibleEntries.length === 0) return;

        // Sort by highest visible intersection ratio
        visibleEntries.sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        const topEntry = visibleEntries[0];

        const targetEl = topEntry.target as HTMLElement;
        const slug = targetEl.getAttribute("data-article-slug");
        const title = targetEl.getAttribute("data-article-title");

        if (slug && slug !== currentActiveSlug) {
          currentActiveSlug = slug;

          // Double check pathname still starts with /article/ to avoid overriding page navigation
          if (
            window.location.pathname.startsWith("/article/") &&
            window.location.pathname !== `/article/${slug}`
          ) {
            // CRITICAL: Preserve window.history.state instead of passing null so Next.js internal router state is intact!
            try {
              window.history.replaceState(window.history.state, "", `/article/${slug}`);
            } catch {
              // Ignore any history security restriction
            }

            if (title) {
              document.title = `${title} | GovCorp News`;
            }
          }
        }
      },
      {
        root: null,
        threshold: [0.2, 0.5, 0.8],
      }
    );

    articleElements.forEach((el) => activeObserver.observe(el));

    return () => {
      activeObserver.disconnect();
    };
  }, [articles.length, initialArticle.slug]);

  return (
    <div ref={feedContainerRef} className="w-full">
      {/* 1. Initial Article */}
      <ArticleView
        article={initialArticle}
        relatedArticles={initialRelatedArticles}
        lang={lang}
        baseUrl={baseUrl}
        isInitial={true}
      />

      {/* 2. Subsequently Appended Articles */}
      {articles.map((art) => (
        <ArticleView
          key={art.id}
          article={art}
          relatedArticles={art.relatedArticles || []}
          lang={lang}
          baseUrl={baseUrl}
          isInitial={false}
        />
      ))}

      {/* 3. Bottom Sentinel & Loading Status */}
      <div ref={sentinelRef} className="h-px w-full pointer-events-none" />

      {loading && (
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-center gap-2 text-gray-500 text-xs animate-in fade-in duration-150">
          <span className="w-4 h-4 border-2 border-saffron border-t-transparent rounded-full animate-spin" />
          <span className="font-medium text-navy">Loading next story...</span>
        </div>
      )}

      {!hasMore && articles.length > 0 && (
        <div className="max-w-4xl mx-auto px-4 py-6 text-center border-t border-gray-100">
          <span className="text-xs text-gray-400 font-medium uppercase tracking-wider">
            • End of Articles •
          </span>
        </div>
      )}
    </div>
  );
}
