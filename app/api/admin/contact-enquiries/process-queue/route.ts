import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import {
  getEmailConfigStatus,
  getRollingEmailQuotaStatus,
  processQueuedEnquiryEmails,
} from "@/lib/email";

export async function POST() {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const emailConfig = getEmailConfigStatus();
    if (!emailConfig.configured) {
      return NextResponse.json(
        { error: emailConfig.reason || "Email provider is not configured." },
        { status: 400 }
      );
    }

    const result = await processQueuedEnquiryEmails(20);
    const [quota, remainingQueuedCount] = await Promise.all([
      getRollingEmailQuotaStatus(),
      prisma.contactEnquiry.count({
        where: {
          status: { not: "SPAM" },
          OR: [{ adminEmailStatus: "QUEUED" }, { visitorEmailStatus: "QUEUED" }],
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      processed: result.processed,
      sentCount: result.sentCount,
      quota,
      queuedCount: remainingQueuedCount,
      message:
        result.sentCount > 0
          ? `Dispatched ${result.sentCount} queued email notification(s).`
          : result.reason || "No queued email notifications were sent.",
    });
  } catch (error) {
    console.error(
      "[API_ADMIN_PROCESS_QUEUE_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to process queued email notifications." },
      { status: 500 }
    );
  }
}
