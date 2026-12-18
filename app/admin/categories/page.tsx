import prisma from "@/lib/prisma";
import CategoriesManager from "@/components/admin/CategoriesManager";

export const metadata = {
  title: "Categories Management | GovCorp News Admin",
  description: "View, create, edit, and organize news categories and subcategories",
};

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const categories = await prisma.category.findMany({
    include: {
      parent: {
        select: { id: true, name: true, slug: true },
      },
      _count: {
        select: {
          articles: true,
          children: true,
        },
      },
    },
    orderBy: [{ parentId: "asc" }, { name: "asc" }],
  });

  return (
    <div className="max-w-[1440px] mx-auto space-y-5 font-sans">
      {/* Header Bar */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-navy tracking-tight">
          Categories
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-gray-500">
          Organize site navigation, parent sectors, sub-topics, and taxonomies.
        </p>
      </div>

      {/* Categories Manager Component */}
      <CategoriesManager initialCategories={categories} />
    </div>
  );
}
