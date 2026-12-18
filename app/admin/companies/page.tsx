import prisma from "@/lib/prisma";
import CompaniesManager from "@/components/admin/CompaniesManager";

export const metadata = {
  title: "Companies Management | GovCorp News Admin",
  description: "View, create, edit, and manage public sector enterprises and companies",
};

export const dynamic = "force-dynamic";

export default async function AdminCompaniesPage() {
  const companies = await prisma.company.findMany({
    include: {
      _count: {
        select: { articles: true },
      },
    },
    orderBy: { name: "asc" },
  });

  return (
    <div className="max-w-[1440px] mx-auto space-y-5 font-sans">
      {/* Header Bar */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-navy tracking-tight">
          Companies
        </h1>
        <p className="mt-0.5 text-xs sm:text-sm text-gray-500">
          Manage PSUs, enterprises, Maharatnas, Navratnas, and corporate organizations.
        </p>
      </div>

      {/* Companies Manager Component */}
      <CompaniesManager initialCompanies={companies} />
    </div>
  );
}
