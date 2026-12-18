import Link from "next/link";
import prisma from "@/lib/prisma";
import ArticleForm from "@/components/admin/ArticleForm";

export const metadata = {
  title: "New Article | GovCorp News Admin",
};

export default async function NewArticlePage() {
  const [categories, companies, authors] = await Promise.all([
    prisma.category.findMany({
      select: { id: true, name: true, slug: true, parentId: true },
      orderBy: { name: "asc" },
    }),
    prisma.company.findMany({
      select: { id: true, name: true, slug: true, sector: true },
      orderBy: { name: "asc" },
    }),
    prisma.author.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="max-w-[1440px] mx-auto space-y-4 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy tracking-tight">
            Create New Article
          </h1>
        </div>

        <Link
          href="/admin/articles"
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 text-xs font-semibold transition-colors shadow-2xs w-fit"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span>Back to Articles</span>
        </Link>
      </div>

      {/* Form Component */}
      <ArticleForm
        categories={categories}
        companies={companies}
        authors={authors}
        isEdit={false}
      />
    </div>
  );
}
