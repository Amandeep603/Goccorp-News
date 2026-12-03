import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import {
  dispatchEnquiryEmails,
  getEmailConfigStatus,
  getRollingEmailQuotaStatus,
} from "@/lib/email";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export async function POST(req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    if (!OBJECT_ID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid enquiry ID." }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const rawTarget = (body as { target?: unknown }).target;
    const target: "both" | "admin" | "visitor" =
      rawTarget === "admin" || rawTarget === "visitor" ? rawTarget : "both";

    const existing = await prisma.contactEnquiry.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Contact enquiry not found." }, { status: 404 });
    }

    const emailConfig = getEmailConfigStatus();
    if (!emailConfig.configured) {
      return NextResponse.json(
        {
          error:
            emailConfig.reason ||
            "Transactional email provider is not configured on the server.",
        },
        { status: 400 }
      );
    }

    const adminNeedsSend =
      (target === "both" || target === "admin") &&
      existing.adminEmailStatus !== "ACCEPTED_BY_PROVIDER";
    const visitorNeedsSend =
      (target === "both" || target === "visitor") &&
      existing.visitorEmailStatus !== "ACCEPTED_BY_PROVIDER";

    if (!adminNeedsSend && !visitorNeedsSend) {
      return NextResponse.json(
        {
          error:
            "Requested notification email(s) were already accepted by the email provider. Duplicate send blocked.",
        },
        { status: 409 }
      );
    }

    const result = await dispatchEnquiryEmails(id, target);
    const quota = await getRollingEmailQuotaStatus();

    const adminQueued =
      (target === "both" || target === "admin") &&
      result.enquiry.adminEmailStatus === "QUEUED";
    const visitorQueued =
      (target === "both" || target === "visitor") &&
      result.enquiry.visitorEmailStatus === "QUEUED";
    const adminFailed =
      (target === "both" || target === "admin") &&
      result.enquiry.adminEmailStatus === "FAILED";
    const visitorFailed =
      (target === "both" || target === "visitor") &&
      result.enquiry.visitorEmailStatus === "FAILED";

    let message = "Email accepted by mail server.";
    if (adminFailed || visitorFailed) {
      message = "Email delivery attempt failed. Review the error details below.";
    } else if (adminQueued || visitorQueued) {
      message =
        "Rolling 24-hour automated limit (80/80) reached. Unsent notification remains queued.";
    }

    return NextResponse.json({
      success: !(adminFailed || visitorFailed),
      enquiry: result.enquiry,
      adminAttempted: result.adminAttempted,
      visitorAttempted: result.visitorAttempted,
      quota,
      message,
    });
  } catch (error) {
    console.error(
      "[API_ADMIN_RETRY_EMAIL_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to retry email notifications." },
      { status: 500 }
    );
  }
}
