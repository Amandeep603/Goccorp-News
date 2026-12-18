import Link from "next/link";
import prisma from "@/lib/prisma";
import ArticlesTable from "@/components/admin/ArticlesTable";

export const metadata = {
  title: "Articles Management | GovCorp News Admin",
  description: "View, edit, filter, and publish articles",
};

export const dynamic = "force-dynamic";

export default async function AdminArticlesPage() {
  const articles = await prisma.article.findMany({
    include: {
      category: {
        select: { id: true, name: true, slug: true },
      },
      author: {
        select: { id: true, name: true },
      },
      company: {
        select: { id: true, name: true },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return (
    <div className="max-w-[1440px] mx-auto space-y-5 font-sans">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy tracking-tight">
            Articles
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-gray-500">
            Create, edit, schedule, and manage news stories.
          </p>
        </div>

        {/* New Article Action Button */}
        <Link
          href="/admin/articles/new"
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-semibold transition-colors shadow-2xs w-fit cursor-pointer shrink-0"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          <span>New Article</span>
        </Link>
      </div>

      {/* Articles Table with Client Filter Tabs & Actions */}
      <ArticlesTable initialArticles={articles} />
    </div>
  );
}
