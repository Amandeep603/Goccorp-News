"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp, ChevronDown } from "lucide-react";

export interface LegalTocNavItem {
  id: string;
  title: string;
}

interface LegalTocNavProps {
  title: string;
  items: LegalTocNavItem[];
  variant: "desktop" | "mobile";
}

export default function LegalTocNav({ title, items, variant }: LegalTocNavProps) {
  const [activeId, setActiveId] = useState<string>(items[0]?.id || "");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (items.length === 0) return;

    const sectionEls = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (sectionEls.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          );
        if (visible[0]?.target?.id) {
          setActiveId(visible[0].target.id);
        }
      },
      {
        rootMargin: "-132px 0px -60% 0px",
        threshold: [0, 0.25, 0.5],
      }
    );

    sectionEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [items]);

  const handleAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    id: string
  ) => {
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    setActiveId(id);
    setMobileOpen(false);
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    if (typeof window !== "undefined") {
      window.history.replaceState(window.history.state, "", `#${id}`);
    }
  };

  const handleBackToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (variant === "mobile") {
    return (
      <div className="bg-white border border-gray-200 rounded-xs">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          className="w-full px-4 py-3 flex items-center justify-between text-left text-sm font-bold text-navy cursor-pointer"
        >
          <span>Table of Contents ({items.length} sections)</span>
          <ChevronDown
            className={`w-4 h-4 text-saffron transition-transform duration-200 ${
              mobileOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        {mobileOpen && (
          <nav
            aria-label={`${title} Table of Contents`}
            className="px-4 pb-3 pt-2 border-t border-gray-100"
          >
            <ol className="space-y-1 text-sm">
              {items.map((item) => {
                const isActive = activeId === item.id;
                return (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      onClick={(e) => handleAnchorClick(e, item.id)}
                      className={`block py-1.5 pl-2.5 border-l-2 transition-colors ${
                        isActive
                          ? "border-saffron text-navy font-semibold"
                          : "border-transparent text-gray-600 hover:text-navy"
                      }`}
                    >
                      {item.title}
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 border-t-2 border-t-navy rounded-xs p-5">
      <h2 className="text-xs font-bold uppercase tracking-wider text-navy pb-2.5 mb-3 border-b border-gray-200">
        Table of Contents
      </h2>
      <nav aria-label={`${title} Table of Contents`}>
        <ol className="space-y-1 text-xs sm:text-[13px]">
          {items.map((item) => {
            const isActive = activeId === item.id;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  onClick={(e) => handleAnchorClick(e, item.id)}
                  aria-current={isActive ? "location" : undefined}
                  className={`block py-1.5 pl-3 border-l-2 transition-colors leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron ${
                    isActive
                      ? "border-saffron text-navy font-semibold bg-slate-50"
                      : "border-transparent text-gray-600 hover:text-navy hover:border-gray-300"
                  }`}
                >
                  {item.title}
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
        <Link
          href="/contact-us"
          className="font-semibold text-navy hover:text-saffron transition-colors"
        >
          Contact News Desk →
        </Link>
        <button
          type="button"
          onClick={handleBackToTop}
          className="inline-flex items-center gap-1 text-gray-500 hover:text-navy font-medium cursor-pointer"
          aria-label="Back to top"
        >
          <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Top</span>
        </button>
      </div>
    </div>
  );
}
