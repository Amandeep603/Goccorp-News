import crypto from "crypto";
import { revalidatePath } from "next/cache";
import type { PrismaClient } from "@prisma/client";
import prisma from "@/lib/prisma";

const DEFAULT_BATCH_SIZE = 25;
const MAX_BATCH_SIZE = 50;
const MAX_BATCHES_PER_RUN = 10;
const PUBLISH_LOCK_DURATION_MS = 60 * 1000;

export interface RevalidateTargetInfo {
  slug?: string | null;
  categorySlug?: string | null;
  parentCategorySlug?: string | null;
  authorSlug?: string | null;
  companySlug?: string | null;
}

/**
 * Safely revalidates all public Next.js routes affected by an article's publication or update.
 */
export function revalidatePublicArticlePaths(
  targets: RevalidateTargetInfo | RevalidateTargetInfo[],
  revalidateFn: (path: string) => void = revalidatePath
): void {
  const list = Array.isArray(targets) ? targets : [targets];
  const paths = new Set<string>([
    "/",
    "/top-stories",
    "/hindi-news",
    "/sitemap.xml",
    "/news-sitemap.xml",
    "/rss.xml",
  ]);

  for (const t of list) {
    if (t.slug) {
      paths.add(`/article/${t.slug}`);
    }
    if (t.categorySlug) {
      paths.add(`/${t.categorySlug}`);
    }
    if (t.parentCategorySlug) {
      paths.add(`/${t.parentCategorySlug}`);
      if (t.categorySlug) {
        paths.add(`/${t.parentCategorySlug}/${t.categorySlug}`);
      }
    }
    if (t.authorSlug) {
      paths.add(`/author/${t.authorSlug}`);
    }
    if (t.companySlug) {
      paths.add(`/company/${t.companySlug}`);
    }
  }

  for (const p of paths) {
    try {
      revalidateFn(p);
    } catch {
      // Ignored cleanly when running outside Next.js HTTP request context (e.g. CLI tests)
    }
  }
}

/**
 * Unsets `isFeatured` only on currently published articles so future scheduled featured
 * articles do not clear the active homepage hero story before publication.
 */
export async function clearPublishedFeaturedConflicts(
  db: PrismaClient,
  excludeArticleId?: string
): Promise<void> {
  await db.article.updateMany({
    where: {
      status: "published",
      isFeatured: true,
      ...(excludeArticleId ? { id: { not: excludeArticleId } } : {}),
    },
    data: { isFeatured: false },
  });
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

export function validateSchedulerSecret(req: Request): {
  authorized: boolean;
  status: number;
  error?: string;
} {
  const configuredSecret = (
    process.env.SCHEDULER_SECRET ||
    process.env.CRON_SECRET ||
    ""
  ).trim();

  if (!configuredSecret) {
    return {
      authorized: false,
      status: 500,
      error: "Scheduler secret is not configured on the server.",
    };
  }

  const authHeader = req.headers.get("authorization") || "";
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = (req.headers.get("x-scheduler-secret") || "").trim();
  const provided = bearerToken || headerSecret;

  if (!provided) {
    return {
      authorized: false,
      status: 401,
      error: "Unauthorized scheduler request.",
    };
  }

  const expectedHash = sha256Buffer(configuredSecret);
  const providedHash = sha256Buffer(provided);
  if (!crypto.timingSafeEqual(expectedHash, providedHash)) {
    return {
      authorized: false,
      status: 401,
      error: "Unauthorized scheduler request.",
    };
  }

  return { authorized: true, status: 200 };
}

export interface PublishDueOptions {
  prismaClient?: PrismaClient;
  now?: Date;
  batchSize?: number;
  revalidateFn?: (path: string) => void;
}

export interface PublishedArticleSummary {
  id: string;
  slug: string;
  scheduledPublishAt: string | null;
  publishedAt: string;
}

export interface PublishDueResult {
  checkedCount: number;
  publishedCount: number;
  skippedLockCount: number;
  failedCount: number;
  publishedArticles: PublishedArticleSummary[];
}

function hasPublishableCoreFields(article: {
  title: string;
  slug: string;
  summary: string;
  content: string;
}): string | null {
  if (!article.title || article.title.trim().length < 2) {
    return "Title missing or shorter than 2 characters.";
  }
  if (
    !article.slug ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug.trim())
  ) {
    return "URL slug is invalid.";
  }
  if (!article.summary || article.summary.trim().length < 5) {
    return "Summary missing or shorter than 5 characters.";
  }
  if (!article.content || article.content.trim().length < 10) {
    return "Content missing or shorter than 10 characters.";
  }
  return null;
}

/**
 * Atomically transitions due scheduled articles (`status = "scheduled"` and
 * `scheduledPublishAt <= now`) to `"published"`, preventing duplicate execution
 * under concurrent workers and recovering overdue articles after restarts.
 */
export async function publishDueScheduledArticles(
  options: PublishDueOptions = {}
): Promise<PublishDueResult> {
  const db = options.prismaClient || prisma;
  const batchSize = Math.min(
    MAX_BATCH_SIZE,
    Math.max(1, options.batchSize ?? DEFAULT_BATCH_SIZE)
  );
  const revalidateFn = options.revalidateFn ?? revalidatePath;

  let checkedCount = 0;
  let publishedCount = 0;
  let skippedLockCount = 0;
  let failedCount = 0;
  const publishedArticles: PublishedArticleSummary[] = [];

  for (let batchIndex = 0; batchIndex < MAX_BATCHES_PER_RUN; batchIndex++) {
    const now = options.now || new Date();

    const dueCandidates = await db.article.findMany({
      where: {
        status: "scheduled",
        scheduledPublishAt: {
          lte: now,
        },
        OR: [
          { publishLockUntil: { isSet: false } },
          { publishLockUntil: null },
          { publishLockUntil: { lt: now } },
        ],
      },
      select: {
        id: true,
        slug: true,
      },
      // Chronological order ensures latest featured scheduled story deterministically wins on backlog recovery
      orderBy: [
        { scheduledPublishAt: "asc" },
        { scheduledAt: "asc" },
        { createdAt: "asc" },
      ],
      take: batchSize,
    });

    if (dueCandidates.length === 0) {
      break;
    }

    let claimedAnyInBatch = false;

    for (const candidate of dueCandidates) {
      checkedCount += 1;
      const attemptTime = options.now || new Date();
      const lockUntil = new Date(attemptTime.getTime() + PUBLISH_LOCK_DURATION_MS);

      // Atomic document-level claim prevents concurrent workers from publishing the same article
      const claim = await db.article.updateMany({
        where: {
          id: candidate.id,
          status: "scheduled",
          scheduledPublishAt: {
            lte: attemptTime,
          },
          OR: [
            { publishLockUntil: { isSet: false } },
            { publishLockUntil: null },
            { publishLockUntil: { lt: attemptTime } },
          ],
        },
        data: {
          publishLockUntil: lockUntil,
          lastPublishAttemptAt: attemptTime,
        },
      });

      if (claim.count !== 1) {
        skippedLockCount += 1;
        continue;
      }

      claimedAnyInBatch = true;

      try {
        const article = await db.article.findUnique({
          where: { id: candidate.id },
          include: {
            category: {
              select: {
                slug: true,
                parent: { select: { slug: true } },
              },
            },
            author: {
              select: { slug: true },
            },
            company: {
              select: { slug: true },
            },
          },
        });

        if (!article || article.status !== "scheduled") {
          await db.article
            .updateMany({
              where: { id: candidate.id },
              data: { publishLockUntil: null },
            })
            .catch(() => null);
          skippedLockCount += 1;
          continue;
        }

        const validationError = hasPublishableCoreFields(article);
        if (validationError) {
          await db.article.update({
            where: { id: article.id },
            data: {
              publishLockUntil: null,
              publishError: validationError.slice(0, 300),
            },
          });
          failedCount += 1;
          console.error("[SCHEDULER_PUBLISH_VALIDATION_FAILED]", {
            articleId: article.id,
            slug: article.slug,
          });
          continue;
        }

        if (article.isFeatured) {
          await clearPublishedFeaturedConflicts(db, article.id);
        }

        const actualPublishedAt = options.now ? new Date(options.now.getTime()) : new Date();
        const transition = await db.article.updateMany({
          where: {
            id: article.id,
            status: "scheduled",
          },
          data: {
            status: "published",
            publishedAt: actualPublishedAt,
            publishLockUntil: null,
            publishError: null,
          },
        });

        if (transition.count === 1) {
          publishedCount += 1;
          publishedArticles.push({
            id: article.id,
            slug: article.slug,
            scheduledPublishAt: article.scheduledPublishAt
              ? article.scheduledPublishAt.toISOString()
              : null,
            publishedAt: actualPublishedAt.toISOString(),
          });

          revalidatePublicArticlePaths(
            {
              slug: article.slug,
              categorySlug: article.category?.slug,
              parentCategorySlug: article.category?.parent?.slug,
              authorSlug: article.author?.slug,
              companySlug: article.company?.slug,
            },
            revalidateFn
          );
        }
      } catch (err) {
        failedCount += 1;
        const message =
          err instanceof Error ? err.message.slice(0, 280) : "Unexpected publish error";
        await db.article
          .updateMany({
            where: { id: candidate.id },
            data: {
              publishLockUntil: null,
              publishError: message,
            },
          })
          .catch(() => null);
        console.error("[SCHEDULER_PUBLISH_ITEM_ERROR]", {
          articleId: candidate.id,
          error: message,
        });
      }
    }

    if (dueCandidates.length < batchSize || !claimedAnyInBatch) {
      break;
    }
  }

  return {
    checkedCount,
    publishedCount,
    skippedLockCount,
    failedCount,
    publishedArticles,
  };
}
