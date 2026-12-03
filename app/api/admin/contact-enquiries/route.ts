import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import {
  CONTACT_ENQUIRY_STATUSES,
  CONTACT_ENQUIRY_TYPES,
  type ContactEnquiryStatusValue,
  type ContactEnquiryTypeValue,
} from "@/lib/validations/contact";
import {
  getEmailConfigStatus,
  getRollingEmailQuotaStatus,
} from "@/lib/email";

export const dynamic = "force-dynamic";

export function buildEnquiryWhereClause(searchParams: URLSearchParams) {
  const search = searchParams.get("search")?.trim() || "";
  const status = searchParams.get("status")?.trim() || "";
  const enquiryType = searchParams.get("enquiryType")?.trim() || "";
  const dateFrom = searchParams.get("dateFrom")?.trim() || "";
  const dateTo = searchParams.get("dateTo")?.trim() || "";

  const where: Record<string, unknown> = {};

  if (
    status &&
    (CONTACT_ENQUIRY_STATUSES as readonly string[]).includes(status)
  ) {
    where.status = status as ContactEnquiryStatusValue;
  }

  const validTypes = CONTACT_ENQUIRY_TYPES.map((t) => t.value) as string[];
  if (enquiryType && validTypes.includes(enquiryType)) {
    where.enquiryType = enquiryType as ContactEnquiryTypeValue;
  }

  if (dateFrom || dateTo) {
    const createdAtFilter: { gte?: Date; lte?: Date } = {};
    if (dateFrom) {
      const from = new Date(`${dateFrom}T00:00:00.000Z`);
      if (!Number.isNaN(from.getTime())) createdAtFilter.gte = from;
    }
    if (dateTo) {
      const to = new Date(`${dateTo}T23:59:59.999Z`);
      if (!Number.isNaN(to.getTime())) createdAtFilter.lte = to;
    }
    if (createdAtFilter.gte || createdAtFilter.lte) {
      where.createdAt = createdAtFilter;
    }
  }

  if (search) {
    where.OR = [
      { referenceId: { contains: search, mode: "insensitive" } },
      { fullName: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
      { subject: { contains: search, mode: "insensitive" } },
      { organisation: { contains: search, mode: "insensitive" } },
    ];
  }

  return where;
}

export async function GET(req: Request) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(searchParams.get("limit") || "15", 10) || 15)
    );
    const skip = (page - 1) * limit;

    const where = buildEnquiryWhereClause(searchParams);

    const [
      enquiries,
      filteredTotal,
      totalCount,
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
        skip,
        take: limit,
        select: {
          id: true,
          referenceId: true,
          fullName: true,
          email: true,
          phone: true,
          organisation: true,
          enquiryType: true,
          subject: true,
          message: true,
          privacyAcceptedAt: true,
          status: true,
          adminNotes: true,
          adminEmailStatus: true,
          adminEmailError: true,
          adminEmailAttemptCount: true,
          adminEmailLastAttemptAt: true,
          adminEmailSentAt: true,
          visitorEmailStatus: true,
          visitorEmailError: true,
          visitorEmailAttemptCount: true,
          visitorEmailLastAttemptAt: true,
          visitorEmailSentAt: true,
          createdAt: true,
          updatedAt: true,
          resolvedAt: true,
        },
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

    const emailConfig = getEmailConfigStatus();

    return NextResponse.json({
      success: true,
      enquiries,
      pagination: {
        page,
        limit,
        total: filteredTotal,
        totalPages: Math.max(1, Math.ceil(filteredTotal / limit)),
      },
      summary: {
        total: totalCount,
        newCount,
        inProgressCount,
        resolvedCount,
        spamCount,
      },
      emailConfig: {
        configured: emailConfig.configured,
        provider: emailConfig.provider,
        reason: emailConfig.reason || null,
        quota,
        queuedCount,
      },
    });
  } catch (error) {
    console.error(
      "[API_ADMIN_CONTACT_ENQUIRIES_GET_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to retrieve contact enquiries." },
      { status: 500 }
    );
  }
}
