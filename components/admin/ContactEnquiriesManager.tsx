"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Mail,
  Search,
  Download,
  RefreshCw,
  Eye,
  Trash2,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Inbox,
  X,
  ExternalLink,
} from "lucide-react";
import {
  CONTACT_ENQUIRY_TYPES,
  CONTACT_ENQUIRY_STATUSES,
  ENQUIRY_TYPE_LABELS,
  ENQUIRY_STATUS_LABELS,
  EMAIL_STATUS_LABELS,
  type ContactEnquiryStatusValue,
  type ContactEnquiryTypeValue,
} from "@/lib/validations/contact";

export type EmailDeliveryStatusValue =
  | "PENDING"
  | "QUEUED"
  | "ACCEPTED_BY_PROVIDER"
  | "FAILED"
  | "NOT_CONFIGURED";

export interface AdminContactEnquiryItem {
  id: string;
  referenceId: string;
  fullName: string;
  email: string;
  phone: string | null;
  organisation: string | null;
  enquiryType: ContactEnquiryTypeValue;
  subject: string;
  message: string;
  privacyAcceptedAt: string;
  status: ContactEnquiryStatusValue;
  adminNotes: string | null;
  adminEmailStatus: EmailDeliveryStatusValue;
  adminEmailError: string | null;
  adminEmailAttemptCount: number;
  adminEmailLastAttemptAt: string | null;
  adminEmailSentAt: string | null;
  visitorEmailStatus: EmailDeliveryStatusValue;
  visitorEmailError: string | null;
  visitorEmailAttemptCount: number;
  visitorEmailLastAttemptAt: string | null;
  visitorEmailSentAt: string | null;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface EnquirySummary {
  total: number;
  newCount: number;
  inProgressCount: number;
  resolvedCount: number;
  spamCount: number;
}

export interface EmailQuotaBannerInfo {
  limit: number;
  used: number;
  activeReservations: number;
  remaining: number;
  windowHours: number;
  nextAvailableAt: string | null;
}

export interface EmailConfigBannerInfo {
  configured: boolean;
  provider: "smtp" | "ses" | "resend" | "none";
  reason: string | null;
  quota?: EmailQuotaBannerInfo;
  queuedCount?: number;
}

interface ContactEnquiriesManagerProps {
  initialEnquiries: AdminContactEnquiryItem[];
  initialSummary: EnquirySummary;
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  initialEmailConfig: EmailConfigBannerInfo;
  initialRefFilter?: string;
}

function getStatusBadgeClass(status: ContactEnquiryStatusValue): string {
  switch (status) {
    case "NEW":
      return "bg-saffron/15 text-saffron border-saffron/30";
    case "IN_PROGRESS":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "RESOLVED":
      return "bg-green/10 text-green border-green/25";
    case "SPAM":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

function getEmailBadgeClass(status: EmailDeliveryStatusValue): string {
  switch (status) {
    case "ACCEPTED_BY_PROVIDER":
      return "bg-green/10 text-green border-green/25";
    case "FAILED":
      return "bg-red-50 text-red-700 border-red-200";
    case "QUEUED":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "NOT_CONFIGURED":
      return "bg-slate-100 text-slate-600 border-gray-200";
    case "PENDING":
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

function shouldShowEmailAudit(
  item: AdminContactEnquiryItem,
  emailConfigured: boolean
): boolean {
  if (emailConfigured) return true;
  const interesting = ["ACCEPTED_BY_PROVIDER", "QUEUED", "FAILED"];
  return (
    interesting.includes(item.adminEmailStatus) ||
    interesting.includes(item.visitorEmailStatus)
  );
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ContactEnquiriesManager({
  initialEnquiries,
  initialSummary,
  initialPagination,
  initialEmailConfig,
  initialRefFilter = "",
}: ContactEnquiriesManagerProps) {
  const router = useRouter();

  const [enquiries, setEnquiries] = useState<AdminContactEnquiryItem[]>(initialEnquiries);
  const [summary, setSummary] = useState<EnquirySummary>(initialSummary);
  const [pagination, setPagination] = useState(initialPagination);
  const [emailConfig, setEmailConfig] = useState<EmailConfigBannerInfo>(initialEmailConfig);

  const [search, setSearch] = useState(initialRefFilter);
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(initialPagination.page);

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Selected enquiry modal state
  const preselected = initialRefFilter
    ? initialEnquiries.find(
        (e) => e.referenceId.toLowerCase() === initialRefFilter.toLowerCase()
      ) || null
    : null;

  const [selectedEnquiry, setSelectedEnquiry] = useState<AdminContactEnquiryItem | null>(
    preselected
  );
  const [modalStatus, setModalStatus] = useState<ContactEnquiryStatusValue>(
    preselected?.status || "NEW"
  );
  const [modalNotes, setModalNotes] = useState(preselected?.adminNotes || "");
  const [savingModal, setSavingModal] = useState(false);
  const [retryingEmail, setRetryingEmail] = useState<string | null>(null);
  const [processingQueue, setProcessingQueue] = useState(false);

  const openEnquiryModal = (item: AdminContactEnquiryItem) => {
    setSelectedEnquiry(item);
    setModalStatus(item.status);
    setModalNotes(item.adminNotes || "");
  };

  // Confirmation modal for destructive actions (delete or mark as spam)
  const [confirmAction, setConfirmAction] = useState<{
    type: "delete" | "spam";
    enquiry: AdminContactEnquiryItem;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const buildQueryString = useCallback(
    (targetPage: number) => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (typeFilter) params.set("enquiryType", typeFilter);
      if (dateFrom) params.set("dateFrom", dateFrom);
      if (dateTo) params.set("dateTo", dateTo);
      params.set("page", String(targetPage));
      params.set("limit", "15");
      return params.toString();
    },
    [search, statusFilter, typeFilter, dateFrom, dateTo]
  );

  const fetchEnquiries = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/contact-enquiries?${buildQueryString(targetPage)}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load enquiries.");
        }
        setEnquiries(data.enquiries || []);
        setSummary(data.summary);
        setPagination(data.pagination);
        if (data.emailConfig) {
          setEmailConfig(data.emailConfig);
        }
      } catch (err) {
        setFeedback({
          type: "error",
          text: err instanceof Error ? err.message : "Could not load enquiries.",
        });
      } finally {
        setLoading(false);
      }
    },
    [buildQueryString]
  );

  useEffect(() => {
    if (!selectedEnquiry && !confirmAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (confirmAction && !confirmBusy) {
          setConfirmAction(null);
        } else if (selectedEnquiry) {
          setSelectedEnquiry(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedEnquiry, confirmAction, confirmBusy]);

  const handleApplyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchEnquiries(1);
  };

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setTypeFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
    setTimeout(() => {
      // Trigger clean reload via direct fetch
      fetch(`/api/admin/contact-enquiries?page=1&limit=15`)
        .then((r) => r.json())
        .then((data) => {
          if (data.success) {
            setEnquiries(data.enquiries || []);
            setSummary(data.summary);
            setPagination(data.pagination);
          }
        })
        .catch(() => {});
    }, 0);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    fetchEnquiries(nextPage);
  };

  const handleSaveModalChanges = async () => {
    if (!selectedEnquiry) return;
    setSavingModal(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/contact-enquiries/${selectedEnquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: modalStatus,
          adminNotes: modalNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update enquiry.");
      }
      setSelectedEnquiry(data.enquiry);
      setFeedback({
        type: "success",
        text: `Enquiry ${data.enquiry.referenceId} updated successfully.`,
      });
      await fetchEnquiries(page);
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update enquiry.",
      });
    } finally {
      setSavingModal(false);
    }
  };

  const handleRetryEmail = async (
    enquiry: AdminContactEnquiryItem,
    target: "both" | "admin" | "visitor" = "both"
  ) => {
    setRetryingEmail(`${enquiry.id}:${target}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/contact-enquiries/${enquiry.id}/retry-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to retry email delivery.");
      }
      if (selectedEnquiry?.id === enquiry.id) {
        setSelectedEnquiry(data.enquiry);
      }
      if (data.quota) {
        setEmailConfig((prev) => ({ ...prev, quota: data.quota }));
      }
      setFeedback({
        type: data.success === false ? "error" : "success",
        text: data.message || `Email dispatch processed for ${enquiry.referenceId}.`,
      });
      await fetchEnquiries(page);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Email retry failed.",
      });
    } finally {
      setRetryingEmail(null);
    }
  };

  const handleProcessQueue = async () => {
    setProcessingQueue(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/contact-enquiries/process-queue", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to process queued emails.");
      }
      if (data.quota) {
        setEmailConfig((prev) => ({
          ...prev,
          quota: data.quota,
          queuedCount: data.queuedCount,
        }));
      }
      setFeedback({
        type: "success",
        text: data.message || "Queued email processing finished.",
      });
      await fetchEnquiries(page);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to process queued emails.",
      });
    } finally {
      setProcessingQueue(false);
    }
  };

  const handleConfirmedAction = async () => {
    if (!confirmAction) return;
    setConfirmBusy(true);
    setFeedback(null);
    try {
      const { type, enquiry } = confirmAction;
      if (type === "delete") {
        const res = await fetch(`/api/admin/contact-enquiries/${enquiry.id}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to delete enquiry.");
        }
        if (selectedEnquiry?.id === enquiry.id) {
          setSelectedEnquiry(null);
        }
        setFeedback({ type: "success", text: data.message || "Enquiry deleted." });
      } else {
        const res = await fetch(`/api/admin/contact-enquiries/${enquiry.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "SPAM" }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to mark enquiry as spam.");
        }
        if (selectedEnquiry?.id === enquiry.id) {
          setSelectedEnquiry(data.enquiry);
        }
        setFeedback({
          type: "success",
          text: `Enquiry ${enquiry.referenceId} marked as Spam.`,
        });
      }
      setConfirmAction(null);
      await fetchEnquiries(page);
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Action failed.",
      });
    } finally {
      setConfirmBusy(false);
    }
  };

  const exportUrl = `/api/admin/contact-enquiries/export?${buildQueryString(1)}`;

  const summaryCards = [
    {
      label: "Total Enquiries",
      value: summary.total,
      icon: Mail,
      accent: "border-t-navy text-navy",
    },
    {
      label: "New Enquiries",
      value: summary.newCount,
      icon: Inbox,
      accent: "border-t-saffron text-saffron",
    },
    {
      label: "In Progress",
      value: summary.inProgressCount,
      icon: Clock,
      accent: "border-t-blue-600 text-blue-700",
    },
    {
      label: "Resolved",
      value: summary.resolvedCount,
      icon: CheckCircle2,
      accent: "border-t-green text-green",
    },
  ];

  const quotaInfo = emailConfig.quota;
  const queuedCount = emailConfig.queuedCount ?? 0;

  return (
    <div className="space-y-6">

      {/* Email Sending Capacity Bar (shown when automated email is active or notifications are queued) */}
      {(emailConfig.configured || queuedCount > 0) && quotaInfo && (
        <div
          className={`rounded-lg border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm ${
            quotaInfo.remaining === 0
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : "bg-slate-50 border-gray-200 text-gray-700"
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-navy">
              <Mail className="w-4 h-4 text-saffron shrink-0" />
              {emailConfig.provider === "smtp"
                ? "Hostinger SMTP Active"
                : emailConfig.configured
                  ? `Email Provider Active (${emailConfig.provider.toUpperCase()})`
                  : "Queued Notifications Pending"}
            </span>
            <span className="text-gray-400" aria-hidden="true">|</span>
            <span>
              Rolling 24h automated emails:{" "}
              <strong className="text-navy">
                {quotaInfo.used} / {quotaInfo.limit}
              </strong>{" "}
              ({quotaInfo.remaining} remaining; 20/day reserved for mailbox use)
            </span>
            {queuedCount > 0 && (
              <>
                <span className="text-gray-400" aria-hidden="true">|</span>
                <span className="font-semibold text-amber-800">
                  {queuedCount} enquiry notification(s) queued
                </span>
              </>
            )}
          </div>
          {emailConfig.configured && queuedCount > 0 && quotaInfo.remaining > 0 && (
            <button
              type="button"
              disabled={processingQueue}
              onClick={handleProcessQueue}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-navy text-white text-xs font-semibold hover:bg-navy/90 transition-colors cursor-pointer disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${processingQueue ? "animate-spin" : ""}`} />
              <span>Send Queued ({queuedCount})</span>
            </button>
          )}
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="alert"
          className={`p-3.5 rounded-lg border text-sm flex items-center justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-green/10 border-green/25 text-green"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:opacity-75 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className={`bg-white rounded-xl border border-gray-200 border-t-4 ${card.accent} p-5 shadow-2xs flex items-center justify-between`}
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                  {card.label}
                </p>
                <p className="mt-1.5 font-playfair text-3xl font-extrabold text-navy">
                  {card.value}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-slate-50 border border-gray-200 flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters & Export Bar */}
      <form
        onSubmit={handleApplyFilters}
        className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-2xs space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search */}
          <div className="lg:col-span-2">
            <label htmlFor="enquiry-search" className="block text-xs font-semibold text-gray-600 mb-1">
              Search
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="enquiry-search"
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, email, subject, or GCN-..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy/20 focus:border-navy"
              />
            </div>
          </div>

          {/* Status */}
          <div>
            <label htmlFor="enquiry-status" className="block text-xs font-semibold text-gray-600 mb-1">
              Status
            </label>
            <select
              id="enquiry-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy/20 focus:border-navy"
            >
              <option value="">All Statuses</option>
              {CONTACT_ENQUIRY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {ENQUIRY_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          {/* Enquiry Type */}
          <div>
            <label htmlFor="enquiry-type" className="block text-xs font-semibold text-gray-600 mb-1">
              Enquiry Type
            </label>
            <select
              id="enquiry-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-navy/20 focus:border-navy"
            >
              <option value="">All Types</option>
              {CONTACT_ENQUIRY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="date-from" className="block text-xs font-semibold text-gray-600 mb-1">
                From
              </label>
              <input
                id="date-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-2 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy/20 focus:border-navy"
              />
            </div>
            <div>
              <label htmlFor="date-to" className="block text-xs font-semibold text-gray-600 mb-1">
                To
              </label>
              <input
                id="date-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-2 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy/20 focus:border-navy"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-navy text-white text-xs sm:text-sm font-semibold hover:bg-navy/90 transition-colors cursor-pointer disabled:opacity-60"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{loading ? "Filtering..." : "Apply Filters"}</span>
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs sm:text-sm font-medium hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fetchEnquiries(page)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-xs font-semibold hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-navy/30 bg-navy/5 text-navy text-xs font-semibold hover:bg-navy hover:text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </a>
          </div>
        </div>
      </form>

      {/* Enquiries Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-600">
                <th className="py-3.5 px-4">Reference ID</th>
                <th className="py-3.5 px-4">Sender</th>
                <th className="py-3.5 px-4">Organisation</th>
                <th className="py-3.5 px-4">Type</th>
                <th className="py-3.5 px-4">Subject</th>
                <th className="py-3.5 px-4">Submitted</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Email Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {enquiries.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 px-4 text-center text-gray-500">
                    No contact enquiries match the current filters.
                  </td>
                </tr>
              ) : (
                enquiries.map((item) => {
                  const canRetryEmail =
                    emailConfig.configured &&
                    (item.adminEmailStatus !== "ACCEPTED_BY_PROVIDER" ||
                      item.visitorEmailStatus !== "ACCEPTED_BY_PROVIDER");

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-navy whitespace-nowrap">
                        {item.referenceId}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-gray-900 text-xs sm:text-sm">
                          {item.fullName}
                        </div>
                        <div className="text-xs text-gray-500">{item.email}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-600 max-w-[140px] truncate">
                        {item.organisation || "—"}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-gray-700 whitespace-nowrap">
                        {ENQUIRY_TYPE_LABELS[item.enquiryType] || item.enquiryType}
                      </td>
                      <td className="py-3.5 px-4 text-xs sm:text-sm text-gray-800 max-w-[220px] truncate">
                        {item.subject}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-gray-500 whitespace-nowrap">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-bold rounded-full border ${getStatusBadgeClass(
                            item.status
                          )}`}
                        >
                          {ENQUIRY_STATUS_LABELS[item.status]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {shouldShowEmailAudit(item, emailConfig.configured) ? (
                          <div className="flex flex-col gap-1">
                            <span
                              className={`inline-block w-fit px-2 py-0.5 text-[10px] font-semibold rounded border ${getEmailBadgeClass(
                                item.adminEmailStatus
                              )}`}
                            >
                              Admin: {EMAIL_STATUS_LABELS[item.adminEmailStatus]}
                            </span>
                            <span
                              className={`inline-block w-fit px-2 py-0.5 text-[10px] font-semibold rounded border ${getEmailBadgeClass(
                                item.visitorEmailStatus
                              )}`}
                            >
                              Visitor: {EMAIL_STATUS_LABELS[item.visitorEmailStatus]}
                            </span>
                          </div>
                        ) : (
                          <span className="inline-block w-fit px-2 py-0.5 text-[10px] font-semibold rounded border bg-slate-100 text-slate-600 border-gray-200">
                            Manual Reply
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEnquiryModal(item)}
                            className="p-1.5 rounded-md border border-gray-200 text-navy hover:bg-navy hover:text-white transition-colors cursor-pointer"
                            title="View details"
                            aria-label={`View enquiry ${item.referenceId}`}
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canRetryEmail && (
                            <button
                              type="button"
                              disabled={retryingEmail === `${item.id}:both`}
                              onClick={() => handleRetryEmail(item, "both")}
                              className="p-1.5 rounded-md border border-amber-200 text-amber-700 hover:bg-amber-600 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                              title="Retry failed emails"
                              aria-label={`Retry emails for ${item.referenceId}`}
                            >
                              <RefreshCw
                                className={`w-4 h-4 ${
                                  retryingEmail === `${item.id}:both` ? "animate-spin" : ""
                                }`}
                              />
                            </button>
                          )}
                          {item.status !== "SPAM" && (
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: "spam", enquiry: item })}
                              className="p-1.5 rounded-md border border-gray-200 text-gray-600 hover:bg-red-600 hover:text-white hover:border-red-600 transition-colors cursor-pointer"
                              title="Mark as spam"
                              aria-label={`Mark ${item.referenceId} as spam`}
                            >
                              <ShieldAlert className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmAction({ type: "delete", enquiry: item })}
                            className="p-1.5 rounded-md border border-gray-200 text-red-600 hover:bg-red-600 hover:text-white hover:border-red-600 transition-colors cursor-pointer"
                            title="Delete enquiry"
                            aria-label={`Delete enquiry ${item.referenceId}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-4 py-3.5 border-t border-gray-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-600">
            <span>
              Showing page <strong>{pagination.page}</strong> of{" "}
              <strong>{pagination.totalPages}</strong> ({pagination.total} records)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() => handlePageChange(pagination.page - 1)}
                className="px-3 py-1.5 rounded-md border border-gray-300 bg-white font-semibold text-navy disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => handlePageChange(pagination.page + 1)}
                className="px-3 py-1.5 rounded-md border border-gray-300 bg-white font-semibold text-navy disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Enquiry Detail Drawer / Modal */}
      {selectedEnquiry && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="enquiry-detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedEnquiry(null);
          }}
        >
          <div className="bg-white rounded-xl border border-gray-200 shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="shrink-0 bg-navy text-white px-6 py-4 flex items-center justify-between gap-4 border-b-2 border-saffron z-10">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold">
                  {selectedEnquiry.referenceId}
                </p>
                <h2 id="enquiry-detail-title" className="font-playfair text-xl font-bold truncate">
                  {selectedEnquiry.subject}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEnquiry(null)}
                className="shrink-0 p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron"
                aria-label="Close detail dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
              {/* Sender Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-gray-200 rounded-lg p-4">
                <div>
                  <span className="block text-[11px] uppercase font-bold text-gray-500">
                    Sender Name
                  </span>
                  <span className="font-semibold text-gray-900">{selectedEnquiry.fullName}</span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase font-bold text-gray-500">
                    Email Address
                  </span>
                  <a
                    href={`mailto:${selectedEnquiry.email}`}
                    className="font-semibold text-navy hover:text-saffron underline"
                  >
                    {selectedEnquiry.email}
                  </a>
                </div>
                <div>
                  <span className="block text-[11px] uppercase font-bold text-gray-500">
                    Phone Number
                  </span>
                  <span className="text-gray-800">{selectedEnquiry.phone || "Not provided"}</span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase font-bold text-gray-500">
                    Organisation
                  </span>
                  <span className="text-gray-800">
                    {selectedEnquiry.organisation || "Not provided"}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase font-bold text-gray-500">
                    Enquiry Type
                  </span>
                  <span className="font-medium text-gray-800">
                    {ENQUIRY_TYPE_LABELS[selectedEnquiry.enquiryType]}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] uppercase font-bold text-gray-500">
                    Submitted &amp; Privacy Consent
                  </span>
                  <span className="text-xs text-gray-700">
                    {formatDateTime(selectedEnquiry.createdAt)} (Privacy accepted)
                  </span>
                </div>
              </div>

              {/* Message */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Complete Message
                </h3>
                <div className="p-4 bg-white border border-gray-200 rounded-lg whitespace-pre-wrap text-gray-800 leading-relaxed">
                  {selectedEnquiry.message}
                </div>
              </div>

              {/* Email Delivery Audit (shown when automated email is active or delivery history exists) */}
              {shouldShowEmailAudit(selectedEnquiry, emailConfig.configured) && (
              <div className="bg-slate-50 border border-gray-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                    Transactional Email Delivery
                  </h3>
                  {emailConfig.configured &&
                    (selectedEnquiry.adminEmailStatus !== "ACCEPTED_BY_PROVIDER" ||
                      selectedEnquiry.visitorEmailStatus !== "ACCEPTED_BY_PROVIDER") && (
                      <button
                        type="button"
                        disabled={Boolean(retryingEmail)}
                        onClick={() => handleRetryEmail(selectedEnquiry, "both")}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-navy text-white text-xs font-semibold hover:bg-navy/90 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${retryingEmail ? "animate-spin" : ""}`}
                        />
                        <span>Retry Failed Emails</span>
                      </button>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white border border-gray-200 rounded-md space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy">Admin Notification</span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getEmailBadgeClass(
                          selectedEnquiry.adminEmailStatus
                        )}`}
                      >
                        {EMAIL_STATUS_LABELS[selectedEnquiry.adminEmailStatus]}
                      </span>
                    </div>
                    <p className="text-gray-500">
                      Attempts: {selectedEnquiry.adminEmailAttemptCount} | Last:{" "}
                      {formatDateTime(selectedEnquiry.adminEmailLastAttemptAt)}
                    </p>
                    {selectedEnquiry.adminEmailError && (
                      <p className="text-red-600 break-words">{selectedEnquiry.adminEmailError}</p>
                    )}
                    {emailConfig.configured &&
                      selectedEnquiry.adminEmailStatus !== "ACCEPTED_BY_PROVIDER" && (
                        <button
                          type="button"
                          disabled={Boolean(retryingEmail)}
                          onClick={() => handleRetryEmail(selectedEnquiry, "admin")}
                          className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded border border-navy/30 text-navy font-semibold hover:bg-navy hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${
                              retryingEmail === `${selectedEnquiry.id}:admin` ? "animate-spin" : ""
                            }`}
                          />
                          <span>Retry Admin Email</span>
                        </button>
                      )}
                  </div>

                  <div className="p-3 bg-white border border-gray-200 rounded-md space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-navy">Visitor Acknowledgement</span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${getEmailBadgeClass(
                          selectedEnquiry.visitorEmailStatus
                        )}`}
                      >
                        {EMAIL_STATUS_LABELS[selectedEnquiry.visitorEmailStatus]}
                      </span>
                    </div>
                    <p className="text-gray-500">
                      Attempts: {selectedEnquiry.visitorEmailAttemptCount} | Last:{" "}
                      {formatDateTime(selectedEnquiry.visitorEmailLastAttemptAt)}
                    </p>
                    {selectedEnquiry.visitorEmailError && (
                      <p className="text-red-600 break-words">
                        {selectedEnquiry.visitorEmailError}
                      </p>
                    )}
                    {emailConfig.configured &&
                      selectedEnquiry.visitorEmailStatus !== "ACCEPTED_BY_PROVIDER" && (
                        <button
                          type="button"
                          disabled={Boolean(retryingEmail)}
                          onClick={() => handleRetryEmail(selectedEnquiry, "visitor")}
                          className="mt-1 inline-flex items-center gap-1 px-2.5 py-1 rounded border border-navy/30 text-navy font-semibold hover:bg-navy hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${
                              retryingEmail === `${selectedEnquiry.id}:visitor` ? "animate-spin" : ""
                            }`}
                          />
                          <span>Retry Visitor Email</span>
                        </button>
                      )}
                  </div>
                </div>
              </div>
              )}

              {/* Admin Status & Private Notes */}
              <div className="space-y-4 border-t border-gray-200 pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="modal-status"
                      className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1"
                    >
                      Enquiry Status
                    </label>
                    <select
                      id="modal-status"
                      value={modalStatus}
                      onChange={(e) =>
                        setModalStatus(e.target.value as ContactEnquiryStatusValue)
                      }
                      className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white"
                    >
                      {CONTACT_ENQUIRY_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ENQUIRY_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <a
                      href={`mailto:${selectedEnquiry.email}?subject=${encodeURIComponent(
                        `Re: ${selectedEnquiry.subject} [${selectedEnquiry.referenceId}]`
                      )}`}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-navy text-navy text-sm font-semibold hover:bg-navy hover:text-white transition-colors"
                    >
                      <Mail className="w-4 h-4" />
                      <span>Reply via Email</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="modal-notes"
                    className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1"
                  >
                    Private Internal Admin Notes
                  </label>
                  <textarea
                    id="modal-notes"
                    rows={3}
                    value={modalNotes}
                    onChange={(e) => setModalNotes(e.target.value)}
                    placeholder="Add internal review notes (never visible to visitors)..."
                    className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy/20 focus:border-navy"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmAction({ type: "delete", enquiry: selectedEnquiry })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Enquiry</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedEnquiry(null)}
                      className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      disabled={savingModal}
                      onClick={handleSaveModalChanges}
                      className="px-5 py-2 rounded-lg bg-navy text-white text-sm font-semibold hover:bg-navy/90 cursor-pointer disabled:opacity-60"
                    >
                      {savingModal ? "Saving..." : "Save Changes"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Destructive / Spam Actions */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
        >
          <div className="bg-white rounded-xl border border-gray-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <h3 id="confirm-dialog-title" className="font-playfair text-xl font-bold text-navy">
              {confirmAction.type === "delete"
                ? "Confirm Enquiry Deletion"
                : "Mark Enquiry as Spam"}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">
              {confirmAction.type === "delete"
                ? `Are you sure you want to permanently delete enquiry ${confirmAction.enquiry.referenceId} from ${confirmAction.enquiry.fullName}? This action cannot be undone.`
                : `Mark enquiry ${confirmAction.enquiry.referenceId} from ${confirmAction.enquiry.fullName} as Spam?`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmBusy}
                onClick={handleConfirmedAction}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-60"
              >
                {confirmBusy
                  ? "Processing..."
                  : confirmAction.type === "delete"
                    ? "Delete Permanently"
                    : "Confirm Spam"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
