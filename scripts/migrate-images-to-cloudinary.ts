try { process.loadEnvFile(".env"); } catch {}

import prisma from "../lib/prisma";
import { uploadUrlToCloudinary, isCloudinaryConfigured } from "../lib/cloudinary";

function shouldMigrate(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith("https://")) return false;
  if (trimmed.includes("res.cloudinary.com") || trimmed.includes("placehold.co")) return false;
  return true;
}

async function main() {
  const isDryRun = process.argv.includes("--dry-run");

  console.log("==================================================");
  console.log(`Image Migration to Cloudinary ${isDryRun ? "[DRY RUN MODE]" : "[LIVE UPDATE MODE]"}`);
  console.log("==================================================\n");

  if (!isDryRun && !isCloudinaryConfigured()) {
    console.error("Error: Cloudinary credentials are not configured in environment.");
    console.error("Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.");
    process.exit(1);
  }

  let totalMigrated = 0;
  let totalFailed = 0;
  let totalCandidates = 0;

  // 1. Articles
  console.log("Checking Articles...");
  const articles = await prisma.article.findMany({
    select: { id: true, title: true, imageUrl: true },
  });

  const candidateArticles = articles.filter((a) => shouldMigrate(a.imageUrl));
  console.log(`Found ${candidateArticles.length} of ${articles.length} articles needing migration.`);
  totalCandidates += candidateArticles.length;

  for (const article of candidateArticles) {
    if (isDryRun) {
      console.log(`[DRY-RUN] Article [${article.id}] "${article.title.slice(0, 50)}":\n  ${article.imageUrl}`);
    } else {
      try {
        console.log(`Uploading Article [${article.id}] "${article.title.slice(0, 40)}"...`);
        const result = await uploadUrlToCloudinary(article.imageUrl!);
        await prisma.article.update({
          where: { id: article.id },
          data: { imageUrl: result.secure_url },
        });
        console.log(`  -> Successfully migrated to: ${result.secure_url}`);
        totalMigrated++;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`  -> ERROR migrating Article [${article.id}]:`, msg);
        totalFailed++;
      }
    }
  }

  // 2. Authors
  console.log("\nChecking Authors...");
  const authors = await prisma.author.findMany({
    select: { id: true, name: true, imageUrl: true },
  });

  const candidateAuthors = authors.filter((a) => shouldMigrate(a.imageUrl));
  console.log(`Found ${candidateAuthors.length} of ${authors.length} authors needing migration.`);
  totalCandidates += candidateAuthors.length;

  for (const author of candidateAuthors) {
    if (isDryRun) {
      console.log(`[DRY-RUN] Author [${author.id}] "${author.name}":\n  ${author.imageUrl}`);
    } else {
      try {
        console.log(`Uploading Author [${author.id}] "${author.name}"...`);
        const result = await uploadUrlToCloudinary(author.imageUrl!);
        await prisma.author.update({
          where: { id: author.id },
          data: { imageUrl: result.secure_url },
        });
        console.log(`  -> Successfully migrated to: ${result.secure_url}`);
        totalMigrated++;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`  -> ERROR migrating Author [${author.id}]:`, msg);
        totalFailed++;
      }
    }
  }

  // 3. Companies
  console.log("\nChecking Companies...");
  const companies = await prisma.company.findMany({
    select: { id: true, name: true, logoUrl: true },
  });

  const candidateCompanies = companies.filter((c) => shouldMigrate(c.logoUrl));
  console.log(`Found ${candidateCompanies.length} of ${companies.length} companies needing migration.`);
  totalCandidates += candidateCompanies.length;

  for (const company of candidateCompanies) {
    if (isDryRun) {
      console.log(`[DRY-RUN] Company [${company.id}] "${company.name}":\n  ${company.logoUrl}`);
    } else {
      try {
        console.log(`Uploading Company [${company.id}] "${company.name}"...`);
        const result = await uploadUrlToCloudinary(company.logoUrl!);
        await prisma.company.update({
          where: { id: company.id },
          data: { logoUrl: result.secure_url },
        });
        console.log(`  -> Successfully migrated to: ${result.secure_url}`);
        totalMigrated++;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`  -> ERROR migrating Company [${company.id}]:`, msg);
        totalFailed++;
      }
    }
  }

  console.log("\n==================================================");
  if (isDryRun) {
    console.log(`Dry run complete. ${totalCandidates} total images require migration.`);
    console.log("Run without --dry-run to perform the actual upload and database updates.");
  } else {
    console.log(`Migration complete!`);
    console.log(`Total Candidates: ${totalCandidates}`);
    console.log(`Successfully Migrated: ${totalMigrated}`);
    console.log(`Failed: ${totalFailed}`);
  }
  console.log("==================================================");
}

main()
  .catch((err) => {
    console.error("Fatal error during migration:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

