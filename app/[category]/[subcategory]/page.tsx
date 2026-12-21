import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import CategoryPage from "../page";
import prisma from "@/lib/prisma";
import { getPublicArticleWhere } from "@/lib/visibility";
import {
  SITE_NAME,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_WIDTH,
  DEFAULT_OG_IMAGE_HEIGHT,
} from "@/lib/seo";

export const revalidate = 300;
const ITEMS_PER_PAGE = 8;

interface SubcategoryPageProps {
  params: Promise<{ category: string; subcategory: string }>;
  searchParams: Promise<{ page?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: SubcategoryPageProps): Promise<Metadata> {
  const { category: rawCategory, subcategory: rawSubcategory } = await params;
  const { page: rawPage } = await searchParams;
  const categorySlug = decodeURIComponent(rawCategory).toLowerCase().trim();
  const subcategorySlug = decodeURIComponent(rawSubcategory).toLowerCase().trim();
  const pageNum = Math.max(1, parseInt(rawPage || "1", 10) || 1);

  const subcategory = await prisma.category.findFirst({
    where: { slug: subcategorySlug },
    include: { parent: true },
  });

  if (!subcategory) {
    notFound();
  }

  const totalArticles = await prisma.article.count({
    where: {
      ...getPublicArticleWhere(),
      categoryId: subcategory.id,
    },
  });
  const totalPages = Math.max(1, Math.ceil(totalArticles / ITEMS_PER_PAGE));
  const shouldNoIndex = totalArticles === 0 || pageNum > totalPages;

  const titleText = subcategory.name;
  const baseTitle = `${titleText} News`;
  const title = pageNum > 1 ? `${baseTitle} — Page ${pageNum}` : baseTitle;
  const description = `Latest reporting, developments, and policy updates in ${titleText} on ${SITE_NAME}.`;
  const baseCanonical = subcategory.parent
    ? `/${subcategory.parent.slug}/${subcategory.slug}`
    : `/${categorySlug}/${subcategorySlug}`;
  const canonicalUrl = pageNum > 1 ? `${baseCanonical}?page=${pageNum}` : baseCanonical;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    ...(shouldNoIndex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: DEFAULT_OG_IMAGE_WIDTH,
          height: DEFAULT_OG_IMAGE_HEIGHT,
          alt: `${title} | ${SITE_NAME}`,
        },
      ],
      locale: "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function SubcategoryPage({
  params,
  searchParams,
}: SubcategoryPageProps) {
  const { category: rawCategory, subcategory: rawSubcategory } = await params;
  const { page: rawPage } = await searchParams;
  const categorySlug = decodeURIComponent(rawCategory).toLowerCase().trim();
  const subcategorySlug = decodeURIComponent(rawSubcategory).toLowerCase().trim();

  const subcategory = await prisma.category.findFirst({
    where: { slug: subcategorySlug },
    include: { parent: true },
  });

  if (!subcategory) {
    notFound();
  }

  if (!subcategory.parent) {
    permanentRedirect(`/${subcategory.slug}`);
  }

  if (subcategory.parent.slug !== categorySlug) {
    permanentRedirect(`/${subcategory.parent.slug}/${subcategory.slug}`);
  }

  if (rawPage === "1") {
    permanentRedirect(`/${subcategory.parent.slug}/${subcategory.slug}`);
  }

  return CategoryPage({
    params: Promise.resolve({ category: subcategorySlug }),
    searchParams,
  });
}
