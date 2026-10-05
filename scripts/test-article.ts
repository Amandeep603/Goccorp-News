import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Setting up published test article with social media embeds...");

  // 1. Ensure a category exists
  let category = await prisma.category.findFirst();
  if (!category) {
    category = await prisma.category.create({
      data: {
        name: "PSU News",
        slug: "psu-news",
      },
    });
  }

  // 2. Ensure an author exists
  let author = await prisma.author.findFirst();
  if (!author) {
    author = await prisma.author.create({
      data: {
        name: "GovCorp Editorial Team",
        slug: "editorial-team",
      },
    });
  }

  const articleContent = `
    <p>This is a live test article demonstrating integrated multi-platform social media embeds within GovCorp News editorial coverage.</p>
    <p>Below we have embedded live widgets from YouTube, X (Twitter), Instagram, and LinkedIn alongside our standard article reporting.</p>
    
    <h2>1. YouTube Video Embed</h2>
    <p>Watch the official briefing regarding recent public sector enterprise developments:</p>
    <div data-social-embed="" data-platform="youtube" data-url="https://www.youtube.com/watch?v=dQw4w9WgXcQ" class="govcorp-social-embed my-6 not-prose"><a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ" target="_blank" rel="noopener noreferrer" class="govcorp-embed-fallback text-xs text-navy underline">View on YouTube</a></div>
    <p>The YouTube player above is rendered in a responsive 16:9 container with lazy loading and direct player controls.</p>

    <h2>2. X (Twitter) Post Embed</h2>
    <p>Official statement and announcement on X:</p>
    <div data-social-embed="" data-platform="twitter" data-url="https://x.com/ANI/status/1881640822606827725" class="govcorp-social-embed my-6 not-prose"><a href="https://x.com/ANI/status/1881640822606827725" target="_blank" rel="noopener noreferrer" class="govcorp-embed-fallback text-xs text-navy underline">View on X (Twitter)</a></div>
    <p>The X/Twitter widget displays the live tweet card with author verification, text, timestamp, and metrics.</p>

    <h2>3. Instagram Post &amp; Reel Embed</h2>
    <p>Behind the scenes photography and video reel coverage:</p>
    <div data-social-embed="" data-platform="instagram" data-url="https://www.instagram.com/p/DFI_U2Gz4yv/" class="govcorp-social-embed my-6 not-prose"><a href="https://www.instagram.com/p/DFI_U2Gz4yv/" target="_blank" rel="noopener noreferrer" class="govcorp-embed-fallback text-xs text-navy underline">View on Instagram</a></div>
    <p>The Instagram card displays native branding, verified badge, caption, and likes count.</p>

    <h2>4. LinkedIn Post Embed</h2>
    <p>Corporate update and sector analysis shared on LinkedIn:</p>
    <div data-social-embed="" data-platform="linkedin" data-url="https://www.linkedin.com/embed/feed/update/urn:li:activity:7288494943920197632" class="govcorp-social-embed my-6 not-prose"><a href="https://www.linkedin.com/embed/feed/update/urn:li:activity:7288494943920197632" target="_blank" rel="noopener noreferrer" class="govcorp-embed-fallback text-xs text-navy underline">View on LinkedIn</a></div>
    <p>The LinkedIn iframe features the native corporate post layout with author credentials and engagement buttons.</p>

    <p>All surrounding article paragraphs, headings, and formatting display cleanly with zero layout shift.</p>
  `;

  const article = await prisma.article.upsert({
    where: { slug: "test-social-media-embeds-demonstration" },
    update: {
      title: "Test Article: Social Media Embeds (YouTube, X, Instagram, LinkedIn)",
      summary: "Live demonstration of YouTube, X/Twitter, Instagram, and LinkedIn embeds in GovCorp News editorial articles.",
      content: articleContent,
      status: "published",
      publishedAt: new Date(),
      imageUrl: "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80",
      categoryId: category.id,
      authorId: author.id,
    },
    create: {
      title: "Test Article: Social Media Embeds (YouTube, X, Instagram, LinkedIn)",
      slug: "test-social-media-embeds-demonstration",
      summary: "Live demonstration of YouTube, X/Twitter, Instagram, and LinkedIn embeds in GovCorp News editorial articles.",
      content: articleContent,
      status: "published",
      publishedAt: new Date(),
      imageUrl: "https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1200&q=80",
      categoryId: category.id,
      authorId: author.id,
    },
  });

  console.log("Article created/updated successfully!");
  console.log({
    id: article.id,
    slug: article.slug,
    status: article.status,
    publishedAt: article.publishedAt,
    title: article.title,
  });
}

main()
  .catch((err) => {
    console.error("Error creating test article:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
