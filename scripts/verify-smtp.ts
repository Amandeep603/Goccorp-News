/**
 * Safe Hostinger SMTP connection, TLS, and authentication verification script.
 *
 * Usage:
 *   npx tsx scripts/verify-smtp.ts             (connection + TLS + auth check only; sends no email)
 *   npx tsx scripts/verify-smtp.ts --send-test (also sends a diagnostic test email to EMAIL_ADMIN_TO)
 *
 * Security: Never prints or logs SMTP_PASSWORD.
 */

try {
  process.loadEnvFile(".env");
} catch {
  // .env may already be injected via runtime environment
}

import {
  createSmtpTransporter,
  finalizeQuotaReservation,
  getEmailConfigStatus,
  getRollingEmailQuotaStatus,
  reserveRollingEmailQuotaSlot,
} from "../lib/email";
import prisma from "../lib/prisma";

async function main() {
  const sendTest = process.argv.includes("--send-test");

  console.log("=== GovCorp News — Hostinger SMTP Verification ===");
  const status = getEmailConfigStatus();

  const rawPass = process.env.SMTP_PASSWORD || "";
  console.log("Configuration check:");
  console.log(`  EMAIL_PROVIDER : ${process.env.EMAIL_PROVIDER || "(auto-detect)"}`);
  console.log(`  Resolved mode  : ${status.provider}`);
  console.log(`  SMTP_HOST      : ${status.smtpHost || process.env.SMTP_HOST || "(missing)"}`);
  console.log(`  SMTP_PORT      : ${status.smtpPort || process.env.SMTP_PORT || "(default 465)"}`);
  console.log(`  SMTP_SECURE    : ${String(status.smtpSecure ?? (process.env.SMTP_SECURE || "true"))}`);
  console.log(`  SMTP_USER      : ${status.smtpUser || process.env.SMTP_USER || "(missing)"}`);
  console.log(
    `  SMTP_PASSWORD  : ${rawPass.trim().length > 0 ? `[SET, length=${rawPass.length}]` : "[MISSING]"}`
  );
  console.log(`  EMAIL_FROM     : ${status.fromAddress || "(missing)"}`);
  console.log(`  EMAIL_ADMIN_TO : ${status.adminRecipient}`);

  if (!status.configured || status.provider !== "smtp") {
    console.error(
      `\nFAIL: Hostinger SMTP is not ready: ${status.reason || "Check required SMTP environment variables."}`
    );
    process.exit(1);
  }

  console.log("\nVerifying TLS connection and SMTP authentication...");
  const transporter = createSmtpTransporter();
  await transporter.verify();
  console.log("PASS: SMTP TLS handshake and authentication succeeded.");

  const quota = await getRollingEmailQuotaStatus();
  console.log(
    `\nRolling 24h automated email quota: ${quota.used}/${quota.limit} accepted, ${quota.activeReservations} in-flight, ${quota.remaining} remaining.`
  );

  if (!sendTest) {
    console.log(
      "\nConnection check complete (no email sent). Re-run with --send-test to verify mail server acceptance."
    );
    return;
  }

  console.log(`\nReserving quota slot and sending diagnostic message to ${status.adminRecipient}...`);
  const reservation = await reserveRollingEmailQuotaSlot({
    recipient: "test",
    provider: "smtp",
  });

  if (!reservation.reserved) {
    console.error(
      `BLOCKED: Rolling 24h limit (${quota.limit}/${quota.limit}) reached. Diagnostic email not sent.`
    );
    process.exit(1);
  }

  let accepted = false;
  try {
    const info = await transporter.sendMail({
      from: status.fromAddress,
      to: status.adminRecipient,
      replyTo: status.adminRecipient,
      subject: `GovCorp News SMTP Diagnostic Check (${new Date().toISOString()})`,
      text: [
        "GovCorp News Hostinger SMTP Diagnostic Check",
        "",
        "This automated message verifies that Node.js / Nodemailer connected to",
        `${status.smtpHost}:${status.smtpPort} (secure=${String(status.smtpSecure)}) and that Hostinger SMTP`,
        "accepted the message for delivery.",
        "",
        "Note: SMTP server acceptance confirms relay handoff; check your mailbox/spam folder for final inbox delivery.",
      ].join("\n"),
      html: `<p><strong>GovCorp News Hostinger SMTP Diagnostic Check</strong></p>
<p>Connected to <code>${status.smtpHost}:${status.smtpPort}</code> (secure=${String(
        status.smtpSecure
      )}) and Hostinger SMTP accepted this message for delivery.</p>
<p><em>Note: SMTP server acceptance confirms relay handoff; inspect the target mailbox for final inbox placement.</em></p>`,
    });

    const acceptedList = Array.isArray(info.accepted) ? info.accepted : [];
    const rejectedList = Array.isArray(info.rejected) ? info.rejected : [];
    accepted = acceptedList.length > 0 && rejectedList.length === 0;
    await finalizeQuotaReservation(reservation.reservationId, accepted);

    console.log("SMTP Send Result:");
    console.log(`  Status     : ${accepted ? "ACCEPTED_BY_PROVIDER" : "REJECTED"}`);
    console.log(`  Message ID : ${info.messageId || "(none)"}`);
    console.log(`  Accepted   : ${JSON.stringify(acceptedList)}`);
    console.log(`  Rejected   : ${JSON.stringify(rejectedList)}`);
    console.log(`  Response   : ${info.response || "(none)"}`);

    if (!accepted) {
      process.exit(1);
    }
  } catch (err) {
    await finalizeQuotaReservation(reservation.reservationId, false);
    const msg = err instanceof Error ? err.message : "SMTP send error";
    console.error(`FAIL: ${msg.replace(/(pass(word)?\s*[:=]\s*)\S+/gi, "$1[REDACTED]")}`);
    process.exit(1);
  }
}

main()
  .catch((err) => {
    const msg = err instanceof Error ? err.message : "Verification error";
    console.error(`SMTP VERIFY FAILED: ${msg.replace(/(pass(word)?\s*[:=]\s*)\S+/gi, "$1[REDACTED]")}`);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
