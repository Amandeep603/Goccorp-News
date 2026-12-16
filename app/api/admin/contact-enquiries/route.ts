import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import { buildEnquiryWhereClause } from "@/lib/contactEnquiryQuery";
import {
  getEmailConfigStatus,
  getRollingEmailQuotaStatus,
} from "@/lib/email";

export const dynamic = "force-dynamic";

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
