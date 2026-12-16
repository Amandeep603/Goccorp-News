import crypto from "crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import prisma from "@/lib/prisma";
import { getBaseUrl, OFFICIAL_EMAIL, CANONICAL_PRODUCTION_URL } from "@/lib/seo";
import {
  ENQUIRY_TYPE_LABELS,
  escapeHtml,
  stripHeaderControlChars,
  type ContactEnquiryTypeValue,
} from "@/lib/validations/contact";

export type EmailProviderType = "smtp" | "ses" | "resend" | "none";

export const DAILY_AUTOMATED_EMAIL_LIMIT = 80;
const ROLLING_WINDOW_MS = 24 * 60 * 60 * 1000;
const STALE_RESERVATION_MS = 2 * 60 * 1000;
const ENQUIRY_SEND_LOCK_MS = 60 * 1000;

export interface EmailConfigStatus {
  configured: boolean;
  provider: EmailProviderType;
  fromAddress: string;
  adminRecipient: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  reason?: string;
}

export interface EmailSendResult {
  status: "ACCEPTED_BY_PROVIDER" | "FAILED" | "QUEUED" | "NOT_CONFIGURED";
  providerId?: string;
  error?: string;
}

export interface RollingQuotaStatus {
  limit: number;
  used: number;
  activeReservations: number;
  remaining: number;
  windowHours: number;
  nextAvailableAt: string | null;
}

export interface EnquiryEmailPayload {
  id: string;
  referenceId: string;
  fullName: string;
  email: string;
  phone: string | null;
  organisation: string | null;
  enquiryType: ContactEnquiryTypeValue;
  subject: string;
  message: string;
  createdAt: Date;
}

interface SmtpSettings {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
}

function getSmtpSettings(): { settings: SmtpSettings | null; missingFields: string[] } {
  const host = (process.env.SMTP_HOST || "").trim();
  const rawPort = parseInt((process.env.SMTP_PORT || "465").trim(), 10);
  const port = Number.isFinite(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 465;
  const rawSecure = (process.env.SMTP_SECURE || "").trim().toLowerCase();
  const secure = rawSecure === "true" ? true : rawSecure === "false" ? false : port === 465;
  const user = (process.env.SMTP_USER || "").trim();
  const pass = process.env.SMTP_PASSWORD || "";

  const missingFields: string[] = [];
  if (!host) missingFields.push("SMTP_HOST");
  if (!user) missingFields.push("SMTP_USER");
  if (!pass.trim()) missingFields.push("SMTP_PASSWORD");

  if (missingFields.length > 0) {
    return { settings: null, missingFields };
  }

  return {
    settings: { host, port, secure, user, pass },
    missingFields: [],
  };
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const fromAddress = (process.env.EMAIL_FROM || "").trim();
  const adminRecipient = (
    process.env.EMAIL_ADMIN_TO ||
    process.env.CONTACT_ADMIN_EMAIL ||
    OFFICIAL_EMAIL
  ).trim();
  const requestedProvider = (process.env.EMAIL_PROVIDER || "").trim().toLowerCase();

  if (requestedProvider === "none" || requestedProvider === "disabled") {
    return {
      configured: false,
      provider: "none",
      fromAddress,
      adminRecipient,
      reason: "Email delivery is disabled (EMAIL_PROVIDER=none).",
    };
  }

  const { settings: smtpSettings, missingFields: smtpMissing } = getSmtpSettings();
  const smtpConfigured = Boolean(fromAddress && smtpSettings);

  const sesRegion = (process.env.AWS_SES_REGION || process.env.AWS_REGION || "").trim();
  const hasExplicitAwsCreds = Boolean(
    process.env.AWS_ACCESS_KEY_ID?.trim() && process.env.AWS_SECRET_ACCESS_KEY?.trim()
  );
  const hasAwsIamRuntime =
    process.env.AWS_SES_USE_IAM_ROLE === "true" ||
    Boolean(process.env.AWS_EXECUTION_ENV || process.env.ECS_CONTAINER_METADATA_URI_V4);
  const sesConfigured = Boolean(fromAddress && sesRegion && (hasExplicitAwsCreds || hasAwsIamRuntime));

  const resendApiKey = (process.env.RESEND_API_KEY || "").trim();
  const resendConfigured = Boolean(fromAddress && resendApiKey);

  if (requestedProvider === "smtp") {
    if (smtpConfigured && smtpSettings) {
      return {
        configured: true,
        provider: "smtp",
        fromAddress,
        adminRecipient,
        smtpHost: smtpSettings.host,
        smtpPort: smtpSettings.port,
        smtpSecure: smtpSettings.secure,
        smtpUser: smtpSettings.user,
      };
    }
    const missing = [...(fromAddress ? [] : ["EMAIL_FROM"]), ...smtpMissing];
    return {
      configured: false,
      provider: "none",
      fromAddress,
      adminRecipient,
      reason: `SMTP provider selected but missing environment variable(s): ${missing.join(", ")}.`,
    };
  }

  if (requestedProvider === "ses") {
    if (sesConfigured) {
      return { configured: true, provider: "ses", fromAddress, adminRecipient };
    }
    return {
      configured: false,
      provider: "none",
      fromAddress,
      adminRecipient,
      reason:
        "AWS SES selected but EMAIL_FROM, AWS_SES_REGION/AWS_REGION, or AWS credentials/IAM role are not configured.",
    };
  }

  if (requestedProvider === "resend") {
    if (resendConfigured) {
      return { configured: true, provider: "resend", fromAddress, adminRecipient };
    }
    return {
      configured: false,
      provider: "none",
      fromAddress,
      adminRecipient,
      reason: "Resend selected but EMAIL_FROM or RESEND_API_KEY is not configured.",
    };
  }

  // Default auto-detect order: Hostinger SMTP primary -> AWS SES -> Resend
  if (smtpConfigured && smtpSettings) {
    return {
      configured: true,
      provider: "smtp",
      fromAddress,
      adminRecipient,
      smtpHost: smtpSettings.host,
      smtpPort: smtpSettings.port,
      smtpSecure: smtpSettings.secure,
      smtpUser: smtpSettings.user,
    };
  }
  if (sesConfigured) {
    return { configured: true, provider: "ses", fromAddress, adminRecipient };
  }
  if (resendConfigured) {
    return { configured: true, provider: "resend", fromAddress, adminRecipient };
  }

  return {
    configured: false,
    provider: "none",
    fromAddress,
    adminRecipient,
    reason:
      "No transactional email provider configured. Configure SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and EMAIL_FROM.",
  };
}

let cachedSmtpTransporter: Transporter | null = null;
let cachedSmtpFingerprint: string | null = null;

export function createSmtpTransporter(): Transporter {
  const { settings } = getSmtpSettings();
  if (!settings) {
    throw new Error("SMTP configuration is incomplete.");
  }

  const secretHash = crypto.createHash("sha256").update(settings.pass).digest("hex");
  const fingerprint = `${settings.host}:${settings.port}:${settings.secure}:${settings.user}:${secretHash}`;

  if (!cachedSmtpTransporter || cachedSmtpFingerprint !== fingerprint) {
    cachedSmtpTransporter = nodemailer.createTransport({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      auth: {
        user: settings.user,
        pass: settings.pass,
      },
      tls: {
        rejectUnauthorized: true,
        minVersion: "TLSv1.2",
      },
      disableFileAccess: true,
      disableUrlAccess: true,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    cachedSmtpFingerprint = fingerprint;
  }

  return cachedSmtpTransporter;
}

let cachedSesClient: SESv2Client | null = null;
let cachedSesRegion: string | null = null;

function getSesClient(region: string): SESv2Client {
  if (!cachedSesClient || cachedSesRegion !== region) {
    const hasExplicit = Boolean(
      process.env.AWS_ACCESS_KEY_ID?.trim() && process.env.AWS_SECRET_ACCESS_KEY?.trim()
    );
    cachedSesClient = new SESv2Client({
      region,
      ...(hasExplicit
        ? {
            credentials: {
              accessKeyId: process.env.AWS_ACCESS_KEY_ID!.trim(),
              secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!.trim(),
            },
          }
        : {}),
    });
    cachedSesRegion = region;
  }
  return cachedSesClient;
}

interface InternalSendResult extends EmailSendResult {
  retryable?: boolean;
}

function isRetryableSmtpError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const smtpErr = err as { code?: string; responseCode?: number };
  // Never retry authentication errors or permanent 5xx SMTP rejections
  if (smtpErr.code === "EAUTH") return false;
  if (
    typeof smtpErr.responseCode === "number" &&
    smtpErr.responseCode >= 500 &&
    smtpErr.responseCode < 600
  ) {
    return false;
  }
  return true;
}

async function sendViaProviderOnce(params: {
  to: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
}): Promise<InternalSendResult> {
  const config = getEmailConfigStatus();
  if (!config.configured || config.provider === "none") {
    return {
      status: "NOT_CONFIGURED",
      error: config.reason || "Email provider not configured.",
    };
  }

  const safeTo = stripHeaderControlChars(params.to);
  const safeReplyTo = stripHeaderControlChars(params.replyTo);
  const safeSubject = stripHeaderControlChars(params.subject);

  try {
    if (config.provider === "smtp") {
      const transporter = createSmtpTransporter();
      const info = await transporter.sendMail({
        from: config.fromAddress,
        to: safeTo,
        replyTo: safeReplyTo,
        subject: safeSubject,
        html: params.html,
        text: params.text,
      });

      const accepted = Array.isArray(info.accepted) ? info.accepted : [];
      const rejected = Array.isArray(info.rejected) ? info.rejected : [];

      if (accepted.length === 0 || rejected.length > 0) {
        return {
          status: "FAILED",
          retryable: false,
          error: `SMTP server rejected recipient (${rejected.join(", ") || "no accepted recipients"}).`.slice(
            0,
            300
          ),
        };
      }

      return {
        status: "ACCEPTED_BY_PROVIDER",
        providerId: typeof info.messageId === "string" ? info.messageId : undefined,
      };
    }

    if (config.provider === "ses") {
      const region = (process.env.AWS_SES_REGION || process.env.AWS_REGION || "").trim();
      const client = getSesClient(region);
      const configSetName = process.env.AWS_SES_CONFIGURATION_SET?.trim() || undefined;

      const command = new SendEmailCommand({
        FromEmailAddress: config.fromAddress,
        Destination: { ToAddresses: [safeTo] },
        ReplyToAddresses: [safeReplyTo],
        Content: {
          Simple: {
            Subject: { Data: safeSubject, Charset: "UTF-8" },
            Body: {
              Html: { Data: params.html, Charset: "UTF-8" },
              Text: { Data: params.text, Charset: "UTF-8" },
            },
          },
        },
        ...(configSetName ? { ConfigurationSetName: configSetName } : {}),
      });

      const response = await client.send(command);
      return {
        status: "ACCEPTED_BY_PROVIDER",
        providerId: response.MessageId || undefined,
      };
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.fromAddress,
        to: [safeTo],
        reply_to: safeReplyTo,
        subject: safeSubject,
        html: params.html,
        text: params.text,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        status: "FAILED",
        retryable: res.status >= 500 || res.status === 429,
        error: String(data?.message || data?.error || `Resend HTTP ${res.status}`).slice(0, 300),
      };
    }

    return {
      status: "ACCEPTED_BY_PROVIDER",
      providerId: typeof data?.id === "string" ? data.id : undefined,
    };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Email provider request failed";
    // Strip any accidental credential echoes before storing/returning errors
    const sanitized = rawMsg.replace(/(pass(word)?\s*[:=]\s*)\S+/gi, "$1[REDACTED]").slice(0, 300);
    return {
      status: "FAILED",
      retryable: config.provider === "smtp" ? isRetryableSmtpError(err) : true,
      error: sanitized,
    };
  }
}

async function sendWithTransientRetry(params: {
  to: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const firstAttempt = await sendViaProviderOnce(params);
  if (firstAttempt.status !== "FAILED" || !firstAttempt.retryable) {
    return {
      status: firstAttempt.status,
      providerId: firstAttempt.providerId,
      error: firstAttempt.error,
    };
  }
  await new Promise((resolve) => setTimeout(resolve, 400));
  const secondAttempt = await sendViaProviderOnce(params);
  return {
    status: secondAttempt.status,
    providerId: secondAttempt.providerId,
    error: secondAttempt.error,
  };
}

/**
 * Computes current automated email usage over a persistent rolling 24-hour window.
 */
export async function getRollingEmailQuotaStatus(): Promise<RollingQuotaStatus> {
  const now = Date.now();
  const windowStart = new Date(now - ROLLING_WINDOW_MS);
  const staleCutoff = new Date(now - STALE_RESERVATION_MS);

  const [acceptedCount, activeReservations, oldestAccepted] = await Promise.all([
    prisma.emailDispatchQuotaLog.count({
      where: { status: "ACCEPTED", createdAt: { gte: windowStart } },
    }),
    prisma.emailDispatchQuotaLog.count({
      where: { status: "RESERVED", createdAt: { gte: staleCutoff } },
    }),
    prisma.emailDispatchQuotaLog.findFirst({
      where: { status: "ACCEPTED", createdAt: { gte: windowStart } },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    }),
  ]);

  const totalUsed = acceptedCount + activeReservations;
  const remaining = Math.max(0, DAILY_AUTOMATED_EMAIL_LIMIT - totalUsed);

  return {
    limit: DAILY_AUTOMATED_EMAIL_LIMIT,
    used: acceptedCount,
    activeReservations,
    remaining,
    windowHours: 24,
    nextAvailableAt:
      remaining === 0 && oldestAccepted
        ? new Date(oldestAccepted.createdAt.getTime() + ROLLING_WINDOW_MS).toISOString()
        : null,
  };
}

/**
 * Reserves one slot against the persistent 80-email / 24h rolling quota.
 * Uses a two-phase count check so concurrent bursts fail closed without exceeding 80.
 */
export async function reserveRollingEmailQuotaSlot(params: {
  enquiryId?: string;
  recipient: "admin" | "visitor" | "test";
  provider: EmailProviderType;
}): Promise<{ reserved: true; reservationId: string } | { reserved: false }> {
  const now = Date.now();
  const windowStart = new Date(now - ROLLING_WINDOW_MS);
  const staleCutoff = new Date(now - STALE_RESERVATION_MS);

  const countBefore = await prisma.emailDispatchQuotaLog.count({
    where: {
      OR: [
        { status: "ACCEPTED", createdAt: { gte: windowStart } },
        { status: "RESERVED", createdAt: { gte: staleCutoff } },
      ],
    },
  });

  if (countBefore >= DAILY_AUTOMATED_EMAIL_LIMIT) {
    return { reserved: false };
  }

  const reservation = await prisma.emailDispatchQuotaLog.create({
    data: {
      enquiryId: params.enquiryId || null,
      recipient: params.recipient,
      provider: params.provider,
      status: "RESERVED",
    },
  });

  const countUpToSelf = await prisma.emailDispatchQuotaLog.count({
    where: {
      OR: [
        { status: "ACCEPTED", createdAt: { gte: windowStart } },
        { status: "RESERVED", createdAt: { gte: staleCutoff } },
      ],
      createdAt: { lte: reservation.createdAt },
    },
  });

  if (countUpToSelf > DAILY_AUTOMATED_EMAIL_LIMIT) {
    await prisma.emailDispatchQuotaLog
      .delete({ where: { id: reservation.id } })
      .catch(() => null);
    return { reserved: false };
  }

  return { reserved: true, reservationId: reservation.id };
}

export async function finalizeQuotaReservation(reservationId: string, accepted: boolean) {
  if (accepted) {
    await prisma.emailDispatchQuotaLog
      .update({
        where: { id: reservationId },
        data: { status: "ACCEPTED", acceptedAt: new Date() },
      })
      .catch(() => null);
  } else {
    await prisma.emailDispatchQuotaLog
      .update({
        where: { id: reservationId },
        data: { status: "RELEASED" },
      })
      .catch(() => null);
  }
}

function buildAdminNotificationEmail(enquiry: EnquiryEmailPayload) {
  const baseUrl = getBaseUrl();
  const adminDashboardUrl = `${baseUrl}/admin/contact-enquiries?ref=${encodeURIComponent(
    enquiry.referenceId
  )}`;
  const typeLabel = ENQUIRY_TYPE_LABELS[enquiry.enquiryType] || enquiry.enquiryType;
  const submittedIst = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Kolkata",
  }).format(enquiry.createdAt);
  const submittedUtc = enquiry.createdAt.toISOString();

  const subject = `New Contact Enquiry [${enquiry.referenceId}] | GovCorp News`;

  const safeRef = escapeHtml(enquiry.referenceId);
  const safeName = escapeHtml(enquiry.fullName);
  const safeEmail = escapeHtml(enquiry.email);
  const safePhone = enquiry.phone ? escapeHtml(enquiry.phone) : null;
  const safeOrg = enquiry.organisation ? escapeHtml(enquiry.organisation) : null;
  const safeType = escapeHtml(typeLabel);
  const safeSubject = escapeHtml(enquiry.subject);
  const safeMessageHtml = escapeHtml(enquiry.message).replace(/\n/g, "<br />");
  const safeAdminUrl = escapeHtml(adminDashboardUrl);

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:Arial,Helvetica,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellpadding="0" cellspacing="0" style="max-width:620px;width:100%;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:4px;overflow:hidden;">
          <tr>
            <td style="background-color:#0A2463;padding:20px 24px;border-bottom:3px solid #FF6B00;">
              <p style="margin:0;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#cbd5e1;font-weight:700;">GovCorp News — Admin Notification</p>
              <h1 style="margin:6px 0 0 0;font-size:20px;color:#ffffff;font-weight:700;">New Contact Enquiry Received</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 16px 0;font-size:14px;color:#374151;">A new enquiry has been submitted through the GovCorp News Contact Us page. Reply directly to this email to respond to the visitor.</p>
              <table role="presentation" width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;border:1px solid #e5e7eb;font-size:13px;">
                <tr style="background-color:#f8fafc;">
                  <td style="width:160px;font-weight:700;color:#0A2463;border-bottom:1px solid #e5e7eb;">Reference ID</td>
                  <td style="color:#111827;font-weight:700;border-bottom:1px solid #e5e7eb;">${safeRef}</td>
                </tr>
                <tr>
                  <td style="font-weight:700;color:#0A2463;border-bottom:1px solid #e5e7eb;">Enquiry Type</td>
                  <td style="color:#111827;border-bottom:1px solid #e5e7eb;">${safeType}</td>
                </tr>
                <tr style="background-color:#f8fafc;">
                  <td style="font-weight:700;color:#0A2463;border-bottom:1px solid #e5e7eb;">Full Name</td>
                  <td style="color:#111827;border-bottom:1px solid #e5e7eb;">${safeName}</td>
                </tr>
                <tr>
                  <td style="font-weight:700;color:#0A2463;border-bottom:1px solid #e5e7eb;">Email Address</td>
                  <td style="color:#111827;border-bottom:1px solid #e5e7eb;"><a href="mailto:${safeEmail}" style="color:#0A2463;">${safeEmail}</a></td>
                </tr>
                ${
                  safePhone
                    ? `<tr style="background-color:#f8fafc;"><td style="font-weight:700;color:#0A2463;border-bottom:1px solid #e5e7eb;">Phone Number</td><td style="color:#111827;border-bottom:1px solid #e5e7eb;">${safePhone}</td></tr>`
                    : ""
                }
                ${
                  safeOrg
                    ? `<tr><td style="font-weight:700;color:#0A2463;border-bottom:1px solid #e5e7eb;">Organisation</td><td style="color:#111827;border-bottom:1px solid #e5e7eb;">${safeOrg}</td></tr>`
                    : ""
                }
                <tr style="background-color:#f8fafc;">
                  <td style="font-weight:700;color:#0A2463;border-bottom:1px solid #e5e7eb;">Subject</td>
                  <td style="color:#111827;font-weight:600;border-bottom:1px solid #e5e7eb;">${safeSubject}</td>
                </tr>
                <tr>
                  <td style="font-weight:700;color:#0A2463;">Submitted</td>
                  <td style="color:#4b5563;">${escapeHtml(submittedIst)} IST (${escapeHtml(submittedUtc)})</td>
                </tr>
              </table>

              <div style="margin-top:20px;padding:16px;background-color:#f9fafb;border:1px solid #e5e7eb;border-left:3px solid #0A2463;">
                <p style="margin:0 0 8px 0;font-size:12px;font-weight:700;text-transform:uppercase;color:#0A2463;">Message</p>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#1f2937;">${safeMessageHtml}</p>
              </div>

              <div style="margin-top:24px;">
                <a href="${safeAdminUrl}" style="display:inline-block;padding:11px 20px;background-color:#0A2463;color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;border-radius:3px;">View Enquiry in Admin Dashboard</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    "NEW CONTACT ENQUIRY | GOVCORP NEWS",
    "========================================",
    `Reference ID: ${enquiry.referenceId}`,
    `Enquiry Type: ${typeLabel}`,
    `Full Name: ${enquiry.fullName}`,
    `Email: ${enquiry.email}`,
    ...(enquiry.phone ? [`Phone: ${enquiry.phone}`] : []),
    ...(enquiry.organisation ? [`Organisation: ${enquiry.organisation}`] : []),
    `Subject: ${enquiry.subject}`,
    `Submitted: ${submittedIst} IST (${submittedUtc})`,
    "",
    "Message:",
    enquiry.message,
    "",
    `Admin Dashboard: ${adminDashboardUrl}`,
  ];

  return { subject, html, text: textLines.join("\n") };
}

function buildVisitorAcknowledgementEmail(enquiry: EnquiryEmailPayload, replyToAddress: string) {
  const typeLabel = ENQUIRY_TYPE_LABELS[enquiry.enquiryType] || enquiry.enquiryType;
  const subject = `Enquiry Received [${enquiry.referenceId}] | GovCorp News`;
  const safeName = escapeHtml(enquiry.fullName);
  const safeRef = escapeHtml(enquiry.referenceId);
  const safeType = escapeHtml(typeLabel);
  const safeSubject = escapeHtml(enquiry.subject);
  const safeReplyEmail = escapeHtml(replyToAddress || OFFICIAL_EMAIL);

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:Arial,Helvetica,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f6f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:4px;overflow:hidden;">
          <tr>
            <td style="background-color:#0A2463;padding:20px 24px;border-bottom:3px solid #FF6B00;">
              <p style="margin:0;font-size:18px;font-weight:700;color:#ffffff;">GovCorp News</p>
              <p style="margin:4px 0 0 0;font-size:12px;color:#cbd5e1;">India's PSU &amp; Corporate News Network</p>
            </td>
          </tr>
          <tr>
            <td style="padding:26px 24px;font-size:14px;line-height:1.65;color:#1f2937;">
              <p style="margin:0 0 14px 0;">Dear ${safeName},</p>
              <p style="margin:0 0 14px 0;">Thank you for contacting GovCorp News.</p>
              <p style="margin:0 0 18px 0;">We have received your enquiry and recorded it for review by our editorial team. Our team will respond where appropriate.</p>

              <table role="presentation" width="100%" cellpadding="10" cellspacing="0" style="background-color:#f8fafc;border:1px solid #e5e7eb;border-left:3px solid #FF6B00;margin-bottom:18px;font-size:13px;">
                <tr>
                  <td>
                    <p style="margin:0 0 6px 0;"><strong>Reference ID:</strong> ${safeRef}</p>
                    <p style="margin:0 0 6px 0;"><strong>Category:</strong> ${safeType}</p>
                    <p style="margin:0;"><strong>Subject:</strong> ${safeSubject}</p>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 20px 0;">For any follow-up correspondence, please reply to this email or quote your reference number (${safeRef}).</p>

              <p style="margin:0;">Regards,<br />
              <strong>GovCorp News Team</strong><br />
              <a href="mailto:${safeReplyEmail}" style="color:#0A2463;">${safeReplyEmail}</a><br />
              <a href="${CANONICAL_PRODUCTION_URL}/" style="color:#0A2463;">${CANONICAL_PRODUCTION_URL}/</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `Dear ${enquiry.fullName},`,
    "",
    "Thank you for contacting GovCorp News.",
    "",
    "We have received your enquiry and recorded it for review by our editorial team. Our team will respond where appropriate.",
    "",
    `Reference ID: ${enquiry.referenceId}`,
    `Category: ${typeLabel}`,
    `Subject: ${enquiry.subject}`,
    "",
    `For any follow-up correspondence, please reply to ${replyToAddress || OFFICIAL_EMAIL} and quote your reference number.`,
    "",
    "Regards,",
    "GovCorp News Team",
    replyToAddress || OFFICIAL_EMAIL,
    `${CANONICAL_PRODUCTION_URL}/`,
  ].join("\n");

  return { subject, html, text };
}

async function claimEnquiryEmailLock(
  enquiryId: string,
  recipient: "admin" | "visitor"
): Promise<boolean> {
  const now = new Date();
  const lockExpiresAt = new Date(now.getTime() + ENQUIRY_SEND_LOCK_MS);

  if (recipient === "admin") {
    const res = await prisma.contactEnquiry.updateMany({
      where: {
        id: enquiryId,
        adminEmailStatus: { not: "ACCEPTED_BY_PROVIDER" },
        OR: [
          { adminEmailLockUntil: { isSet: false } },
          { adminEmailLockUntil: null },
          { adminEmailLockUntil: { lt: now } },
        ],
      },
      data: { adminEmailLockUntil: lockExpiresAt },
    });
    return res.count === 1;
  }

  const res = await prisma.contactEnquiry.updateMany({
    where: {
      id: enquiryId,
      visitorEmailStatus: { not: "ACCEPTED_BY_PROVIDER" },
      OR: [
        { visitorEmailLockUntil: { isSet: false } },
        { visitorEmailLockUntil: null },
        { visitorEmailLockUntil: { lt: now } },
      ],
    },
    data: { visitorEmailLockUntil: lockExpiresAt },
  });
  return res.count === 1;
}

async function sendSingleEnquiryRecipient(params: {
  enquiry: EnquiryEmailPayload;
  recipient: "admin" | "visitor";
  config: EmailConfigStatus;
  to: string;
  replyTo: string;
  template: { subject: string; html: string; text: string };
  previousAttemptCount: number;
}): Promise<boolean> {
  const { enquiry, recipient, config, to, replyTo, template, previousAttemptCount } = params;

  const lockAcquired = await claimEnquiryEmailLock(enquiry.id, recipient);
  if (!lockAcquired) {
    return false;
  }

  let quotaReservationId: string | null = null;
  let result: EmailSendResult;
  let attemptedSmtpSend = false;

  try {
    if (!config.configured || config.provider === "none") {
      result = {
        status: "NOT_CONFIGURED",
        error: config.reason || "Email provider not configured.",
      };
    } else {
      const reservation = await reserveRollingEmailQuotaSlot({
        enquiryId: enquiry.id,
        recipient,
        provider: config.provider,
      });

      if (!reservation.reserved) {
        result = {
          status: "QUEUED",
          error: `Queued: Rolling 24-hour automated limit (${DAILY_AUTOMATED_EMAIL_LIMIT}/${DAILY_AUTOMATED_EMAIL_LIMIT}) reached. Enquiry preserved for later dispatch.`,
        };
      } else {
        quotaReservationId = reservation.reservationId;
        attemptedSmtpSend = true;
        result = await sendWithTransientRetry({
          to,
          replyTo,
          subject: template.subject,
          html: template.html,
          text: template.text,
        });
        await finalizeQuotaReservation(
          quotaReservationId,
          result.status === "ACCEPTED_BY_PROVIDER"
        );
      }
    }

    const now = new Date();
    if (recipient === "admin") {
      await prisma.contactEnquiry.update({
        where: { id: enquiry.id },
        data: {
          adminEmailStatus: result.status,
          adminEmailError: result.error || null,
          adminEmailProviderId: result.providerId || null,
          adminEmailLockUntil: null,
          ...(attemptedSmtpSend
            ? {
                adminEmailLastAttemptAt: now,
                adminEmailAttemptCount: previousAttemptCount + 1,
              }
            : {}),
          ...(result.status === "ACCEPTED_BY_PROVIDER" ? { adminEmailSentAt: now } : {}),
        },
      });
    } else {
      await prisma.contactEnquiry.update({
        where: { id: enquiry.id },
        data: {
          visitorEmailStatus: result.status,
          visitorEmailError: result.error || null,
          visitorEmailProviderId: result.providerId || null,
          visitorEmailLockUntil: null,
          ...(attemptedSmtpSend
            ? {
                visitorEmailLastAttemptAt: now,
                visitorEmailAttemptCount: previousAttemptCount + 1,
              }
            : {}),
          ...(result.status === "ACCEPTED_BY_PROVIDER" ? { visitorEmailSentAt: now } : {}),
        },
      });
    }

    return true;
  } catch (err) {
    if (quotaReservationId) {
      await finalizeQuotaReservation(quotaReservationId, false);
    }
    const clearLockData =
      recipient === "admin" ? { adminEmailLockUntil: null } : { visitorEmailLockUntil: null };
    await prisma.contactEnquiry
      .update({ where: { id: enquiry.id }, data: clearLockData })
      .catch(() => null);
    throw err;
  }
}

/**
 * Dispatches admin notification and/or visitor acknowledgement emails for a persisted
 * ContactEnquiry record, enforcing per-recipient concurrency locks and the persistent
 * 80-email rolling 24-hour sending limit.
 */
export async function dispatchEnquiryEmails(
  enquiryId: string,
  target: "both" | "admin" | "visitor" = "both"
) {
  const enquiry = await prisma.contactEnquiry.findUnique({
    where: { id: enquiryId },
  });

  if (!enquiry) {
    throw new Error("Contact enquiry not found.");
  }

  const config = getEmailConfigStatus();
  const payload: EnquiryEmailPayload = {
    id: enquiry.id,
    referenceId: enquiry.referenceId,
    fullName: enquiry.fullName,
    email: enquiry.email,
    phone: enquiry.phone,
    organisation: enquiry.organisation,
    enquiryType: enquiry.enquiryType as ContactEnquiryTypeValue,
    subject: enquiry.subject,
    message: enquiry.message,
    createdAt: enquiry.createdAt,
  };

  let adminAttempted = false;
  let visitorAttempted = false;

  if (
    (target === "both" || target === "admin") &&
    enquiry.adminEmailStatus !== "ACCEPTED_BY_PROVIDER"
  ) {
    const adminTemplate = buildAdminNotificationEmail(payload);
    adminAttempted = await sendSingleEnquiryRecipient({
      enquiry: payload,
      recipient: "admin",
      config,
      to: config.adminRecipient,
      replyTo: enquiry.email,
      template: adminTemplate,
      previousAttemptCount: enquiry.adminEmailAttemptCount,
    });
  }

  if (
    (target === "both" || target === "visitor") &&
    enquiry.visitorEmailStatus !== "ACCEPTED_BY_PROVIDER"
  ) {
    const visitorTemplate = buildVisitorAcknowledgementEmail(payload, config.adminRecipient);
    visitorAttempted = await sendSingleEnquiryRecipient({
      enquiry: payload,
      recipient: "visitor",
      config,
      to: enquiry.email,
      replyTo: config.adminRecipient,
      template: visitorTemplate,
      previousAttemptCount: enquiry.visitorEmailAttemptCount,
    });
  }

  const refreshed = await prisma.contactEnquiry.findUnique({
    where: { id: enquiry.id },
  });

  return {
    enquiry: refreshed || enquiry,
    adminAttempted,
    visitorAttempted,
  };
}

/**
 * Processes queued non-spam enquiries in FIFO order up to available rolling 24-hour quota.
 */
export async function processQueuedEnquiryEmails(maxEnquiries = 10) {
  const config = getEmailConfigStatus();
  if (!config.configured) {
    return { processed: 0, sentCount: 0, reason: config.reason || "Email not configured." };
  }

  const quota = await getRollingEmailQuotaStatus();
  if (quota.remaining <= 0) {
    return {
      processed: 0,
      sentCount: 0,
      reason: "Rolling 24-hour automated email limit reached.",
    };
  }

  const queuedEnquiries = await prisma.contactEnquiry.findMany({
    where: {
      status: { not: "SPAM" },
      OR: [{ adminEmailStatus: "QUEUED" }, { visitorEmailStatus: "QUEUED" }],
    },
    orderBy: { createdAt: "asc" },
    take: maxEnquiries,
    select: {
      id: true,
      adminEmailStatus: true,
      visitorEmailStatus: true,
    },
  });

  let processed = 0;
  let sentCount = 0;

  for (const item of queuedEnquiries) {
    const currentQuota = await getRollingEmailQuotaStatus();
    if (currentQuota.remaining <= 0) break;

    const needsAdmin = item.adminEmailStatus === "QUEUED";
    const needsVisitor = item.visitorEmailStatus === "QUEUED";
    const target: "both" | "admin" | "visitor" =
      needsAdmin && needsVisitor ? "both" : needsAdmin ? "admin" : "visitor";

    const res = await dispatchEnquiryEmails(item.id, target);
    processed += 1;
    if (needsAdmin && res.enquiry.adminEmailStatus === "ACCEPTED_BY_PROVIDER") sentCount += 1;
    if (needsVisitor && res.enquiry.visitorEmailStatus === "ACCEPTED_BY_PROVIDER") sentCount += 1;
  }

  return { processed, sentCount };
}
