import { z } from "zod";
import sanitizeHtml from "sanitize-html";
import { validateImageUrlInput, validateSafeHref } from "@/lib/urlSafety";
import { validateCanonicalOverride } from "@/lib/seo";

export const articleSchema = z.object({
  title: z.string().min(2, "Title must be at least 2 characters").max(300, "Title is too long"),
  titleHi: z.string().optional().nullable(),
  slug: z
    .string()
    .min(2, "Slug must be at least 2 characters")
    .max(300, "Slug is too long")
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain only lowercase letters, numbers, and hyphens"),
  summary: z.string().min(5, "Summary must be at least 5 characters").max(1000, "Summary is too long"),
  summaryHi: z.string().optional().nullable(),
  content: z.string().min(10, "Content must be at least 10 characters"),
  contentHi: z.string().optional().nullable(),
  imageUrl: z
    .string()
    .optional()
    .nullable()
    .superRefine((val, ctx) => {
      if (!val || !val.trim()) return;
      const check = validateImageUrlInput(val);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error || "Invalid featured image URL.",
        });
      }
    }),
  seoTitle: z.string().max(120, "SEO title must be 120 characters or fewer").optional().nullable(),
  seoDescription: z
    .string()
    .max(320, "Meta description must be 320 characters or fewer")
    .optional()
    .nullable(),
  focusKeyword: z.string().max(100, "Focus keyword is too long").optional().nullable(),
  canonicalUrl: z
    .string()
    .max(500, "Canonical URL is too long")
    .optional()
    .nullable()
    .superRefine((val, ctx) => {
      if (!val || !val.trim()) return;
      const check = validateCanonicalOverride(val);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error || "Invalid canonical URL.",
        });
      }
    }),
  ogTitle: z.string().max(120, "Social title must be 120 characters or fewer").optional().nullable(),
  ogDescription: z
    .string()
    .max(320, "Social description must be 320 characters or fewer")
    .optional()
    .nullable(),
  ogImageUrl: z
    .string()
    .max(2000, "Social image URL is too long")
    .optional()
    .nullable()
    .superRefine((val, ctx) => {
      if (!val || !val.trim()) return;
      const check = validateImageUrlInput(val);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.error || "Invalid social image URL.",
        });
      }
    }),
  imageAlt: z.string().max(300, "Image alt text must be 300 characters or fewer").optional().nullable(),
  sourceAttribution: z.string().max(300, "Source attribution must be 300 characters or fewer").optional().nullable(),
  imageCredit: z.string().max(200, "Image credit must be 200 characters or fewer").optional().nullable(),
  isSponsored: z.boolean().default(false),
  sponsorName: z.string().max(200, "Sponsor name must be 200 characters or fewer").optional().nullable(),
  sponsorDisclosure: z.string().max(500, "Sponsor disclosure must be 500 characters or fewer").optional().nullable(),
  status: z.enum(["draft", "scheduled", "published"]).default("draft"),
  scheduledPublishAt: z.string().optional().nullable(),
  scheduledDateIst: z.string().optional().nullable(),
  scheduledTimeIst: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  companyId: z.string().optional().nullable(),
  authorId: z.string().optional().nullable(),
  tags: z.array(z.string().max(60, "Tag name is too long")).max(50, "Too many tags").default([]),
  isFeatured: z.boolean().default(false),
  isTopStory: z.boolean().default(false),
  topStoryOrder: z.number().int().optional().default(0),
});

export type ArticleFormData = z.infer<typeof articleSchema>;

const ALLOWED_TEXT_ALIGN = [/^left$/, /^right$/, /^center$/, /^justify$/];
const ALLOWED_COLOR_VALUE = [
  /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/,
  /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/,
];
const ALLOWED_INDENT_VALUE = [/^(?:0|[1-9]\d{0,2}(?:\.\d+)?)(?:px|rem|em)$/];

export function sanitizeArticleContent(rawHtml: string): string {
  if (!rawHtml) return "";

  return sanitizeHtml(rawHtml, {
    allowedTags: [
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "blockquote",
      "p",
      "a",
      "ul",
      "ol",
      "nl",
      "li",
      "b",
      "i",
      "strong",
      "em",
      "s",
      "del",
      "strike",
      "u",
      "mark",
      "sup",
      "sub",
      "code",
      "hr",
      "br",
      "div",
      "section",
      "figure",
      "figcaption",
      "table",
      "thead",
      "tbody",
      "tfoot",
      "colgroup",
      "col",
      "caption",
      "tr",
      "th",
      "td",
      "pre",
      "img",
      "span",
      "font",
      "iframe",
    ],
    disallowedTagsMode: "discard",
    allowedAttributes: {
      a: ["href", "name", "target", "rel", "title", "class"],
      img: [
        "src",
        "srcset",
        "alt",
        "title",
        "width",
        "height",
        "loading",
        "class",
        "data-align",
        "data-size",
        "data-credit",
        "data-caption",
      ],
      figure: [
        "class",
        "data-editorial-image",
        "data-align",
        "data-size",
        "data-credit",
        "data-caption",
      ],
      figcaption: ["class", "data-credit"],
      span: ["class", "style"],
      font: ["color"],
      mark: ["class", "style", "data-color"],
      sup: ["class"],
      sub: ["class"],
      p: ["class", "style", "data-indent"],
      div: [
        "class",
        "data-social-embed",
        "data-platform",
        "data-url",
        "data-editorial-block",
        "data-label",
        "data-title",
        "data-href",
        "style",
      ],
      section: ["class", "data-editorial-block"],
      h2: ["class", "style", "data-indent"],
      h3: ["class", "style", "data-indent"],
      h4: ["class", "style", "data-indent"],
      h5: ["class", "style"],
      h6: ["class", "style"],
      li: ["class", "style"],
      table: ["class"],
      colgroup: ["span"],
      col: ["span", "style"],
      th: ["class", "colspan", "rowspan", "colwidth", "style"],
      td: ["class", "colspan", "rowspan", "colwidth", "style"],
      blockquote: [
        "class",
        "style",
        "data-indent",
        "data-instgrm-permalink",
        "data-instgrm-version",
        "data-dnt",
        "data-theme",
        "data-align",
        "cite",
      ],
      iframe: [
        "src",
        "width",
        "height",
        "frameborder",
        "allow",
        "allowfullscreen",
        "class",
        "title",
        "loading",
        "scrolling",
        "allowtransparency",
      ],
    },
    allowedStyles: {
      "*": {
        "text-align": ALLOWED_TEXT_ALIGN,
        "margin-left": ALLOWED_INDENT_VALUE,
        "padding-left": ALLOWED_INDENT_VALUE,
      },
      span: {
        color: ALLOWED_COLOR_VALUE,
        "background-color": ALLOWED_COLOR_VALUE,
      },
      mark: {
        "background-color": ALLOWED_COLOR_VALUE,
        color: ALLOWED_COLOR_VALUE,
      },
      col: {
        width: [/^\d{1,4}(px|%|rem)$/],
        "min-width": [/^\d{1,4}(px|%|rem)$/],
      },
      th: {
        "text-align": ALLOWED_TEXT_ALIGN,
        "min-width": [/^\d{1,4}(px|%|rem)$/],
        width: [/^\d{1,4}(px|%|rem)$/],
      },
      td: {
        "text-align": ALLOWED_TEXT_ALIGN,
        "min-width": [/^\d{1,4}(px|%|rem)$/],
        width: [/^\d{1,4}(px|%|rem)$/],
      },
    },
    allowedIframeHostnames: [
      "www.youtube.com",
      "youtube.com",
      "www.youtube-nocookie.com",
      "youtube-nocookie.com",
      "www.instagram.com",
      "instagram.com",
      "www.linkedin.com",
      "linkedin.com",
      "platform.twitter.com",
      "twitter.com",
      "x.com",
    ],
    selfClosing: ["img", "br", "hr", "col"],
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: {
      // Disallow storing inline data:base64 blobs in newly saved article bodies
      img: ["http", "https"],
      iframe: ["https", "http"],
    },
    transformTags: {
      // Guarantee a single primary H1 on public article pages by demoting pasted H1 headings
      h1: "h2",
      font: (_tagName, attribs) => {
        const rawColor = (attribs.color || "").trim();
        const isSafeColor = ALLOWED_COLOR_VALUE.some((rx) => rx.test(rawColor));
        const fontAttribs: sanitizeHtml.Attributes = {};
        if (isSafeColor) {
          fontAttribs.style = `color: ${rawColor}`;
        }
        return {
          tagName: "span",
          attribs: fontAttribs,
        };
      },
      a: (_tagName, attribs) => {
        const hrefCheck = attribs.href ? validateSafeHref(attribs.href) : { valid: false };
        if (!hrefCheck.valid || !hrefCheck.url) {
          const fallbackAttribs: sanitizeHtml.Attributes = {};
          if (attribs.class) fallbackAttribs.class = attribs.class;
          return {
            tagName: "span",
            attribs: fallbackAttribs,
          };
        }
        const openInNewTab = attribs.target === "_blank";
        const safeAttribs: sanitizeHtml.Attributes = {
          ...attribs,
          href: hrefCheck.url,
        };
        if (openInNewTab) {
          safeAttribs.target = "_blank";
          safeAttribs.rel = "noopener noreferrer";
        } else {
          delete safeAttribs.target;
          delete safeAttribs.rel;
        }
        return {
          tagName: "a",
          attribs: safeAttribs,
        };
      },
      img: (tagName, attribs) => {
        const imgCheck = attribs.src ? validateImageUrlInput(attribs.src) : { valid: false };
        if (!imgCheck.valid || !imgCheck.url) {
          // Strip unsafe/SSRF/base64 image source
          const nextAttribs = { ...attribs };
          delete nextAttribs.src;
          delete nextAttribs.srcset;
          return { tagName, attribs: nextAttribs };
        }
        return {
          tagName,
          attribs: {
            ...attribs,
            src: imgCheck.url,
            loading: attribs.loading || "lazy",
          },
        };
      },
    },
    exclusiveFilter: (frame) => {
      // Discard empty <img> tags whose unsafe src was stripped
      if (frame.tag === "img" && !frame.attribs.src) {
        return true;
      }
      // Discard unsafe/empty <iframe> tags lacking an allowlisted src
      if (frame.tag === "iframe" && !frame.attribs.src) {
        return true;
      }
      return false;
    },
  });
}

export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
