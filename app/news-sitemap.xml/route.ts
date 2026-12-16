import prisma from "@/lib/prisma";
import { getBaseUrl, SITE_NAME } from "@/lib/seo";
import { getPublicArticleWhere } from "@/lib/visibility";

export const revalidate = 900; // 15 minutes

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const baseUrl = getBaseUrl();
  const now = new Date();
  const fortyEightHoursAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000);

  const recentArticles = await prisma.article.findMany({
    where: {
      AND: [
        getPublicArticleWhere(now),
        {
          publishedAt: {
            gte: fortyEightHoursAgo,
            lte: now,
          },
        },
      ],
    },
    select: {
      slug: true,
      title: true,
      titleHi: true,
      canonicalUrl: true,
      publishedAt: true,
      createdAt: true,
      category: {
        select: { slug: true },
      },
    },
    orderBy: { publishedAt: "desc" },
    take: 1000,
  });

  const urlNodes = recentArticles
    .filter(
      (article) =>
        !article.canonicalUrl ||
        article.canonicalUrl.startsWith(baseUrl) ||
        article.canonicalUrl.startsWith("/")
    )
    .map((article) => {
      const isHindi = article.category?.slug === "hindi-news";
      const title = isHindi
        ? article.titleHi?.trim() || article.title
        : article.title;
      const pubDate = (article.publishedAt || article.createdAt).toISOString();
      const lang = isHindi ? "hi" : "en";

      return `  <url>
    <loc>${escapeXml(`${baseUrl}/article/${article.slug}`)}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(SITE_NAME)}</news:name>
        <news:language>${lang}</news:language>
      </news:publication>
      <news:publication_date>${escapeXml(pubDate)}</news:publication_date>
      <news:title>${escapeXml(title)}</news:title>
    </news:news>
  </url>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urlNodes}
</urlset>`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
    },
  });
}
