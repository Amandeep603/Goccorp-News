import {
  CONTACT_ENQUIRY_STATUSES,
  CONTACT_ENQUIRY_TYPES,
  type ContactEnquiryStatusValue,
  type ContactEnquiryTypeValue,
} from "@/lib/validations/contact";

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
