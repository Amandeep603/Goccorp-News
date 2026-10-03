import prisma from "../lib/prisma";

async function main() {
  const articles = await prisma.article.findMany({
    where: { status: "published" },
    select: {
      id: true,
      title: true,
      slug: true,
      imageUrl: true,
      isFeatured: true,
      isTopStory: true,
      topStoryOrder: true,
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });

  console.log(`Found ${articles.length} published articles:`);
  for (const a of articles) {
    console.log(`- [${a.slug}] "${a.title.slice(0, 40)}..."`);
    console.log(`  imageUrl: ${JSON.stringify(a.imageUrl)} | isFeatured: ${a.isFeatured} | isTopStory: ${a.isTopStory}`);
  }
}

main().finally(() => prisma.$disconnect());
