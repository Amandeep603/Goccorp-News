import crypto from "crypto";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth/next";
import prisma from "@/lib/prisma";
import { ALLOWED_ADMIN_ROLES, authOptions } from "@/lib/auth";
import { getBaseUrl } from "@/lib/seo";
import ArticleView, { type ArticleData } from "@/components/public/ArticleView";
import { formatUtcToIstParts } from "@/lib/scheduling";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Editorial Preview (Unpublished) | GovCorp News",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
    },
  },
};

interface PreviewPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function loadAuthorizedPreview(id: string, token?: string) {
  if (!/^[a-fA-F0-9]{24}$/.test(id)) {
    return null;
  }

  const nowMs = Date.now();
  const previewRecord = await prisma.articlePreview.findUnique({
    where: { id },
  });

  if (!previewRecord || previewRecord.expiresAt.getTime() <= nowMs) {
    return null;
  }

  let authorized = false;
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role || "editor";
  if (session?.user && ALLOWED_ADMIN_ROLES.includes(role)) {
    authorized = true;
  }

  if (!authorized && typeof token === "string" && token.trim()) {
    const providedHash = crypto
      .createHash("sha256")
      .update(token.trim(), "utf8")
      .digest("hex");
    if (timingSafeHexEqual(providedHash, previewRecord.tokenHash)) {
      authorized = true;
    }
  }

  if (!authorized) {
    return null;
  }

  try {
    const payload = JSON.parse(previewRecord.payloadJson) as ArticleData & {
      previewStatus?: string;
      scheduledDisplay?: string | null;
    };
    return {
      payload,
      expiresDisplay: formatUtcToIstParts(previewRecord.expiresAt).display,
    };
  } catch {
    return null;
  }
}

export default async function AdminArticlePreviewPage({
  params,
  searchParams,
}: PreviewPageProps) {
  const { id } = await params;
  const { token } = await searchParams;

  const loaded = await loadAuthorizedPreview(id, token);
  if (!loaded) {
    notFound();
  }

  const { payload, expiresDisplay } = loaded;

  return (
    <div className="min-h-screen bg-background">
      {/* Unindexable Editorial Preview Notice Bar */}
      <div className="sticky top-0 z-30 bg-navy text-white border-b-2 border-saffron px-4 py-2.5 shadow-md">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-saffron text-white font-extrabold uppercase tracking-wider text-[10px]">
              Preview Mode
            </span>
            <span className="font-semibold">
              Status: <span className="capitalize">{payload.previewStatus || "draft"}</span>
            </span>
            {payload.scheduledDisplay && (
              <span className="text-white/80">
                • Scheduled: {payload.scheduledDisplay}
              </span>
            )}
          </div>
          <div className="text-[11px] text-white/80">
            Not publicly visible or indexable • Link expires {expiresDisplay}
          </div>
        </div>
      </div>

      {/* Exact Public Article Rendering Component */}
      <ArticleView
        article={payload}
        relatedArticles={[]}
        lang="en"
        baseUrl={getBaseUrl()}
        isInitial={true}
      />
    </div>
  );
}
