"use client";

import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import TipTapEditor from "@/components/admin/TipTapEditor";
import ImageInsertModal from "@/components/admin/ImageInsertModal";
import ArticlePreviewModal from "@/components/admin/ArticlePreviewModal";
import ArticleSeoPanel from "@/components/admin/ArticleSeoPanel";
import { generateSlug } from "@/lib/validations/article";
import { validateImageUrlInput } from "@/lib/urlSafety";
import {
  computeWritingMetrics,
  type ArticleTemplate,
} from "@/lib/editorialTools";
import {
  formatUtcToIstParts,
  getDefaultFutureIstParts,
  parseIstDateTimeToUtc,
  validateScheduledPublishAt,
  type ArticleStatusValue,
} from "@/lib/scheduling";

function isValidImageUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== "string") return false;
  return validateImageUrlInput(url).valid;
}

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
}

interface CompanyOption {
  id: string;
  name: string;
  slug: string;
  sector?: string | null;
}

function findMatchingCategoryForSector(
  sector: string | null | undefined,
  categories: CategoryOption[]
): CategoryOption | null {
  if (!sector) return null;
  const normSector = sector.toLowerCase().replace(/&/g, "and").trim();

  // 1. Direct match on name or slug
  let match = categories.find((c) => {
    const normName = c.name.toLowerCase().replace(/&/g, "and").trim();
    return normName === normSector || c.slug === normSector;
  });
  if (match) return match;

  // 2. Token overlap (e.g. "Oil & Gas" matches "Oil & Gas", "Power" matches "Power & Energy", "Banking" matches "Banking & Financial Services")
  const tokens = normSector
    .split(/[\s,/]+/)
    .filter((t) => t.length > 2 && t !== "and" && t !== "the");

  if (tokens.length > 0) {
    match = categories.find((c) => {
      const normName = c.name.toLowerCase().replace(/&/g, "and");
      const normSlug = c.slug.toLowerCase();
      return tokens.some((tok) => normName.includes(tok) || normSlug.includes(tok));
    });
  }

  return match || null;
}

interface AuthorOption {
  id: string;
  name: string;
}

interface TagOption {
  id: string;
  name: string;
  slug: string;
}

interface CategoryApiItem {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
}

interface CompanyApiItem {
  id: string;
  name: string;
  slug: string;
  sector?: string | null;
}

interface AuthorApiItem {
  id: string;
  name: string;
}

interface TagApiItem {
  id: string;
  name: string;
  slug: string;
}

async function fetchAdminDropdownOptions(): Promise<{
  categories?: CategoryOption[];
  companies?: CompanyOption[];
  authors?: AuthorApiItem[];
  tags?: TagOption[];
}> {
  const [catRes, compRes, authRes, tagRes] = await Promise.all([
    fetch("/api/admin/categories"),
    fetch("/api/admin/companies"),
    fetch("/api/admin/authors"),
    fetch("/api/admin/tags"),
  ]);

  const result: {
    categories?: CategoryOption[];
    companies?: CompanyOption[];
    authors?: AuthorApiItem[];
    tags?: TagOption[];
  } = {};

  if (catRes.ok) {
    const catData = (await catRes.json()) as { categories?: CategoryApiItem[] };
    if (catData.categories) {
      result.categories = catData.categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        parentId: c.parentId ?? null,
      }));
    }
  }

  if (compRes.ok) {
    const compData = (await compRes.json()) as { companies?: CompanyApiItem[] };
    if (compData.companies) {
      result.companies = compData.companies.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        sector: c.sector || null,
      }));
    }
  }

  if (authRes.ok) {
    const authData = (await authRes.json()) as { authors?: AuthorApiItem[] };
    if (authData.authors) {
      result.authors = authData.authors.map((a) => ({
        id: a.id,
        name: a.name,
      }));
    }
  }

  if (tagRes.ok) {
    const tagData = (await tagRes.json()) as { tags?: TagApiItem[] };
    if (tagData.tags) {
      result.tags = tagData.tags.map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
      }));
    }
  }

  return result;
}

interface ArticleFormProps {
  initialData?: {
    id?: string;
    title?: string;
    titleHi?: string | null;
    slug?: string;
    summary?: string;
    summaryHi?: string | null;
    content?: string;
    contentHi?: string | null;
    imageUrl?: string | null;
    status?: string;
    publishedAt?: Date | string | null;
    scheduledPublishAt?: Date | string | null;
    scheduledAt?: Date | string | null;
    scheduledByEmail?: string | null;
    publishError?: string | null;
    updatedAt?: Date | string | null;
    seoTitle?: string | null;
    seoDescription?: string | null;
    focusKeyword?: string | null;
    canonicalUrl?: string | null;
    ogTitle?: string | null;
    ogDescription?: string | null;
    ogImageUrl?: string | null;
    imageAlt?: string | null;
    sourceAttribution?: string | null;
    imageCredit?: string | null;
    isSponsored?: boolean;
    sponsorName?: string | null;
    sponsorDisclosure?: string | null;
    isFeatured?: boolean;
    isTopStory?: boolean;
    topStoryOrder?: number;
    categoryId?: string | null;
    companyId?: string | null;
    authorId?: string | null;
    tags?: { name: string }[];
  };
  categories: CategoryOption[];
  companies: CompanyOption[];
  authors: AuthorOption[];
  isEdit?: boolean;
}

export default function ArticleForm({
  initialData,
  categories,
  companies,
  authors,
  isEdit = false,
}: ArticleFormProps) {
  const router = useRouter();

  // Live Options State (auto-refreshed live from database)
  const [liveCategories, setLiveCategories] = useState<CategoryOption[]>(categories);
  const [liveCompanies, setLiveCompanies] = useState<CompanyOption[]>(companies);
  const [liveAuthors, setLiveAuthors] = useState<AuthorOption[]>(authors);
  const [availableTags, setAvailableTags] = useState<TagOption[]>([]);
  const [refreshingOptions, setRefreshingOptions] = useState(false);

  // Form State
  const [title, setTitle] = useState(initialData?.title || "");
  const [slug, setSlug] = useState(initialData?.slug || "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(isEdit);
  const [summary, setSummary] = useState(initialData?.summary || "");
  const [content, setContent] = useState(initialData?.content || "");
  const [imageUrl, setImageUrl] = useState(initialData?.imageUrl || "");
  const initialIstSchedule = formatUtcToIstParts(initialData?.scheduledPublishAt);
  const initialStatus: ArticleStatusValue =
    initialData?.status === "published" || initialData?.status === "scheduled"
      ? initialData.status
      : "draft";

  const [status, setStatus] = useState<ArticleStatusValue>(initialStatus);
  const [scheduledDateIst, setScheduledDateIst] = useState(initialIstSchedule.date);
  const [scheduledTimeIst, setScheduledTimeIst] = useState(initialIstSchedule.time);
  const [categoryId, setCategoryId] = useState(initialData?.categoryId || "");
  const [companyId, setCompanyId] = useState(initialData?.companyId || "");
  const [authorId, setAuthorId] = useState(initialData?.authorId || "");
  const [isFeatured, setIsFeatured] = useState(initialData?.isFeatured ?? false);
  const [isTopStory, setIsTopStory] = useState(initialData?.isTopStory ?? false);
  const [topStoryOrder, setTopStoryOrder] = useState<number>(initialData?.topStoryOrder ?? 0);

  // SEO & Social Settings State (focusKeyword preserved transparently on save)
  const [seoTitle, setSeoTitle] = useState(initialData?.seoTitle || "");
  const [seoDescription, setSeoDescription] = useState(initialData?.seoDescription || "");
  const focusKeyword = initialData?.focusKeyword || "";
  const [canonicalUrl, setCanonicalUrl] = useState(initialData?.canonicalUrl || "");
  const [ogTitle, setOgTitle] = useState(initialData?.ogTitle || "");
  const [ogDescription, setOgDescription] = useState(initialData?.ogDescription || "");
  const [ogImageUrl, setOgImageUrl] = useState(initialData?.ogImageUrl || "");
  const [imageAlt, setImageAlt] = useState(initialData?.imageAlt || "");
  const [sourceAttribution, setSourceAttribution] = useState(initialData?.sourceAttribution || "");
  const [imageCredit, setImageCredit] = useState(initialData?.imageCredit || "");
  const [isSponsored, setIsSponsored] = useState(initialData?.isSponsored ?? false);
  const [sponsorName, setSponsorName] = useState(initialData?.sponsorName || "");
  const [sponsorDisclosure, setSponsorDisclosure] = useState(initialData?.sponsorDisclosure || "");

  // Tags State
  const [tagInput, setTagInput] = useState("");
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
  const tagComboboxRef = useRef<HTMLDivElement>(null);
  const [tags, setTags] = useState<string[]>(
    initialData?.tags?.map((t) => t.name) || []
  );

  useEffect(() => {
    if (!tagDropdownOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (tagComboboxRef.current && !tagComboboxRef.current.contains(e.target as Node)) {
        setTagDropdownOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTagDropdownOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [tagDropdownOpen]);

  // Live refresh of Categories, Companies, Authors, and Tags
  const refreshOptions = async () => {
    setRefreshingOptions(true);
    try {
      const next = await fetchAdminDropdownOptions();
      if (next.categories) setLiveCategories(next.categories);
      if (next.companies) setLiveCompanies(next.companies);
      if (next.authors) setLiveAuthors(next.authors);
      if (next.tags) setAvailableTags(next.tags);
    } catch (err) {
      console.error("Failed to live refresh dropdown options:", err);
    } finally {
      setRefreshingOptions(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    async function loadInitialOptions() {
      try {
        const next = await fetchAdminDropdownOptions();
        if (cancelled) return;
        if (next.categories) setLiveCategories(next.categories);
        if (next.companies) setLiveCompanies(next.companies);
        if (next.authors) setLiveAuthors(next.authors);
        if (next.tags) setAvailableTags(next.tags);
      } catch (err) {
        console.error("Failed to load initial dropdown options:", err);
      }
    }
    void loadInitialOptions();
    return () => {
      cancelled = true;
    };
  }, []);

  // UI & Editorial Workflow State
  const [showFeaturedMediaModal, setShowFeaturedMediaModal] = useState(false);
  const [showFeaturedUrlInput, setShowFeaturedUrlInput] = useState(false);
  const [showSlugEditor, setShowSlugEditor] = useState(false);
  const [publishChoice, setPublishChoice] = useState<"now" | "later">(
    initialStatus === "scheduled" ? "later" : "now"
  );
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<ArticleTemplate | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittingAction, setSubmittingAction] = useState<ArticleStatusValue | null>(null);
  const [confirmPublishModal, setConfirmPublishModal] = useState(false);
  const [confirmUnpublishModal, setConfirmUnpublishModal] = useState(false);
  const [confirmCancelScheduleModal, setConfirmCancelScheduleModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string[]>>({});

  // Writing Metrics (word count, reading time, character counts)
  const metrics = useMemo(
    () => computeWritingMetrics({ title, summary, content }),
    [title, summary, content]
  );

  // Autosave, Local Draft Recovery & Dirty Tracking
  const draftStorageKey = `govcorp_editorial_draft_${isEdit && initialData?.id ? initialData.id : "new"}`;
  const [baselineSnapshot, setBaselineSnapshot] = useState(() =>
    JSON.stringify({
      title: initialData?.title || "",
      slug: initialData?.slug || "",
      summary: initialData?.summary || "",
      content: initialData?.content || "",
      imageUrl: initialData?.imageUrl || "",
      categoryId: initialData?.categoryId || "",
      companyId: initialData?.companyId || "",
      authorId: initialData?.authorId || "",
      tags: initialData?.tags?.map((t) => t.name) || [],
      isFeatured: initialData?.isFeatured ?? false,
      isTopStory: initialData?.isTopStory ?? false,
      topStoryOrder: initialData?.topStoryOrder ?? 0,
      seoTitle: initialData?.seoTitle || "",
      seoDescription: initialData?.seoDescription || "",
      focusKeyword: initialData?.focusKeyword || "",
      canonicalUrl: initialData?.canonicalUrl || "",
      ogTitle: initialData?.ogTitle || "",
      ogDescription: initialData?.ogDescription || "",
      ogImageUrl: initialData?.ogImageUrl || "",
      imageAlt: initialData?.imageAlt || "",
      sourceAttribution: initialData?.sourceAttribution || "",
      imageCredit: initialData?.imageCredit || "",
      isSponsored: initialData?.isSponsored ?? false,
      sponsorName: initialData?.sponsorName || "",
      sponsorDisclosure: initialData?.sponsorDisclosure || "",
    })
  );
  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        title,
        slug,
        summary,
        content,
        imageUrl,
        categoryId,
        companyId,
        authorId,
        tags,
        isFeatured,
        isTopStory,
        topStoryOrder,
        seoTitle,
        seoDescription,
        focusKeyword,
        canonicalUrl,
        ogTitle,
        ogDescription,
        ogImageUrl,
        imageAlt,
        sourceAttribution,
        imageCredit,
        isSponsored,
        sponsorName,
        sponsorDisclosure,
      }),
    [
      title,
      slug,
      summary,
      content,
      imageUrl,
      categoryId,
      companyId,
      authorId,
      tags,
      isFeatured,
      isTopStory,
      topStoryOrder,
      seoTitle,
      seoDescription,
      focusKeyword,
      canonicalUrl,
      ogTitle,
      ogDescription,
      ogImageUrl,
      imageAlt,
      sourceAttribution,
      imageCredit,
      isSponsored,
      sponsorName,
      sponsorDisclosure,
    ]
  );
  const isDirty = currentSnapshot !== baselineSnapshot;

  const serverUpdatedAtRef = useRef<string | null>(
    initialData?.updatedAt ? new Date(initialData.updatedAt).toISOString() : null
  );
  const [autosaveStatus, setAutosaveStatus] = useState<
    "idle" | "saving" | "saved" | "conflict" | "error"
  >("idle");
  const [autosaveMessage, setAutosaveMessage] = useState<string | null>(null);
  const [recoverableDraft, setRecoverableDraft] = useState<{
    title: string;
    slug: string;
    summary: string;
    content: string;
    imageUrl: string;
    tags: string[];
    savedAt: string;
  } | null>(null);

  // Check localStorage for a newer recoverable draft on mount
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      try {
        const raw = localStorage.getItem(draftStorageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return;
        const differsFromInitial =
          (parsed.title || "") !== (initialData?.title || "") ||
          (parsed.summary || "") !== (initialData?.summary || "") ||
          (parsed.content || "") !== (initialData?.content || "") ||
          (parsed.imageUrl || "") !== (initialData?.imageUrl || "");
        if (differsFromInitial && (parsed.title || parsed.content)) {
          setRecoverableDraft(parsed);
        }
      } catch {
        // Ignore corrupted local backup
      }
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draftStorageKey, initialData?.content, initialData?.imageUrl, initialData?.summary, initialData?.title]);

  // Debounced localStorage draft backup
  useEffect(() => {
    if (!isDirty || submitting) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(
          draftStorageKey,
          JSON.stringify({
            title,
            slug,
            summary,
            content,
            imageUrl,
            tags,
            savedAt: new Date().toISOString(),
          })
        );
      } catch {
        // Ignore storage quota issues cleanly
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [isDirty, submitting, draftStorageKey, title, slug, summary, content, imageUrl, tags]);

  // Debounced server autosave strictly for existing DRAFT articles (never scheduled/published)
  useEffect(() => {
    if (
      !isEdit ||
      !initialData?.id ||
      initialData?.status !== "draft" ||
      status !== "draft" ||
      !isDirty ||
      submitting ||
      autosaveStatus === "conflict"
    ) {
      return;
    }

    const timer = window.setTimeout(async () => {
      setAutosaveStatus("saving");
      try {
        const res = await fetch(`/api/admin/articles/${initialData.id}/autosave`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            slug: slug.trim(),
            summary: summary.trim(),
            content,
            imageUrl: imageUrl.trim() || null,
            categoryId: categoryId || null,
            companyId: companyId || null,
            authorId: authorId || null,
            tags,
            isFeatured,
            isTopStory,
            topStoryOrder: Number(topStoryOrder) || 0,
            seoTitle: seoTitle.trim() || null,
            seoDescription: seoDescription.trim() || null,
            focusKeyword: focusKeyword.trim() || null,
            canonicalUrl: canonicalUrl.trim() || null,
            ogTitle: ogTitle.trim() || null,
            ogDescription: ogDescription.trim() || null,
            ogImageUrl: ogImageUrl.trim() || null,
            imageAlt: imageAlt.trim() || null,
            sourceAttribution: sourceAttribution.trim() || null,
            imageCredit: imageCredit.trim() || null,
            isSponsored,
            sponsorName: isSponsored ? sponsorName.trim() || null : null,
            sponsorDisclosure: isSponsored ? sponsorDisclosure.trim() || null : null,
            expectedUpdatedAt: serverUpdatedAtRef.current,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 409) {
          setAutosaveStatus("conflict");
          setAutosaveMessage(
            data.error || "Draft modified in another tab/session. Autosave paused."
          );
          return;
        }
        if (!res.ok) {
          setAutosaveStatus("error");
          setAutosaveMessage(data.error || "Autosave could not sync.");
          return;
        }
        if (data.updatedAt) {
          serverUpdatedAtRef.current = data.updatedAt;
        }
        setBaselineSnapshot(currentSnapshot);
        setAutosaveStatus("saved");
        setAutosaveMessage(
          `Saved draft at ${new Date().toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Asia/Kolkata",
          })} IST`
        );
      } catch {
        setAutosaveStatus("error");
        setAutosaveMessage("Network issue during draft autosave.");
      }
    }, 4500);

    return () => window.clearTimeout(timer);
  }, [
    isEdit,
    initialData?.id,
    initialData?.status,
    status,
    isDirty,
    submitting,
    autosaveStatus,
    title,
    slug,
    summary,
    content,
    imageUrl,
    categoryId,
    companyId,
    authorId,
    tags,
    isFeatured,
    isTopStory,
    topStoryOrder,
    seoTitle,
    seoDescription,
    focusKeyword,
    canonicalUrl,
    ogTitle,
    ogDescription,
    ogImageUrl,
    imageAlt,
    sourceAttribution,
    imageCredit,
    isSponsored,
    sponsorName,
    sponsorDisclosure,
    currentSnapshot,
  ]);

  // Warn before closing or reloading tab with unsaved changes
  useEffect(() => {
    if (!isDirty || submitting) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty, submitting]);

  const applyEditorialTemplate = useCallback(
    (tpl: ArticleTemplate) => {
      setContent(tpl.html);
      if (!summary.trim() && tpl.suggestedSummary) {
        setSummary(tpl.suggestedSummary);
      }
      setPendingTemplate(null);
    },
    [summary]
  );

  const handleSelectTemplateFromEditor = (tpl: ArticleTemplate) => {
    if (metrics.wordCount >= 5) {
      setPendingTemplate(tpl);
      return;
    }
    applyEditorialTemplate(tpl);
  };

  // Auto-generate slug from title
  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    if (!slugManuallyEdited) {
      const generated = generateSlug(newTitle);
      if (generated) {
        setSlug(generated);
      } else if (newTitle.trim()) {
        // Fallback for non-ASCII / Hindi titles
        setSlug(`hindi-news-${Date.now().toString(36)}`);
      }
    }
  };

  // Tag Management (strip accidental duplicate leading # while keeping DB selection exact)
  const formatTagLabel = (raw: string) => `#${raw.replace(/^#+/, "").trim()}`;
  const addTagValue = (rawVal: string) => {
    const cleaned = rawVal.trim().replace(/^,+|,+$/g, "");
    if (!cleaned) return;
    const normalized = cleaned.replace(/^#+/, "").trim();
    if (!normalized) return;
    const alreadyExists = tags.some(
      (t) => t.replace(/^#+/, "").trim().toLowerCase() === normalized.toLowerCase()
    );
    if (!alreadyExists) {
      setTags([...tags, normalized]);
    }
    setTagInput("");
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTagValue(tagInput);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSelectPublishLater = () => {
    setPublishChoice("later");
    setStatus("scheduled");
    if (!scheduledDateIst || !scheduledTimeIst) {
      const defaults = getDefaultFutureIstParts();
      setScheduledDateIst(defaults.date);
      setScheduledTimeIst(defaults.time);
    }
  };

  const handleSelectPublishNowChoice = () => {
    setPublishChoice("now");
    setStatus(isEdit && initialStatus === "published" ? "published" : "draft");
  };

  const requestPublishNow = () => {
    if (isEdit && initialData?.status === "scheduled") {
      setConfirmPublishModal(true);
      return;
    }
    void handleSubmit("published");
  };

  // Form Submission
  const handleSubmit = async (submitStatus: ArticleStatusValue) => {
    setError(null);
    setSuccessMessage(null);
    setValidationErrors({});

    if (submitStatus === "scheduled") {
      const parsedUtc = parseIstDateTimeToUtc(scheduledDateIst, scheduledTimeIst);
      const scheduleCheck = validateScheduledPublishAt(parsedUtc);
      if (!scheduleCheck.valid) {
        setValidationErrors({ scheduledPublishAt: [scheduleCheck.error] });
        setError(scheduleCheck.error);
        return;
      }
    }

    setSubmitting(true);
    setSubmittingAction(submitStatus);
    setConfirmPublishModal(false);

    const payload = {
      title: title.trim(),
      slug: slug.trim(),
      summary: summary.trim(),
      content: content.trim(),
      imageUrl: imageUrl.trim() || null,
      status: submitStatus,
      ...(submitStatus === "scheduled"
        ? {
          scheduledDateIst: scheduledDateIst.trim(),
          scheduledTimeIst: scheduledTimeIst.trim(),
        }
        : {}),
      isFeatured,
      isTopStory,
      topStoryOrder: Number(topStoryOrder) || 0,
      seoTitle: seoTitle.trim() || null,
      seoDescription: seoDescription.trim() || null,
      focusKeyword: focusKeyword.trim() || null,
      canonicalUrl: canonicalUrl.trim() || null,
      ogTitle: ogTitle.trim() || null,
      ogDescription: ogDescription.trim() || null,
      ogImageUrl: ogImageUrl.trim() || null,
      imageAlt: imageAlt.trim() || null,
      sourceAttribution: sourceAttribution.trim() || null,
      imageCredit: imageCredit.trim() || null,
      isSponsored,
      sponsorName: isSponsored ? sponsorName.trim() || null : null,
      sponsorDisclosure: isSponsored ? sponsorDisclosure.trim() || null : null,
      categoryId: categoryId || null,
      companyId: companyId || null,
      authorId: authorId || null,
      tags,
    };

    try {
      const url = isEdit
        ? `/api/admin/articles/${initialData?.id}`
        : "/api/admin/articles";
      const method = isEdit ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await res.json();

      if (!res.ok) {
        if (result.details) {
          setValidationErrors(result.details);
          setError(result.error || "Please review the highlighted form errors below.");
        } else {
          setError(result.error || "Something went wrong while saving the article.");
        }
      } else {
        try {
          localStorage.removeItem(draftStorageKey);
        } catch {
          // ignore
        }
        setBaselineSnapshot(currentSnapshot);
        setStatus(submitStatus);
        setSuccessMessage(result.message || "Article saved successfully.");
        router.push("/admin/articles");
        router.refresh();
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
      setSubmittingAction(null);
    }
  };

  // Organize categories into hierarchical tree using liveCategories
  const parentCategories = liveCategories.filter((c) => !c.parentId);
  const childCategories = liveCategories.filter((c) => c.parentId);

  // Sector-Category matching logic
  const handleCompanyChange = (newCompanyId: string) => {
    setCompanyId(newCompanyId);
    if (!newCompanyId) return;

    const comp = liveCompanies.find((c) => c.id === newCompanyId);
    if (comp && comp.sector) {
      const suggested = findMatchingCategoryForSector(comp.sector, liveCategories);
      if (suggested && !categoryId) {
        setCategoryId(suggested.id);
      }
    }
  };

  const selectedCompany = liveCompanies.find((c) => c.id === companyId);
  const selectedCategory = liveCategories.find((c) => c.id === categoryId);
  const suggestedCategory = selectedCompany?.sector
    ? findMatchingCategoryForSector(selectedCompany.sector, liveCategories)
    : null;

  const hasSectorMismatch = Boolean(
    selectedCompany?.sector &&
    suggestedCategory &&
    categoryId &&
    categoryId !== suggestedCategory.id
  );
  const hasMissingCategoryWithCompany = Boolean(
    selectedCompany?.sector && suggestedCategory && !categoryId
  );
  const hasMatchingCategory = Boolean(
    selectedCompany?.sector &&
    suggestedCategory &&
    categoryId === suggestedCategory.id
  );

  const previewUtc =
    scheduledDateIst && scheduledTimeIst
      ? parseIstDateTimeToUtc(scheduledDateIst, scheduledTimeIst)
      : null;
  const previewIstDisplay = previewUtc ? formatUtcToIstParts(previewUtc).display : null;
  const todayIstDate = formatUtcToIstParts(new Date()).date;
  const wasExistingScheduled = Boolean(isEdit && initialStatus === "scheduled");
  const wasExistingPublished = Boolean(isEdit && initialStatus === "published");
  const publishedIst = formatUtcToIstParts(initialData?.publishedAt);

  const saveStatusNode =
    autosaveStatus === "saving" ? (
      <span className="text-navy font-medium">Saving draft...</span>
    ) : autosaveStatus === "saved" && autosaveMessage ? (
      <span className="text-emerald-700 font-medium">{autosaveMessage}</span>
    ) : isDirty ? (
      <span className="text-amber-700 font-medium">Unsaved changes</span>
    ) : (
      <span className="text-gray-400">Saved</span>
    );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (wasExistingPublished) {
          void handleSubmit("published");
        } else if (wasExistingScheduled || publishChoice === "later") {
          void handleSubmit("scheduled");
        } else {
          void handleSubmit("published");
        }
      }}
      className="space-y-4 font-sans pb-8"
    >
      {/* Top Action Strip: Status, Sync State & Preview */}
      <div className="bg-white px-4 py-2.5 rounded-xl border border-gray-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {wasExistingPublished ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              Published
            </span>
          ) : wasExistingScheduled ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
              Scheduled {initialIstSchedule.display !== "—" ? `• ${initialIstSchedule.display}` : ""}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-saffron" />
              Draft
            </span>
          )}
          <span className="text-gray-300 hidden sm:inline">|</span>
          <span className="text-xs">{saveStatusNode}</span>
        </div>

        <button
          type="button"
          onClick={() => setShowPreviewModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-navy/25 bg-navy/5 hover:bg-navy/10 text-navy text-xs font-semibold transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
          <span>Preview</span>
        </button>
      </div>

      {/* Top Banner Alerts */}
      {recoverableDraft && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3 shadow-2xs">
          <div>
            <strong className="font-semibold">Unsaved local draft backup found</strong>{" "}
            <span className="text-amber-800">
              (saved {formatUtcToIstParts(recoverableDraft.savedAt).display})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (recoverableDraft.title) setTitle(recoverableDraft.title);
                if (recoverableDraft.slug) setSlug(recoverableDraft.slug);
                if (recoverableDraft.summary) setSummary(recoverableDraft.summary);
                if (recoverableDraft.content) setContent(recoverableDraft.content);
                if (recoverableDraft.imageUrl) setImageUrl(recoverableDraft.imageUrl);
                if (Array.isArray(recoverableDraft.tags)) setTags(recoverableDraft.tags);
                setRecoverableDraft(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-navy text-white font-semibold text-xs hover:bg-navy/90 cursor-pointer"
            >
              Restore Draft
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.removeItem(draftStorageKey);
                } catch {
                  // ignore
                }
                setRecoverableDraft(null);
              }}
              className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-amber-900 font-semibold text-xs hover:bg-amber-100 cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {autosaveStatus === "conflict" && autosaveMessage && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs sm:text-sm flex items-center justify-between gap-3">
          <span>
            <strong>Editing conflict:</strong> {autosaveMessage}
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-3 py-1 rounded bg-red-600 text-white font-semibold text-xs shrink-0 cursor-pointer"
          >
            Reload Latest
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2.5 shadow-2xs">
          <span>{successMessage}</span>
        </div>
      )}

      {initialData?.publishError && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs sm:text-sm">
          <strong className="font-semibold">Scheduled publish issue:</strong>{" "}
          {initialData.publishError}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-3 shadow-2xs">
          <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <div className="font-semibold">{error}</div>
            {Object.keys(validationErrors).length > 0 && (
              <ul className="mt-1.5 list-disc list-inside space-y-0.5 text-xs text-red-600">
                {Object.entries(validationErrors).map(([field, msgs]) => (
                  <li key={field}>
                    <strong className="capitalize">{field}:</strong> {msgs.join(", ")}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Main Grid: ~70% Writing Column + Fixed-Proportion Settings Column */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_316px] xl:grid-cols-[minmax(0,1fr)_344px] gap-5 items-start">
        {/* LEFT WRITING COLUMN (~70%) */}
        <div className="min-w-0 space-y-4">
          {/* Article Title + URL Preview & Short Summary */}
          <div className="bg-white p-4 sm:p-5 rounded-xl border border-gray-200 shadow-2xs space-y-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="title" className="block text-xs font-semibold text-gray-700">
                  Article Title <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-gray-400">
                  {metrics.titleCharCount} / 300
                </span>
              </div>
              <input
                id="title"
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Write a clear, accurate headline..."
                className="w-full px-3.5 py-2.5 text-base font-medium border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-navy placeholder-gray-400 transition-all"
              />
              {validationErrors.title && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.title[0]}</p>
              )}

              {/* Compact URL Preview with Optional Edit URL */}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <span className="font-medium">URL:</span>
                <span className="font-mono text-[11px] text-gray-600 truncate max-w-full">
                  /article/{slug || "auto-generated-from-headline"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSlugEditor((prev) => !prev)}
                  className="text-[11px] font-semibold text-navy hover:text-saffron underline cursor-pointer"
                >
                  {showSlugEditor ? "Done" : "Edit URL"}
                </button>
              </div>

              {showSlugEditor && (
                <div className="mt-2 flex items-center rounded-lg border border-gray-300 bg-gray-50 overflow-hidden focus-within:ring-2 focus-within:ring-navy/30 focus-within:border-navy">
                  <span className="px-3 text-xs text-gray-400 font-mono select-none">
                    /article/
                  </span>
                  <input
                    id="slug"
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlug(generateSlug(e.target.value));
                      setSlugManuallyEdited(true);
                    }}
                    placeholder="article-url-slug"
                    className="w-full px-2 py-1.5 text-xs font-mono bg-white outline-none text-gray-800"
                  />
                </div>
              )}
              {validationErrors.slug && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.slug[0]}</p>
              )}
            </div>

            <div className="pt-4 border-t border-gray-100">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="summary" className="block text-xs font-semibold text-gray-700">
                  Short Summary <span className="text-red-500">*</span>
                </label>
                <span className="text-[11px] text-gray-400">
                  {metrics.summaryCharCount} / 1000
                </span>
              </div>
              <textarea
                id="summary"
                rows={2}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Brief summary shown on cards and previews..."
                className="w-full px-3.5 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800 transition-all"
              />
              {validationErrors.summary && (
                <p className="mt-1 text-xs text-red-600">{validationErrors.summary[0]}</p>
              )}
            </div>
          </div>

          {/* Primary Focus: Article Content Editor */}
          <div className="bg-white p-4 sm:p-5 rounded-xl border border-gray-200 shadow-2xs space-y-2">
            <label className="block text-xs font-semibold text-gray-700">
              Article Content <span className="text-red-500">*</span>
            </label>

            <TipTapEditor
              value={content}
              onChange={setContent}
              wordCount={metrics.wordCount}
              readingTimeMinutes={metrics.readingTimeMinutes}
              saveStatusNode={saveStatusNode}
              onSelectTemplate={handleSelectTemplateFromEditor}
            />

            {validationErrors.content && (
              <p className="mt-1 text-xs text-red-600">{validationErrors.content[0]}</p>
            )}
          </div>

          {/* Collapsed Automatic SEO Settings */}
          <ArticleSeoPanel
            title={title}
            slug={slug}
            summary={summary}
            content={content}
            featuredImageUrl={imageUrl}
            seoTitle={seoTitle}
            onSeoTitleChange={setSeoTitle}
            seoDescription={seoDescription}
            onSeoDescriptionChange={setSeoDescription}
            canonicalUrl={canonicalUrl}
            onCanonicalUrlChange={setCanonicalUrl}
            ogTitle={ogTitle}
            onOgTitleChange={setOgTitle}
            ogDescription={ogDescription}
            onOgDescriptionChange={setOgDescription}
            ogImageUrl={ogImageUrl}
            onOgImageUrlChange={setOgImageUrl}
            validationErrors={validationErrors}
          />

          {/* Collapsed Attribution & Disclosure */}
          <details className="bg-white rounded-xl border border-gray-200 shadow-2xs group">
            <summary className="px-5 py-3.5 cursor-pointer list-none flex items-center justify-between gap-3 text-sm font-semibold text-navy select-none bg-slate-50/70 hover:bg-slate-100/70 transition-colors rounded-xl">
              <span>Attribution &amp; Disclosure (Optional)</span>
              <span className="text-xs font-medium text-gray-500">
                {isSponsored
                  ? "Sponsored disclosure active"
                  : sourceAttribution.trim()
                    ? "Attributed"
                    : "Optional"}
              </span>
            </summary>
            <div className="px-5 pb-5 pt-4 border-t border-gray-200 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sourceAttribution" className="block text-xs font-semibold text-gray-700 mb-1">
                    Source / Agency Attribution
                  </label>
                  <input
                    id="sourceAttribution"
                    type="text"
                    maxLength={300}
                    value={sourceAttribution}
                    onChange={(e) => setSourceAttribution(e.target.value)}
                    placeholder="e.g., PIB Release / Exchange Filing / Staff Reporting"
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
                  />
                </div>

                <div>
                  <label htmlFor="imageCredit" className="block text-xs font-semibold text-gray-700 mb-1">
                    Featured Image Credit
                  </label>
                  <input
                    id="imageCredit"
                    type="text"
                    maxLength={200}
                    value={imageCredit}
                    onChange={(e) => setImageCredit(e.target.value)}
                    placeholder="e.g., Photo via PIB / Company Press Kit"
                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 space-y-3">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSponsored}
                    onChange={(e) => setIsSponsored(e.target.checked)}
                    className="w-4 h-4 mt-0.5 text-navy rounded border-gray-300 focus:ring-navy cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-semibold text-navy block">
                      Mark as Sponsored / Partner Content
                    </span>
                    <span className="text-[11px] text-gray-500 block">
                      Displays a clear sponsored disclosure banner on the public article.
                    </span>
                  </div>
                </label>

                {isSponsored && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6">
                    <div>
                      <label htmlFor="sponsorName" className="block text-xs font-semibold text-gray-700 mb-1">
                        Sponsor / Partner Organisation
                      </label>
                      <input
                        id="sponsorName"
                        type="text"
                        maxLength={200}
                        value={sponsorName}
                        onChange={(e) => setSponsorName(e.target.value)}
                        placeholder="Organisation name"
                        className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
                      />
                    </div>
                    <div>
                      <label htmlFor="sponsorDisclosure" className="block text-xs font-semibold text-gray-700 mb-1">
                        Custom Disclosure Note (Optional)
                      </label>
                      <input
                        id="sponsorDisclosure"
                        type="text"
                        maxLength={500}
                        value={sponsorDisclosure}
                        onChange={(e) => setSponsorDisclosure(e.target.value)}
                        placeholder="Optional custom note"
                        className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </details>
        </div>

        {/* RIGHT SETTINGS COLUMN */}
        <div className="min-w-0 space-y-4">
          {/* Publishing Card */}
          <div className="bg-white p-4 sm:p-5 rounded-xl border border-gray-200 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h3 className="text-sm font-bold text-navy">
                Publishing
              </h3>
              {wasExistingPublished && publishedIst.display !== "—" && (
                <span className="text-[11px] text-gray-500">
                  {publishedIst.display}
                </span>
              )}
            </div>

            {/* Lifecycle Option A: New or Existing Draft */}
            {!wasExistingScheduled && !wasExistingPublished && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Publish timing">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={publishChoice === "now"}
                    onClick={handleSelectPublishNowChoice}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      publishChoice === "now"
                        ? "bg-navy text-white border-navy"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Publish now
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={publishChoice === "later"}
                    onClick={handleSelectPublishLater}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      publishChoice === "later"
                        ? "bg-navy text-white border-navy"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    Schedule for later
                  </button>
                </div>

                {publishChoice === "later" && (
                  <div className="p-3.5 rounded-lg bg-slate-50 border border-gray-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-navy">Publish Date &amp; Time</span>
                      <span className="text-[11px] font-semibold text-indigo-700">IST</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="scheduled-date-ist" className="block text-[11px] text-gray-600 mb-1">
                          Date (IST)
                        </label>
                        <input
                          id="scheduled-date-ist"
                          type="date"
                          min={todayIstDate}
                          value={scheduledDateIst}
                          onChange={(e) => setScheduledDateIst(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white text-gray-800 focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="scheduled-time-ist" className="block text-[11px] text-gray-600 mb-1">
                          Time (IST)
                        </label>
                        <input
                          id="scheduled-time-ist"
                          type="time"
                          value={scheduledTimeIst}
                          onChange={(e) => setScheduledTimeIst(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs border border-gray-300 rounded-md bg-white text-gray-800 focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none"
                        />
                      </div>
                    </div>
                    {previewIstDisplay && (
                      <p className="text-[11px] text-gray-600">
                        Publishes automatically at <span className="font-semibold text-navy">{previewIstDisplay}</span>
                      </p>
                    )}
                    {validationErrors.scheduledPublishAt && (
                      <p className="text-[11px] text-red-600 font-medium">
                        {validationErrors.scheduledPublishAt[0]}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Lifecycle Option B: Existing Scheduled */}
            {wasExistingScheduled && (
              <div className="p-3.5 rounded-lg bg-indigo-50/60 border border-indigo-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-indigo-950">
                    Scheduled Publication
                  </span>
                  <span className="px-2 py-0.5 rounded bg-white border border-indigo-200 text-[11px] font-semibold text-indigo-800">
                    IST
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="scheduled-date-ist" className="block text-[11px] text-gray-600 mb-1">
                      Date (IST)
                    </label>
                    <input
                      id="scheduled-date-ist"
                      type="date"
                      min={todayIstDate}
                      value={scheduledDateIst}
                      onChange={(e) => setScheduledDateIst(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-indigo-200 rounded-md bg-white text-gray-800 focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="scheduled-time-ist" className="block text-[11px] text-gray-600 mb-1">
                      Time (IST)
                    </label>
                    <input
                      id="scheduled-time-ist"
                      type="time"
                      value={scheduledTimeIst}
                      onChange={(e) => setScheduledTimeIst(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-indigo-200 rounded-md bg-white text-gray-800 focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none"
                    />
                  </div>
                </div>
                {previewIstDisplay && (
                  <p className="text-[11px] text-indigo-900">
                    Scheduled for: <span className="font-semibold">{previewIstDisplay}</span>
                  </p>
                )}
                {validationErrors.scheduledPublishAt && (
                  <p className="text-[11px] text-red-600 font-medium">
                    {validationErrors.scheduledPublishAt[0]}
                  </p>
                )}
              </div>
            )}

            {/* Lifecycle Option C: Existing Published */}
            {wasExistingPublished && (
              <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-900">Status: Published</span>
                {publishedIst.display !== "—" && (
                  <span className="text-emerald-800">{publishedIst.display}</span>
                )}
              </div>
            )}

            {/* Placement Checkboxes */}
            <div className="pt-2 border-t border-gray-100 space-y-2.5">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 text-navy rounded border-gray-300 focus:ring-navy cursor-pointer"
                />
                <span className="text-xs font-medium text-gray-800">
                  Featured Story
                </span>
              </label>

              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTopStory}
                  onChange={(e) => setIsTopStory(e.target.checked)}
                  className="w-4 h-4 text-navy rounded border-gray-300 focus:ring-navy cursor-pointer"
                />
                <span className="text-xs font-medium text-gray-800">
                  Top Stories
                </span>
              </label>

              {isTopStory && (
                <div className="pl-6 flex items-center gap-2">
                  <label htmlFor="topStoryOrder" className="text-xs text-gray-600">
                    Order:
                  </label>
                  <input
                    id="topStoryOrder"
                    type="number"
                    min="0"
                    max="100"
                    value={topStoryOrder}
                    onChange={(e) => setTopStoryOrder(parseInt(e.target.value, 10) || 0)}
                    className="w-16 px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-navy"
                  />
                </div>
              )}
            </div>

            {/* Single Primary Action + Clean Secondary Actions */}
            <div className="pt-3 border-t border-gray-100 space-y-2">
              {!wasExistingScheduled && !wasExistingPublished && (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      void handleSubmit(publishChoice === "later" ? "scheduled" : "published")
                    }
                    className="w-full py-2.5 px-4 bg-navy hover:bg-navy/90 text-white rounded-lg text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                  >
                    {submitting && submittingAction !== "draft"
                      ? publishChoice === "later"
                        ? "Scheduling..."
                        : "Publishing..."
                      : publishChoice === "later"
                        ? "Schedule Article"
                        : "Publish Article"}
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmit("draft")}
                    className="w-full py-2 px-4 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && submittingAction === "draft" ? "Saving..." : "Save Draft"}
                  </button>
                </>
              )}

              {wasExistingScheduled && (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmit("scheduled")}
                    className="w-full py-2.5 px-4 bg-navy hover:bg-navy/90 text-white rounded-lg text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                  >
                    {submitting && submittingAction === "scheduled"
                      ? "Updating..."
                      : "Update Schedule"}
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={requestPublishNow}
                    className="w-full py-2 px-4 bg-white border border-gray-300 hover:bg-gray-50 text-navy rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Publish Now
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmCancelScheduleModal(true)}
                    className="w-full py-2 px-4 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Cancel Schedule
                  </button>
                </>
              )}

              {wasExistingPublished && (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleSubmit("published")}
                    className="w-full py-2.5 px-4 bg-navy hover:bg-navy/90 text-white rounded-lg text-xs font-semibold transition-all disabled:opacity-50 cursor-pointer shadow-xs"
                  >
                    {submitting && submittingAction === "published"
                      ? "Updating..."
                      : "Update Article"}
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmUnpublishModal(true)}
                    className="w-full py-2 px-4 bg-white border border-gray-300 hover:bg-red-50 hover:border-red-300 hover:text-red-700 text-gray-700 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    Unpublish
                  </button>
                </>
              )}

              <Link
                href="/admin/articles"
                onClick={(e) => {
                  if (
                    isDirty &&
                    !window.confirm(
                      "You have unsaved changes. Leave the editor and discard unsaved edits?"
                    )
                  ) {
                    e.preventDefault();
                  }
                }}
                className="block text-center text-xs text-gray-500 hover:text-navy pt-1 transition-colors"
              >
                Cancel
              </Link>
            </div>
          </div>

          {/* Featured Image Card */}
          <div className="bg-white p-4 sm:p-5 rounded-xl border border-gray-200 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-navy pb-2 border-b border-gray-100">
              Featured Image
            </h3>

            {isValidImageUrl(imageUrl) ? (
              <div className="space-y-2.5">
                <div className="relative aspect-16/10 w-full rounded-lg overflow-hidden bg-gray-100 border border-gray-200">
                  <Image
                    src={imageUrl}
                    alt={imageAlt || "Featured image preview"}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setShowFeaturedMediaModal(true)}
                    className="py-1.5 px-3 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-navy cursor-pointer"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    className="py-1.5 px-3 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-5 text-center bg-gray-50/50 space-y-2.5">
                <svg className="w-7 h-7 text-gray-400 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <button
                  type="button"
                  onClick={() => setShowFeaturedMediaModal(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-navy hover:bg-navy/90 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  Upload Image
                </button>
              </div>
            )}

            <div>
              <label htmlFor="featured-image-alt" className="block text-xs font-semibold text-gray-700 mb-1">
                Image description (Alt text)
              </label>
              <input
                id="featured-image-alt"
                type="text"
                maxLength={300}
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Describe what the image shows"
                className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800"
              />
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowFeaturedUrlInput((prev) => !prev)}
                className="text-xs font-semibold text-navy hover:text-saffron underline cursor-pointer"
              >
                {showFeaturedUrlInput ? "Hide Image URL" : "Image URL"}
              </button>
              {showFeaturedUrlInput && (
                <div className="mt-2">
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-700"
                  />
                  {imageUrl.trim() && !isValidImageUrl(imageUrl) && (
                    <p className="mt-1 text-[11px] text-red-600">
                      Enter a valid HTTPS image URL or site path.
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Article Details Card */}
          <div className="bg-white p-4 sm:p-5 rounded-xl border border-gray-200 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100">
              <h3 className="text-sm font-bold text-navy">
                Article Details
              </h3>
              <button
                type="button"
                onClick={refreshOptions}
                disabled={refreshingOptions}
                className="p-1.5 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-navy hover:text-saffron transition-colors cursor-pointer disabled:opacity-50"
                title="Refresh categories, companies, authors, and tags"
                aria-label="Refresh options"
              >
                <svg
                  className={`w-3.5 h-3.5 ${refreshingOptions ? "animate-spin text-saffron" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
              </button>
            </div>

            {/* Category */}
            <div>
              <label htmlFor="category" className="block text-xs font-semibold text-gray-700 mb-1">
                Category
              </label>
              <select
                id="category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={`w-full px-3 py-2 text-xs border rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800 bg-white transition-colors ${
                  hasSectorMismatch ? "border-amber-400 bg-amber-50/20" : "border-gray-300"
                }`}
              >
                <option value="">-- Select Category --</option>
                {parentCategories.map((parent) => {
                  const subs = childCategories.filter((c) => c.parentId === parent.id);
                  const isHindiSection = parent.slug === "hindi-news" || parent.name === "हिन्दी न्यूज़";
                  const label = isHindiSection ? `${parent.name} (Hindi News)` : parent.name;
                  return (
                    <optgroup key={parent.id} label={label}>
                      {subs.length === 0 ? (
                        <option value={parent.id}>{label}</option>
                      ) : (
                        <>
                          <option value={parent.id}>{label} (Main)</option>
                          {subs.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.name}
                            </option>
                          ))}
                        </>
                      )}
                    </optgroup>
                  );
                })}
              </select>

              {hasSectorMismatch && suggestedCategory && (
                <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs space-y-1">
                  <div className="text-amber-800">
                    <strong>{selectedCompany?.name}</strong> is in {selectedCompany?.sector} (currently assigned to {selectedCategory?.name}).
                  </div>
                  <button
                    type="button"
                    onClick={() => setCategoryId(suggestedCategory.id)}
                    className="font-semibold text-xs text-navy hover:text-saffron cursor-pointer"
                  >
                    Switch to {suggestedCategory.name} &rarr;
                  </button>
                </div>
              )}

              {hasMissingCategoryWithCompany && suggestedCategory && (
                <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded-lg text-xs flex items-center justify-between gap-2">
                  <span className="text-blue-800">Suggested: {suggestedCategory.name}</span>
                  <button
                    type="button"
                    onClick={() => setCategoryId(suggestedCategory.id)}
                    className="font-semibold text-navy hover:text-saffron cursor-pointer"
                  >
                    Apply &rarr;
                  </button>
                </div>
              )}

              {hasMatchingCategory && (
                <p className="mt-1 text-[11px] text-emerald-700">
                  Matches company sector ({selectedCompany?.sector})
                </p>
              )}
            </div>

            {/* Company (Optional) */}
            <div>
              <label htmlFor="company" className="block text-xs font-semibold text-gray-700 mb-1">
                Company (Optional)
              </label>
              <select
                id="company"
                value={companyId}
                onChange={(e) => handleCompanyChange(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800 bg-white"
              >
                <option value="">-- None --</option>
                {liveCompanies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Author */}
            <div>
              <label htmlFor="author" className="block text-xs font-semibold text-gray-700 mb-1">
                Author
              </label>
              <select
                id="author"
                value={authorId}
                onChange={(e) => setAuthorId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800 bg-white"
              >
                <option value="">-- Staff / Editorial Desk --</option>
                {liveAuthors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Compact Searchable Tag Selector */}
            <div ref={tagComboboxRef} className="pt-2 border-t border-gray-100 space-y-2 relative">
              <label htmlFor="tag-input" className="block text-xs font-semibold text-gray-700">
                Tags (Optional)
              </label>

              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-navy/5 text-navy border border-navy/15"
                    >
                      <span>{formatTagLabel(tag)}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                        aria-label={`Remove tag ${tag.replace(/^#+/, "")}`}
                        title={`Remove tag ${tag.replace(/^#+/, "")}`}
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <input
                id="tag-input"
                type="text"
                role="combobox"
                aria-expanded={tagDropdownOpen}
                aria-controls="article-tag-suggestions"
                aria-autocomplete="list"
                value={tagInput}
                onFocus={() => setTagDropdownOpen(true)}
                onChange={(e) => {
                  setTagInput(e.target.value);
                  setTagDropdownOpen(true);
                }}
                onKeyDown={handleAddTag}
                placeholder="Search existing tags or type new & press Enter..."
                className="w-full h-9 px-3 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none text-gray-800 bg-white"
              />

              {tagDropdownOpen && (() => {
                const q = tagInput.replace(/^#+/, "").trim().toLowerCase();
                const selectedNormalized = new Set(
                  tags.map((t) => t.replace(/^#+/, "").trim().toLowerCase())
                );
                const matches = availableTags
                  .filter((at) => {
                    const clean = at.name.replace(/^#+/, "").trim().toLowerCase();
                    if (!clean || selectedNormalized.has(clean)) return false;
                    return q ? clean.includes(q) : true;
                  })
                  .slice(0, 10);
                const hasExactNew =
                  q.length > 0 &&
                  !selectedNormalized.has(q) &&
                  !availableTags.some(
                    (at) => at.name.replace(/^#+/, "").trim().toLowerCase() === q
                  );

                if (matches.length === 0 && !hasExactNew) {
                  return null;
                }

                return (
                  <div
                    id="article-tag-suggestions"
                    role="listbox"
                    className="mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-44 overflow-y-auto divide-y divide-gray-100 z-20"
                  >
                    {matches.map((at) => (
                      <button
                        key={at.id}
                        type="button"
                        onClick={() => {
                          addTagValue(at.name);
                          setTagDropdownOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-navy/5 hover:text-navy flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-medium">{formatTagLabel(at.name)}</span>
                        <span className="text-[11px] text-gray-400">Add</span>
                      </button>
                    ))}
                    {hasExactNew && (
                      <button
                        type="button"
                        onClick={() => {
                          addTagValue(tagInput);
                          setTagDropdownOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-navy bg-slate-50 hover:bg-navy/10 cursor-pointer"
                      >
                        Create tag {formatTagLabel(tagInput)}
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal: Publish Scheduled Article Now */}
      {confirmPublishModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-publish-scheduled-title"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <h3
              id="confirm-publish-scheduled-title"
              className="font-sans font-bold text-lg text-navy"
            >
              Publish Scheduled Article Now?
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              This article is currently scheduled for{" "}
              <span className="font-semibold text-navy">
                {initialIstSchedule.display !== "—"
                  ? initialIstSchedule.display
                  : previewIstDisplay || "a future time"}
              </span>
              . Publishing now will make it live immediately.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmPublishModal(false)}
                className="flex-1 py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Keep Scheduled
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit("published")}
                className="flex-1 py-2.5 px-4 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {submitting ? "Publishing..." : "Publish Now"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Cancel Schedule */}
      {confirmCancelScheduleModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <h3 className="font-sans font-bold text-lg text-navy">
              Cancel Scheduled Publication?
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              This will move the article back to Drafts and remove its scheduled publish time.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmCancelScheduleModal(false)}
                className="flex-1 py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 cursor-pointer"
              >
                Keep Scheduled
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setConfirmCancelScheduleModal(false);
                  void handleSubmit("draft");
                }}
                className="flex-1 py-2.5 px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Move to Draft
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal: Unpublish Published Article */}
      {confirmUnpublishModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <h3 className="font-sans font-bold text-lg text-navy">
              Unpublish This Article?
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              This will remove the article from the public website and move it to Drafts.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmUnpublishModal(false)}
                className="flex-1 py-2.5 px-4 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 cursor-pointer"
              >
                Keep Published
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setConfirmUnpublishModal(false);
                  void handleSubmit("draft");
                }}
                className="flex-1 py-2.5 px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Unpublish Article
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Featured Image Upload / URL / Media Library Modal */}
      <ImageInsertModal
        open={showFeaturedMediaModal}
        mode="featured"
        initialValues={{ src: imageUrl, alt: imageAlt || title }}
        onClose={() => setShowFeaturedMediaModal(false)}
        onConfirm={(attrs) => {
          setImageUrl(attrs.src);
          if (attrs.alt && !imageAlt.trim()) {
            setImageAlt(attrs.alt);
          }
          if (attrs.credit && !imageCredit.trim()) {
            setImageCredit(attrs.credit);
          }
        }}
      />

      {/* Desktop & Mobile Live Article Preview Modal */}
      <ArticlePreviewModal
        open={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        articleId={initialData?.id}
        title={title}
        slug={slug}
        summary={summary}
        content={content}
        imageUrl={imageUrl}
        status={status}
        scheduledDisplay={previewIstDisplay}
        authorName={liveAuthors.find((a) => a.id === authorId)?.name}
        categoryName={selectedCategory?.name}
        categorySlug={selectedCategory?.slug}
        companyName={selectedCompany?.name}
        companySlug={selectedCompany?.slug}
        companySector={selectedCompany?.sector}
        tags={tags}
      />

      {/* Template Replace Confirmation Dialog */}
      {pendingTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <h3 className="font-sans font-bold text-lg text-navy">
              Insert &ldquo;{pendingTemplate.label}&rdquo; Template?
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Your article body currently contains {metrics.wordCount} word(s). Applying this structured template will replace the current body text (you can Undo with Ctrl+Z).
            </p>
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingTemplate(null)}
                className="flex-1 py-2 px-4 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 cursor-pointer"
              >
                Keep Current Text
              </button>
              <button
                type="button"
                onClick={() => applyEditorialTemplate(pendingTemplate)}
                className="flex-1 py-2 px-4 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-semibold cursor-pointer"
              >
                Apply Template
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
