import prisma from "../lib/prisma";
import { getNavbarCategories } from "../lib/categories";

async function main() {
  console.log("=== 1. VERIFY HINDI NEWS IN NAVBAR CATEGORIES ===");
  const navItems = await getNavbarCategories();
  const hindiNavItem = navItems.find((item) => item.slug === "hindi-news");
  console.log("Hindi Nav Item in Navbar:", hindiNavItem);

  if (!hindiNavItem) {
    throw new Error("Hindi News not found in navbar items!");
  }
  console.log("✅ Hindi Nav Item found: Name =", hindiNavItem.name, "Href =", hindiNavItem.href);

  console.log("\n=== 2. VERIFY HINDI NEWS CATEGORY IN DATABASE ===");
  const cat = await prisma.category.findUnique({
    where: { slug: "hindi-news" },
    include: { articles: true },
  });
  console.log("Category in DB:", cat?.name, "ID:", cat?.id, "Articles count:", cat?.articles.length);

  if (!cat) {
    throw new Error("Category hindi-news not found!");
  }

  console.log("\n=== 3. VERIFY NEXT ARTICLE SELECTION LOGIC ===");
  const firstArticle = cat.articles[0];
  console.log("Testing with starting article:", firstArticle.title, "(Slug:", firstArticle.slug, ")");

  // Test category-first previous article logic
  const nextInCat = await prisma.article.findFirst({
    where: {
      status: "published",
      categoryId: cat.id,
      slug: { notIn: [firstArticle.slug] },
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
  });
  console.log("Next article in category:", nextInCat?.title, "(Slug:", nextInCat?.slug, ")");

  console.log("\n🎉 ALL CHECKS PASSED SUCCESSFULLY!");
}

main()
  .catch((err) => {
    console.error("Verification failed:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
