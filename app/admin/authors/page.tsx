import prisma from "@/lib/prisma";
import AuthorsManager from "@/components/admin/AuthorsManager";

export const metadata = {
  title: "Authors Management | GovCorp News Admin",
  description: "View, create, edit, and manage journalists, editors, and contributing authors",
};

export const dynamic = "force-dynamic";

export default async function AdminAuthorsPage() {
  const authors = await prisma.author.findMany({
    include: {
      _count: {
        select: { articles: true },
      },
    },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-[1440px] mx-auto space-y-5 font-sans">
      {/* Header Bar */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-navy tracking-tight">
          Authors
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-gray-500">
          Manage journalists, reporters, guest contributors, and editorial bylines.
        </p>
      </div>

      {/* Authors Manager Component */}
      <AuthorsManager initialAuthors={authors} />
    </div>
  );
}
