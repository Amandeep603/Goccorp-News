import { z } from "zod";
import crypto from "crypto";

export const CONTACT_ENQUIRY_TYPES = [
  { value: "NEWS_TIP", label: "News Tip" },
  { value: "PRESS_RELEASE", label: "Press Release" },
  { value: "MEDIA_COMMUNICATIONS", label: "Media and Corporate Communications" },
  { value: "ADVERTISING_PARTNERSHIPS", label: "Advertising and Partnerships" },
  { value: "FEEDBACK_SUGGESTIONS", label: "Feedback and Suggestions" },
  { value: "ARTICLE_CORRECTION", label: "Article Correction" },
  { value: "COPYRIGHT_PERMISSIONS", label: "Copyright and Permissions" },
  { value: "GENERAL_ENQUIRY", label: "General Enquiry" },
  { value: "OTHER", label: "Other" },
] as const;

export type ContactEnquiryTypeValue = (typeof CONTACT_ENQUIRY_TYPES)[number]["value"];

export const ENQUIRY_TYPE_LABELS: Record<ContactEnquiryTypeValue, string> = Object.fromEntries(
  CONTACT_ENQUIRY_TYPES.map((t) => [t.value, t.label])
) as Record<ContactEnquiryTypeValue, string>;

export const CONTACT_ENQUIRY_STATUSES = ["NEW", "IN_PROGRESS", "RESOLVED", "SPAM"] as const;
export type ContactEnquiryStatusValue = (typeof CONTACT_ENQUIRY_STATUSES)[number];

export const ENQUIRY_STATUS_LABELS: Record<ContactEnquiryStatusValue, string> = {
  NEW: "New",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
  SPAM: "Spam",
};

export const EMAIL_STATUS_LABELS: Record<
  "PENDING" | "QUEUED" | "ACCEPTED_BY_PROVIDER" | "FAILED" | "NOT_CONFIGURED",
  string
> = {
  PENDING: "Pending",
  QUEUED: "Queued",
  ACCEPTED_BY_PROVIDER: "Accepted by Provider",
  FAILED: "Failed",
  NOT_CONFIGURED: "Not Configured",
};

/**
 * Strips CR, LF, and ASCII control characters to prevent email header injection.
 */
export function stripHeaderControlChars(value: string): string {
  return value.replace(/[\r\n\0\x01-\x1F\x7F]+/g, " ").trim();
}

function hasControlNewlines(value: string): boolean {
  return /[\r\n\0]/.test(value);
}

const enquiryTypeValues = CONTACT_ENQUIRY_TYPES.map((t) => t.value) as [
  ContactEnquiryTypeValue,
  ...ContactEnquiryTypeValue[],
];

export const contactEnquirySchema = z.object({
  fullName: z
    .string()
    .transform((v) => stripHeaderControlChars(v))
    .pipe(
      z
        .string()
        .min(2, "Full Name must be at least 2 characters.")
        .max(120, "Full Name must not exceed 120 characters.")
    ),
  email: z
    .string()
    .transform((v) => stripHeaderControlChars(v).toLowerCase())
    .pipe(
      z
        .string()
        .email("Please enter a valid email address.")
        .max(254, "Email address must not exceed 254 characters.")
    ),
  phone: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? stripHeaderControlChars(v) : ""))
    .refine(
      (v) => v === "" || /^[+\d\s().-]{6,30}$/.test(v),
      "Please enter a valid phone number (6–30 characters)."
    ),
  organisation: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v ? stripHeaderControlChars(v) : ""))
    .refine(
      (v) => v.length <= 160,
      "Organisation / Company Name must not exceed 160 characters."
    ),
  enquiryType: z.enum(enquiryTypeValues, {
    errorMap: () => ({ message: "Please select a valid enquiry type." }),
  }),
  subject: z
    .string()
    .transform((v) => stripHeaderControlChars(v))
    .pipe(
      z
        .string()
        .min(3, "Subject must be at least 3 characters.")
        .max(200, "Subject must not exceed 200 characters.")
    ),
  message: z
    .string()
    .transform((v) => v.replace(/\0/g, "").trim())
    .pipe(
      z
        .string()
        .min(10, "Message must be at least 10 characters.")
        .max(5000, "Message must not exceed 5000 characters.")
    ),
  privacyAccepted: z.literal(true, {
    errorMap: () => ({
      message: "You must acknowledge the Privacy Policy before submitting.",
    }),
  }),
  // Honeypot anti-spam field (must remain empty)
  website: z.string().optional().default(""),
});

export type ContactEnquiryInput = z.infer<typeof contactEnquirySchema>;

export const adminEnquiryUpdateSchema = z.object({
  status: z.enum(CONTACT_ENQUIRY_STATUSES).optional(),
  adminNotes: z
    .string()
    .max(3000, "Internal notes must not exceed 3000 characters.")
    .optional()
    .nullable(),
});

export function validateSingleLineHeaderSafe(value: string): boolean {
  return !hasControlNewlines(value);
}

export function generateEnquiryReferenceId(): string {
  const now = new Date();
  const datePart = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    String(now.getUTCDate()).padStart(2, "0"),
  ].join("");
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `GCN-${datePart}-${randomPart}`;
}

export function hashIpForRateLimit(ip: string): string {
  const salt = process.env.NEXTAUTH_SECRET || "govcorp-rate-limit-salt";
  return crypto.createHmac("sha256", salt).update(ip).digest("hex");
}

export function createSubmissionHash(
  email: string,
  subject: string,
  message: string
): string {
  const normalized = `${email.toLowerCase().trim()}|${subject.toLowerCase().trim()}|${message
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()}`;
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Escapes CSV cell values and protects against spreadsheet formula injection
 * (=, +, -, @, tab, CR) by prefixing an apostrophe before quoting.
 */
export function sanitizeCsvCell(value: string | null | undefined): string {
  const raw = (value ?? "").toString();
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
