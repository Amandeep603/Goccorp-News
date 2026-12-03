import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  contactEnquirySchema,
  createSubmissionHash,
  generateEnquiryReferenceId,
  hashIpForRateLimit,
} from "@/lib/validations/contact";
import { dispatchEnquiryEmails, getEmailConfigStatus } from "@/lib/email";
import { getBaseUrl } from "@/lib/seo";

const RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_SUBMISSIONS_PER_IP = 5;
const MAX_SUBMISSIONS_PER_EMAIL = 5;
const DUPLICATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

function isAllowedOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // Non-browser / same-origin clients without Origin header

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = (req.headers.get("host") || "").toLowerCase();
    const configuredHost = new URL(getBaseUrl()).host.toLowerCase();

    if (requestHost && originHost === requestHost) return true;
    if (originHost === configuredHost) return true;
    if (
      process.env.NODE_ENV !== "production" &&
      (originHost.startsWith("localhost:") || originHost.startsWith("127.0.0.1:"))
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    if (!isAllowedOrigin(req)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== "object") {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    // Honeypot spam check before rate-limit / DB write
    const honeypot =
      typeof (rawBody as { website?: unknown }).website === "string"
        ? (rawBody as { website: string }).website.trim()
        : "";
    if (honeypot.length > 0) {
      return NextResponse.json(
        { error: "Submission rejected due to spam detection." },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(req);
    const ipHash = hashIpForRateLimit(clientIp);

    // Fast in-memory pre-check + MongoDB-backed multi-instance AWS rate limit
    const memLimit = checkRateLimit(ipHash, "contact-enquiry", 10, RATE_WINDOW_MS);
    if (!memLimit.success) {
      return NextResponse.json(
        {
          error:
            "Too many contact enquiries submitted recently. Please wait a few minutes before trying again.",
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(
              Math.max(1, Math.ceil((memLimit.reset - Date.now()) / 1000))
            ),
          },
        }
      );
    }

    const parsed = contactEnquirySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please review the highlighted fields and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const windowStart = new Date(Date.now() - RATE_WINDOW_MS);
    const duplicateWindowStart = new Date(Date.now() - DUPLICATE_WINDOW_MS);
    const submissionHash = createSubmissionHash(
      data.email,
      data.subject,
      data.message
    );

    const [ipRecentCount, emailRecentCount, existingDuplicate] = await Promise.all([
      prisma.contactEnquiry.count({
        where: {
          ipHash,
          createdAt: { gte: windowStart },
        },
      }),
      prisma.contactEnquiry.count({
        where: {
          email: data.email,
          createdAt: { gte: windowStart },
        },
      }),
      prisma.contactEnquiry.findFirst({
        where: {
          submissionHash,
          createdAt: { gte: duplicateWindowStart },
        },
        select: { id: true, referenceId: true },
      }),
    ]);

    if (existingDuplicate) {
      return NextResponse.json(
        {
          error:
            "A matching enquiry was already submitted recently. Please check your reference number.",
          referenceId: existingDuplicate.referenceId,
        },
        { status: 409 }
      );
    }

    if (ipRecentCount >= MAX_SUBMISSIONS_PER_IP || emailRecentCount >= MAX_SUBMISSIONS_PER_EMAIL) {
      return NextResponse.json(
        {
          error:
            "Too many contact enquiries submitted recently. Please wait 15 minutes before submitting another enquiry.",
        },
        {
          status: 429,
          headers: { "Retry-After": "900" },
        }
      );
    }

    const emailConfig = getEmailConfigStatus();

    // 1. Persist enquiry to MongoDB BEFORE attempting email delivery
    let createdEnquiry = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      const candidateRef = generateEnquiryReferenceId();
      try {
        createdEnquiry = await prisma.contactEnquiry.create({
          data: {
            referenceId: candidateRef,
            fullName: data.fullName,
            email: data.email,
            phone: data.phone || null,
            organisation: data.organisation || null,
            enquiryType: data.enquiryType,
            subject: data.subject,
            message: data.message,
            privacyAcceptedAt: new Date(),
            status: "NEW",
            adminEmailStatus: emailConfig.configured ? "PENDING" : "NOT_CONFIGURED",
            visitorEmailStatus: emailConfig.configured ? "PENDING" : "NOT_CONFIGURED",
            ipHash,
            submissionHash,
          },
        });
        break;
      } catch (createErr: unknown) {
        const prismaErr = createErr as { code?: string };
        if (prismaErr?.code === "P2002" && attempt < 2) {
          continue;
        }
        throw createErr;
      }
    }

    if (!createdEnquiry) {
      throw new Error("Could not persist contact enquiry.");
    }

    // 2. Attempt transactional emails ONLY when an email provider is configured
    let adminEmailStatus = createdEnquiry.adminEmailStatus;
    let visitorEmailStatus = createdEnquiry.visitorEmailStatus;

    if (emailConfig.configured) {
      try {
        const dispatchResult = await dispatchEnquiryEmails(createdEnquiry.id, "both");
        adminEmailStatus = dispatchResult.enquiry.adminEmailStatus;
        visitorEmailStatus = dispatchResult.enquiry.visitorEmailStatus;
      } catch (emailErr) {
        console.error(
          "[CONTACT_EMAIL_DISPATCH_ERROR]",
          createdEnquiry.referenceId,
          emailErr instanceof Error ? emailErr.message : "Unknown email dispatch error"
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        referenceId: createdEnquiry.referenceId,
        emailConfigured: emailConfig.configured,
        adminEmailStatus,
        visitorEmailStatus,
        message: "Your enquiry has been received and recorded.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(
      "[API_CONTACT_POST_ERROR]",
      error instanceof Error ? error.message : "Unexpected error"
    );
    return NextResponse.json(
      {
        error:
          "We could not process your enquiry right now. Please try again shortly or email news@govcorpnews.com.",
      },
      { status: 500 }
    );
  }
}
