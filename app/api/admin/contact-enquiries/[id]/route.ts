import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { validateAdminSession } from "@/lib/auth";
import { adminEnquiryUpdateSchema } from "@/lib/validations/contact";

interface RouteParams {
  params: Promise<{ id: string }>;
}

const OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export async function GET(_req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    if (!OBJECT_ID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid enquiry ID." }, { status: 400 });
    }

    const enquiry = await prisma.contactEnquiry.findUnique({
      where: { id },
    });

    if (!enquiry) {
      return NextResponse.json({ error: "Contact enquiry not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, enquiry });
  } catch (error) {
    console.error(
      "[API_ADMIN_CONTACT_ENQUIRY_GET_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to load contact enquiry." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    if (!OBJECT_ID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid enquiry ID." }, { status: 400 });
    }

    const existing = await prisma.contactEnquiry.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Contact enquiry not found." }, { status: 404 });
    }

    const body = await req.json().catch(() => null);
    const parsed = adminEnquiryUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Validation failed.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const updateData: {
      status?: "NEW" | "IN_PROGRESS" | "RESOLVED" | "SPAM";
      adminNotes?: string | null;
      resolvedAt?: Date | null;
    } = {};

    if (parsed.data.status !== undefined) {
      updateData.status = parsed.data.status;
      if (parsed.data.status === "RESOLVED") {
        updateData.resolvedAt = existing.resolvedAt || new Date();
      } else if (existing.resolvedAt) {
        updateData.resolvedAt = null;
      }
    }

    if (parsed.data.adminNotes !== undefined) {
      updateData.adminNotes = parsed.data.adminNotes?.trim() || null;
    }

    const updated = await prisma.contactEnquiry.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      enquiry: updated,
      message: "Enquiry updated successfully.",
    });
  } catch (error) {
    console.error(
      "[API_ADMIN_CONTACT_ENQUIRY_PATCH_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to update contact enquiry." },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: Request, { params }: RouteParams) {
  try {
    const { authorized, errorResponse } = await validateAdminSession();
    if (!authorized) return errorResponse!;

    const { id } = await params;
    if (!OBJECT_ID_REGEX.test(id)) {
      return NextResponse.json({ error: "Invalid enquiry ID." }, { status: 400 });
    }

    const existing = await prisma.contactEnquiry.findUnique({
      where: { id },
      select: { id: true, referenceId: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Contact enquiry not found." }, { status: 404 });
    }

    await prisma.contactEnquiry.delete({ where: { id } });

    return NextResponse.json({
      success: true,
      message: `Enquiry ${existing.referenceId} deleted.`,
    });
  } catch (error) {
    console.error(
      "[API_ADMIN_CONTACT_ENQUIRY_DELETE_ERROR]",
      error instanceof Error ? error.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to delete contact enquiry." },
      { status: 500 }
    );
  }
}
