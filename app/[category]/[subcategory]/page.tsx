import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import CategoryPage from "../page";
import prisma from "@/lib/prisma";
import { SITE_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";

export const revalidate = 300;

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
    openGraph: {
      title: `${title} | ${SITE_NAME}`,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      images: [
        {
          url: DEFAULT_OG_IMAGE,
          width: 1200,
          height: 630,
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

  return CategoryPage({
    params: Promise.resolve({ category: subcategorySlug }),
    searchParams,
  });
}
