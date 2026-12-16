import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import AdminProviders from "@/components/admin/AdminProviders";
import AdminShell from "@/components/admin/AdminShell";
import { authOptions, ALLOWED_ADMIN_ROLES } from "@/lib/auth";
import { getRequiredAuthSecret } from "@/lib/authConfig";
import prisma from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  description: "GovCorp News Content Management & Administration System",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headerList = await headers();
  const adminRouteType = headerList.get("x-govcorp-admin-route");

  let newEnquiryCount = 0;

  // Public admin login and token-based article previews do not require NextAuth session chrome
  if (adminRouteType !== "login" && adminRouteType !== "preview") {
    getRequiredAuthSecret();
    const session = await getServerSession(authOptions);
    const role = (session?.user as { role?: string } | undefined)?.role || "editor";

    if (!session?.user || !ALLOWED_ADMIN_ROLES.includes(role)) {
      redirect("/admin/login");
    }

    try {
      newEnquiryCount = await prisma.contactEnquiry.count({
        where: { status: "NEW" },
      });
    } catch {
      newEnquiryCount = 0;
    }
  }

  return (
    <div className="notranslate" translate="no">
      <AdminProviders>
        <AdminShell newEnquiryCount={newEnquiryCount}>{children}</AdminShell>
      </AdminProviders>
    </div>
  );
}
