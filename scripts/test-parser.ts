import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const article = await prisma.article.findUnique({
    where: { slug: "test-social-media-embeds-demonstration" },
  });
  if (!article) return;
  const content = article.content;

  console.log("Includes data-social-embed:", content.includes("data-social-embed"));

  const startRegex = /<div\s+[^>]*data-social-embed[^>]*>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = startRegex.exec(content)) !== null) {
    const startIndex = match.index;
    const tagOpen = match[0];
    const platformMatch = tagOpen.match(/data-platform=["']([^"']+)["']/i);
    const urlMatch = tagOpen.match(/data-url=["']([^"']+)["']/i);

    console.log("Match found!", {
      platform: platformMatch?.[1],
      url: urlMatch?.[1],
      tagOpen,
    });

    let searchPos = startIndex + tagOpen.length;
    let depth = 1;
    while (depth > 0 && searchPos < content.length) {
      const nextOpen = content.indexOf("<div", searchPos);
      const nextClose = content.indexOf("</div>", searchPos);

      if (nextClose === -1) {
        searchPos = content.length;
        break;
      }

      if (nextOpen !== -1 && nextOpen < nextClose) {
        depth++;
        searchPos = nextOpen + 4;
      } else {
        depth--;
        searchPos = nextClose + 6;
      }
    }

    lastIndex = searchPos;
    startRegex.lastIndex = searchPos;
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
