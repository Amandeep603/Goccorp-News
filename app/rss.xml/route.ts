import prisma from "@/lib/prisma";
import {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  SITE_NAME,
  getAbsoluteUrl,
  getBaseUrl,
} from "@/lib/seo";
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

function escapeCdata(value: string): string {
  return value.replace(/]]>/g, "]]]]><![CDATA[>");
}

export async function GET() {
  const baseUrl = getBaseUrl();
  const feedUrl = `${baseUrl}/rss.xml`;

  const articles = await prisma.article.findMany({
    where: getPublicArticleWhere(),
    select: {
      slug: true,
      title: true,
      titleHi: true,
      summary: true,
      summaryHi: true,
      imageUrl: true,
      canonicalUrl: true,
      publishedAt: true,
      createdAt: true,
      category: { select: { name: true, slug: true } },
      author: { select: { name: true } },
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 50,
  });

  const canonicalArticles = articles.filter(
    (a) =>
      !a.canonicalUrl ||
      a.canonicalUrl.startsWith(baseUrl) ||
      a.canonicalUrl.startsWith("/")
  );

  const lastBuildDate = (
    canonicalArticles[0]?.publishedAt ||
    canonicalArticles[0]?.createdAt ||
    new Date()
  ).toUTCString();

  const itemsXml = canonicalArticles
    .map((article) => {
      const isHindi = article.category?.slug === "hindi-news";
      const title = isHindi
        ? article.titleHi?.trim() || article.title
        : article.title;
      const summary = isHindi
        ? article.summaryHi?.trim() || article.summary
        : article.summary;
      const link = `${baseUrl}/article/${article.slug}`;
      const pubDate = (article.publishedAt || article.createdAt).toUTCString();
      const categoryName = article.category?.name || "News";
      const creatorName = article.author?.name || SITE_NAME;
      const imageUrl = article.imageUrl ? getAbsoluteUrl(article.imageUrl) : null;

      return `    <item>
      <title><![CDATA[${escapeCdata(title)}]]></title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <dc:creator><![CDATA[${escapeCdata(creatorName)}]]></dc:creator>
      <category><![CDATA[${escapeCdata(categoryName)}]]></category>
      <description><![CDATA[${escapeCdata(summary)}]]></description>${
        imageUrl
          ? `\n      <enclosure url="${escapeXml(imageUrl)}" type="image/jpeg" />`
          : ""
      }
    </item>`;
    })
    .join("\n");

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(DEFAULT_SITE_TITLE)}</title>
    <link>${escapeXml(`${baseUrl}/`)}</link>
    <description>${escapeXml(DEFAULT_SITE_DESCRIPTION)}</description>
    <language>en-in</language>
    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />
${itemsXml}
  </channel>
</rss>`;

  return new Response(rssXml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
    },
  });
}
