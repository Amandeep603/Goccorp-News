import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import prisma from "@/lib/prisma";
import { authOptions, ALLOWED_ADMIN_ROLES } from "@/lib/auth";
import {
  getEmailConfigStatus,
  getRollingEmailQuotaStatus,
} from "@/lib/email";
import ContactEnquiriesManager, {
  type AdminContactEnquiryItem,
} from "@/components/admin/ContactEnquiriesManager";

export const metadata = {
  title: "Contact Enquiries",
  description: "Manage reader submissions, press releases, and enquiries",
};

export const dynamic = "force-dynamic";

interface AdminContactEnquiriesPageProps {
  searchParams: Promise<{ ref?: string }>;
}

export default async function AdminContactEnquiriesPage({
  searchParams,
}: AdminContactEnquiriesPageProps) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role || "editor";
  if (!session?.user || !ALLOWED_ADMIN_ROLES.includes(role)) {
    redirect("/admin/login");
  }

  const { ref } = await searchParams;
  const refFilter = ref?.trim() || "";
  const where = refFilter
    ? { referenceId: { contains: refFilter, mode: "insensitive" as const } }
    : {};

  const [
    enquiries,
    filteredTotal,
    total,
    newCount,
    inProgressCount,
    resolvedCount,
    spamCount,
    queuedCount,
    quota,
  ] = await Promise.all([
    prisma.contactEnquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.contactEnquiry.count({ where }),
    prisma.contactEnquiry.count(),
    prisma.contactEnquiry.count({ where: { status: "NEW" } }),
    prisma.contactEnquiry.count({ where: { status: "IN_PROGRESS" } }),
    prisma.contactEnquiry.count({ where: { status: "RESOLVED" } }),
    prisma.contactEnquiry.count({ where: { status: "SPAM" } }),
    prisma.contactEnquiry.count({
      where: {
        status: { not: "SPAM" },
        OR: [{ adminEmailStatus: "QUEUED" }, { visitorEmailStatus: "QUEUED" }],
      },
    }),
    getRollingEmailQuotaStatus(),
  ]);

  const serializedEnquiries: AdminContactEnquiryItem[] = enquiries.map((e) => ({
    id: e.id,
    referenceId: e.referenceId,
    fullName: e.fullName,
    email: e.email,
    phone: e.phone,
    organisation: e.organisation,
    enquiryType: e.enquiryType,
    subject: e.subject,
    message: e.message,
    privacyAcceptedAt: e.privacyAcceptedAt.toISOString(),
    status: e.status,
    adminNotes: e.adminNotes,
    adminEmailStatus: e.adminEmailStatus,
    adminEmailError: e.adminEmailError,
    adminEmailAttemptCount: e.adminEmailAttemptCount,
    adminEmailLastAttemptAt: e.adminEmailLastAttemptAt
      ? e.adminEmailLastAttemptAt.toISOString()
      : null,
    adminEmailSentAt: e.adminEmailSentAt ? e.adminEmailSentAt.toISOString() : null,
    visitorEmailStatus: e.visitorEmailStatus,
    visitorEmailError: e.visitorEmailError,
    visitorEmailAttemptCount: e.visitorEmailAttemptCount,
    visitorEmailLastAttemptAt: e.visitorEmailLastAttemptAt
      ? e.visitorEmailLastAttemptAt.toISOString()
      : null,
    visitorEmailSentAt: e.visitorEmailSentAt ? e.visitorEmailSentAt.toISOString() : null,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    resolvedAt: e.resolvedAt ? e.resolvedAt.toISOString() : null,
  }));

  const emailConfig = getEmailConfigStatus();

  return (
    <div className="max-w-[1440px] mx-auto space-y-5 font-sans">
      {/* Header Bar */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-navy tracking-tight">
          Contact Enquiries
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-gray-500">
          Review reader enquiries, press release submissions, and delivery status.
        </p>
      </div>

      <ContactEnquiriesManager
        initialEnquiries={serializedEnquiries}
        initialSummary={{
          total,
          newCount,
          inProgressCount,
          resolvedCount,
          spamCount,
        }}
        initialPagination={{
          page: 1,
          limit: 15,
          total: filteredTotal,
          totalPages: Math.max(1, Math.ceil(filteredTotal / 15)),
        }}
        initialEmailConfig={{
          configured: emailConfig.configured,
          provider: emailConfig.provider,
          reason: emailConfig.reason || null,
          quota,
          queuedCount,
        }}
        initialRefFilter={refFilter}
      />
    </div>
  );
}
