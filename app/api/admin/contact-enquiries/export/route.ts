import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import { buildEnquiryWhereClause } from "@/lib/contactEnquiryQuery";
import {
  ENQUIRY_STATUS_LABELS,
  ENQUIRY_TYPE_LABELS,
  sanitizeCsvCell,
  type ContactEnquiryStatusValue,
  type ContactEnquiryTypeValue,
} from "@/lib/validations/contact";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { searchParams } = new URL(req.url);
    const where = buildEnquiryWhereClause(searchParams);

    const records = await prisma.contactEnquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 2000,
    });

    const headers = [
      "Reference ID",
      "Full Name",
      "Email",
      "Phone",
      "Organisation",
      "Enquiry Type",
      "Subject",
      "Message",
      "Status",
      "Admin Email Status",
      "Visitor Email Status",
      "Internal Admin Notes",
      "Privacy Accepted At",
      "Submitted At",
      "Resolved At",
    ];

    const rows = records.map((r) => [
      sanitizeCsvCell(r.referenceId),
      sanitizeCsvCell(r.fullName),
      sanitizeCsvCell(r.email),
      sanitizeCsvCell(r.phone),
      sanitizeCsvCell(r.organisation),
      sanitizeCsvCell(
        ENQUIRY_TYPE_LABELS[r.enquiryType as ContactEnquiryTypeValue] || r.enquiryType
      ),
      sanitizeCsvCell(r.subject),
      sanitizeCsvCell(r.message),
      sanitizeCsvCell(
        ENQUIRY_STATUS_LABELS[r.status as ContactEnquiryStatusValue] || r.status
      ),
      sanitizeCsvCell(r.adminEmailStatus),
      sanitizeCsvCell(r.visitorEmailStatus),
      sanitizeCsvCell(r.adminNotes),
      sanitizeCsvCell(r.privacyAcceptedAt.toISOString()),
      sanitizeCsvCell(r.createdAt.toISOString()),
      sanitizeCsvCell(r.resolvedAt ? r.resolvedAt.toISOString() : ""),
    ]);

    const csvContent =
      [headers.map((h) => sanitizeCsvCell(h)).join(","), ...rows.map((row) => row.join(","))].join(
        "\r\n"
      );

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new Response(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="govcorp-contact-enquiries-${dateStamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(
      "[API_ADMIN_CONTACT_EXPORT_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to export contact enquiries CSV." },
      { status: 500 }
    );
  }
}
