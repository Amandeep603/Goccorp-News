import prisma from "@/lib/prisma";
import TagsManager from "@/components/admin/TagsManager";

export const metadata = {
  title: "Tags Management | GovCorp News Admin",
  description: "View, create, edit, and manage news tags and article taxonomies",
};

export const dynamic = "force-dynamic";

export default async function AdminTagsPage() {
  const tags = await prisma.tag.findMany({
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
          Tags
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-gray-500">
          Categorize and index articles by topics, themes, keywords, and events.
        </p>
      </div>

      {/* Tags Manager Component */}
      <TagsManager initialTags={tags} />
    </div>
  );
}
