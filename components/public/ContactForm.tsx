"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { CheckCircle2, AlertCircle, Send, Loader2, Mail } from "lucide-react";
import { CONTACT_ENQUIRY_TYPES } from "@/lib/validations/contact";
import { OFFICIAL_EMAIL } from "@/lib/seo";

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  organisation: string;
  enquiryType: string;
  subject: string;
  message: string;
  privacyAccepted: boolean;
  website: string; // honeypot
}

const INITIAL_FORM: FormState = {
  fullName: "",
  email: "",
  phone: "",
  organisation: "",
  enquiryType: "",
  subject: "",
  message: "",
  privacyAccepted: false,
  website: "",
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

interface SubmissionReceipt {
  referenceId: string;
  subject: string;
  emailConfigured: boolean;
  visitorEmailStatus: string;
}

export default function ContactForm() {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<SubmissionReceipt | null>(null);
  const submitLockRef = useRef(false);

  const validateClient = (values: FormState): FieldErrors => {
    const errors: FieldErrors = {};
    const name = values.fullName.trim();
    const email = values.email.trim();
    const phone = values.phone.trim();
    const org = values.organisation.trim();
    const subject = values.subject.trim();
    const message = values.message.trim();

    if (name.length < 2) {
      errors.fullName = "Full Name must be at least 2 characters.";
    } else if (name.length > 120) {
      errors.fullName = "Full Name must not exceed 120 characters.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      errors.email = "Please enter a valid email address.";
    }

    if (phone && !/^[+\d\s().-]{6,30}$/.test(phone)) {
      errors.phone = "Please enter a valid phone number (6–30 characters).";
    }

    if (org.length > 160) {
      errors.organisation = "Organisation / Company Name must not exceed 160 characters.";
    }

    if (!values.enquiryType) {
      errors.enquiryType = "Please select an enquiry type.";
    }

    if (subject.length < 3) {
      errors.subject = "Subject must be at least 3 characters.";
    } else if (subject.length > 200) {
      errors.subject = "Subject must not exceed 200 characters.";
    }

    if (message.length < 10) {
      errors.message = "Message must be at least 10 characters.";
    } else if (message.length > 5000) {
      errors.message = "Message must not exceed 5000 characters.";
    }

    if (!values.privacyAccepted) {
      errors.privacyAccepted =
        "You must acknowledge the Privacy Policy before submitting.";
    }

    return errors;
  };

  const handleFieldChange = <K extends keyof FormState>(
    field: K,
    value: FormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting) return;

    setFormError(null);
    const errors = validateClient(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError("Please review the highlighted fields below.");
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success || !data.referenceId) {
        if (data.details && typeof data.details === "object") {
          const serverErrors: FieldErrors = {};
          for (const [key, msgs] of Object.entries(
            data.details as Record<string, string[]>
          )) {
            if (Array.isArray(msgs) && msgs[0]) {
              serverErrors[key as keyof FormState] = msgs[0];
            }
          }
          setFieldErrors(serverErrors);
        }
        setFormError(
          data.error ||
            "We could not submit your enquiry. Please check your details and try again."
        );
        return;
      }

      // Reset form ONLY after successful database persistence
      setReceipt({
        referenceId: data.referenceId,
        subject: form.subject.trim(),
        emailConfigured: Boolean(data.emailConfigured),
        visitorEmailStatus: data.visitorEmailStatus || "NOT_CONFIGURED",
      });
      setForm(INITIAL_FORM);
      setFieldErrors({});
    } catch {
      setFormError(
        "A network error occurred while submitting your enquiry. Your entries have been preserved—please try again."
      );
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  const inputBase =
    "w-full px-3.5 py-2.5 text-sm text-gray-900 bg-white border rounded-xs transition-colors focus:outline-none focus:ring-2 focus:ring-navy/20 focus:border-navy";

  if (receipt) {
    const mailtoHref = `mailto:${OFFICIAL_EMAIL}?subject=${encodeURIComponent(
      `Enquiry Reference ${receipt.referenceId} — ${receipt.subject}`
    )}&body=${encodeURIComponent(
      `Hello GovCorp News Team,\n\nI am writing regarding my submitted enquiry.\nReference ID: ${receipt.referenceId}\nSubject: ${receipt.subject}\n\n`
    )}`;

    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-white border border-gray-200 border-t-4 border-t-green rounded-xs p-6 sm:p-8 shadow-2xs"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xs bg-green/10 border border-green/25 flex items-center justify-center text-green shrink-0">
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-green">
              Enquiry Recorded
            </p>
            <h2 className="mt-1 font-playfair text-2xl font-bold text-navy">
              Thank You for Contacting GovCorp News
            </h2>
            <p className="mt-2.5 text-sm text-gray-700 leading-relaxed">
              Your enquiry has been received and saved for review by our editorial team. Please keep your reference number for any further correspondence.
            </p>

            <div className="mt-5 p-4 bg-slate-50 border border-gray-200 border-l-4 border-l-saffron">
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                Enquiry Reference ID
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-navy select-all">
                {receipt.referenceId}
              </p>
              {receipt.emailConfigured &&
                receipt.visitorEmailStatus === "ACCEPTED_BY_PROVIDER" && (
                  <p className="mt-2 text-xs text-gray-600">
                    A confirmation email has been dispatched to your email address.
                  </p>
                )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xs bg-navy text-white text-sm font-semibold hover:bg-navy/90 transition-colors"
              >
                <Mail className="w-4 h-4 text-saffron shrink-0" aria-hidden="true" />
                <span>Send via Email</span>
              </a>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                className="px-4 py-2.5 rounded-xs border border-navy text-navy text-sm font-semibold hover:bg-navy/5 transition-colors cursor-pointer"
              >
                Submit Another Enquiry
              </button>
              <Link
                href="/"
                className="px-4 py-2.5 rounded-xs border border-gray-300 text-sm font-medium text-gray-700 hover:border-navy hover:text-navy transition-colors"
              >
                Return to Homepage
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-gray-200 border-t-4 border-t-navy rounded-xs p-6 sm:p-8 shadow-2xs">
      <div className="pb-4 mb-6 border-b border-gray-200">
        <p className="text-xs font-bold uppercase tracking-wider text-saffron">
          Direct Enquiry Form
        </p>
        <h2 className="mt-1 font-playfair text-2xl font-bold text-navy">
          Send a Message to Our Team
        </h2>
        <p className="mt-1.5 text-sm text-gray-600">
          Fields marked with <span className="text-red-600 font-semibold">*</span> are required.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-6 p-3.5 rounded-xs bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {/* Honeypot anti-spam trap */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="contact-website">Website</label>
          <input
            id="contact-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => handleFieldChange("website", e.target.value)}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Full Name */}
          <div>
            <label
              htmlFor="contact-fullName"
              className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5"
            >
              Full Name <span className="text-red-600">*</span>
            </label>
            <input
              id="contact-fullName"
              name="fullName"
              type="text"
              required
              maxLength={120}
              autoComplete="name"
              value={form.fullName}
              onChange={(e) => handleFieldChange("fullName", e.target.value)}
              aria-invalid={Boolean(fieldErrors.fullName)}
              aria-describedby={fieldErrors.fullName ? "error-fullName" : undefined}
              placeholder="e.g. Rajesh Kumar"
              className={`${inputBase} ${
                fieldErrors.fullName ? "border-red-500" : "border-gray-300"
              }`}
            />
            {fieldErrors.fullName && (
              <p id="error-fullName" className="mt-1 text-xs text-red-600">
                {fieldErrors.fullName}
              </p>
            )}
          </div>

          {/* Email Address */}
          <div>
            <label
              htmlFor="contact-email"
              className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5"
            >
              Email Address <span className="text-red-600">*</span>
            </label>
            <input
              id="contact-email"
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              value={form.email}
              onChange={(e) => handleFieldChange("email", e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "error-email" : undefined}
              placeholder="name@organisation.com"
              className={`${inputBase} ${
                fieldErrors.email ? "border-red-500" : "border-gray-300"
              }`}
            />
            {fieldErrors.email && (
              <p id="error-email" className="mt-1 text-xs text-red-600">
                {fieldErrors.email}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Phone Number */}
          <div>
            <label
              htmlFor="contact-phone"
              className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5"
            >
              Phone Number <span className="text-gray-400 font-normal normal-case">(Optional)</span>
            </label>
            <input
              id="contact-phone"
              name="phone"
              type="tel"
              maxLength={30}
              autoComplete="tel"
              value={form.phone}
              onChange={(e) => handleFieldChange("phone", e.target.value)}
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? "error-phone" : undefined}
              placeholder="+91 98XXXXXXXX"
              className={`${inputBase} ${
                fieldErrors.phone ? "border-red-500" : "border-gray-300"
              }`}
            />
            {fieldErrors.phone && (
              <p id="error-phone" className="mt-1 text-xs text-red-600">
                {fieldErrors.phone}
              </p>
            )}
          </div>

          {/* Organisation */}
          <div>
            <label
              htmlFor="contact-organisation"
              className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5"
            >
              Organisation / Company{" "}
              <span className="text-gray-400 font-normal normal-case">(Optional)</span>
            </label>
            <input
              id="contact-organisation"
              name="organisation"
              type="text"
              maxLength={160}
              autoComplete="organization"
              value={form.organisation}
              onChange={(e) => handleFieldChange("organisation", e.target.value)}
              aria-invalid={Boolean(fieldErrors.organisation)}
              aria-describedby={fieldErrors.organisation ? "error-organisation" : undefined}
              placeholder="PSU, Department, or Company"
              className={`${inputBase} ${
                fieldErrors.organisation ? "border-red-500" : "border-gray-300"
              }`}
            />
            {fieldErrors.organisation && (
              <p id="error-organisation" className="mt-1 text-xs text-red-600">
                {fieldErrors.organisation}
              </p>
            )}
          </div>
        </div>

        {/* Enquiry Type */}
        <div>
          <label
            htmlFor="contact-enquiryType"
            className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5"
          >
            Enquiry Type <span className="text-red-600">*</span>
          </label>
          <select
            id="contact-enquiryType"
            name="enquiryType"
            required
            value={form.enquiryType}
            onChange={(e) => handleFieldChange("enquiryType", e.target.value)}
            aria-invalid={Boolean(fieldErrors.enquiryType)}
            aria-describedby={fieldErrors.enquiryType ? "error-enquiryType" : undefined}
            className={`${inputBase} ${
              fieldErrors.enquiryType ? "border-red-500" : "border-gray-300"
            }`}
          >
            <option value="">Select an enquiry category...</option>
            {CONTACT_ENQUIRY_TYPES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {fieldErrors.enquiryType && (
            <p id="error-enquiryType" className="mt-1 text-xs text-red-600">
              {fieldErrors.enquiryType}
            </p>
          )}
        </div>

        {/* Subject */}
        <div>
          <label
            htmlFor="contact-subject"
            className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5"
          >
            Subject <span className="text-red-600">*</span>
          </label>
          <input
            id="contact-subject"
            name="subject"
            type="text"
            required
            maxLength={200}
            value={form.subject}
            onChange={(e) => handleFieldChange("subject", e.target.value)}
            aria-invalid={Boolean(fieldErrors.subject)}
            aria-describedby={fieldErrors.subject ? "error-subject" : undefined}
            placeholder="Brief subject of your enquiry or press release"
            className={`${inputBase} ${
              fieldErrors.subject ? "border-red-500" : "border-gray-300"
            }`}
          />
          {fieldErrors.subject && (
            <p id="error-subject" className="mt-1 text-xs text-red-600">
              {fieldErrors.subject}
            </p>
          )}
        </div>

        {/* Message */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="contact-message"
              className="block text-xs font-bold uppercase tracking-wider text-gray-700"
            >
              Message <span className="text-red-600">*</span>
            </label>
            <span className="text-[11px] text-gray-400">
              {form.message.length} / 5000
            </span>
          </div>
          <textarea
            id="contact-message"
            name="message"
            required
            rows={5}
            maxLength={5000}
            value={form.message}
            onChange={(e) => handleFieldChange("message", e.target.value)}
            aria-invalid={Boolean(fieldErrors.message)}
            aria-describedby={fieldErrors.message ? "error-message" : undefined}
            placeholder="Provide full details of your press release, news tip, correction, or enquiry..."
            className={`${inputBase} resize-y ${
              fieldErrors.message ? "border-red-500" : "border-gray-300"
            }`}
          />
          {fieldErrors.message && (
            <p id="error-message" className="mt-1 text-xs text-red-600">
              {fieldErrors.message}
            </p>
          )}
        </div>

        {/* Privacy Policy Acknowledgement */}
        <div className="pt-1">
          <div className="flex items-start gap-2.5">
            <input
              id="contact-privacy"
              name="privacyAccepted"
              type="checkbox"
              checked={form.privacyAccepted}
              onChange={(e) => handleFieldChange("privacyAccepted", e.target.checked)}
              aria-invalid={Boolean(fieldErrors.privacyAccepted)}
              aria-describedby={fieldErrors.privacyAccepted ? "error-privacy" : undefined}
              className="mt-1 h-4 w-4 rounded-xs border-gray-300 text-navy focus:ring-navy cursor-pointer"
            />
            <label htmlFor="contact-privacy" className="text-xs sm:text-sm text-gray-600 leading-snug">
              I acknowledge that I have read the{" "}
              <Link
                href="/privacy-policy"
                className="font-semibold text-navy underline decoration-saffron/60 underline-offset-2 hover:text-saffron"
              >
                Privacy Policy
              </Link>{" "}
              and consent to GovCorp News processing this enquiry for editorial and communication purposes.{" "}
              <span className="text-red-600 font-semibold">*</span>
            </label>
          </div>
          {fieldErrors.privacyAccepted && (
            <p id="error-privacy" className="mt-1.5 text-xs text-red-600">
              {fieldErrors.privacyAccepted}
            </p>
          )}
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xs bg-navy text-white text-sm font-bold tracking-wide hover:bg-navy/90 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron focus-visible:ring-offset-2"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Submitting Enquiry...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Submit Enquiry</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
