import { getServerSession } from "next-auth/next";
import Link from "next/link";
import {
  Newspaper,
  CheckCircle2,
  FileEdit,
  Clock,
  Plus,
  ArrowRight,
  Mail,
  CalendarClock,
} from "lucide-react";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { formatUtcToIstParts } from "@/lib/scheduling";
import PasswordChangePrompt from "@/components/admin/PasswordChangePrompt";

export const dynamic = "force-dynamic";

function renderStatusBadge(status: string) {
  if (status === "published") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
        Published
      </span>
    );
  }
  if (status === "scheduled") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
        Scheduled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
      <span className="w-1.5 h-1.5 rounded-full bg-saffron" />
      Draft
    </span>
  );
}

export default async function AdminDashboardPage() {
  const session = await getServerSession(authOptions);

  const adminUser = session?.user?.email
    ? await prisma.adminUser.findUnique({
        where: { email: session.user.email },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          mustChangePassword: true,
        },
      })
    : null;

  const [
    totalArticles,
    publishedArticles,
    draftArticles,
    scheduledArticles,
    recentArticles,
    upcomingPublications,
    unreadEnquiriesCount,
    totalEnquiriesCount,
    recentEnquiries,
  ] = await Promise.all([
    prisma.article.count().catch(() => 0),
    prisma.article.count({ where: { status: "published" } }).catch(() => 0),
    prisma.article.count({ where: { status: "draft" } }).catch(() => 0),
    prisma.article.count({ where: { status: "scheduled" } }).catch(() => 0),
    prisma.article
      .findMany({
        orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
        take: 6,
        select: {
          id: true,
          title: true,
          status: true,
          publishedAt: true,
          scheduledPublishAt: true,
          createdAt: true,
          category: { select: { name: true } },
        },
      })
      .catch(() => []),
    prisma.article
      .findMany({
        where: { status: "scheduled" },
        orderBy: [{ scheduledPublishAt: "asc" }, { createdAt: "asc" }],
        take: 5,
        select: {
          id: true,
          title: true,
          scheduledPublishAt: true,
        },
      })
      .catch(() => []),
    prisma.contactEnquiry.count({ where: { status: "NEW" } }).catch(() => 0),
    prisma.contactEnquiry.count().catch(() => 0),
    prisma.contactEnquiry
      .findMany({
        orderBy: { createdAt: "desc" },
        take: 3,
        select: {
          id: true,
          referenceId: true,
          fullName: true,
          subject: true,
          status: true,
          createdAt: true,
        },
      })
      .catch(() => []),
  ]);

  const adminEmail = adminUser?.email || session?.user?.email || "";
  const mustChangePassword = adminUser?.mustChangePassword ?? false;

  const statCards = [
    {
      title: "Total Articles",
      count: totalArticles,
      icon: <Newspaper className="w-5 h-5 text-navy" aria-hidden="true" />,
      accent: "bg-navy/5 border-navy/15",
    },
    {
      title: "Published",
      count: publishedArticles,
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />,
      accent: "bg-emerald-50 border-emerald-200",
    },
    {
      title: "Drafts",
      count: draftArticles,
      icon: <FileEdit className="w-5 h-5 text-saffron" aria-hidden="true" />,
      accent: "bg-amber-50 border-amber-200",
    },
    {
      title: "Scheduled",
      count: scheduledArticles,
      icon: <Clock className="w-5 h-5 text-indigo-700" aria-hidden="true" />,
      accent: "bg-indigo-50 border-indigo-200",
    },
  ];

  return (
    <div className="max-w-[1440px] mx-auto space-y-5 font-sans">
      <PasswordChangePrompt
        initialMustChangePassword={mustChangePassword}
        adminEmail={adminEmail}
      />

      {/* A. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-navy tracking-tight">
            Dashboard Overview
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
            Manage stories, upcoming publications, and reader enquiries.
          </p>
        </div>

        <Link
          href="/admin/articles/new"
          className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-semibold transition-colors shadow-2xs w-fit shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Article</span>
        </Link>
      </div>

      {/* B. Summary Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div
            key={card.title}
            className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs flex items-center justify-between gap-3"
          >
            <div>
              <p className="text-xs font-medium text-gray-500">{card.title}</p>
              <p className="text-2xl font-bold text-navy mt-1 tabular-nums">
                {card.count}
              </p>
            </div>
            <div
              className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${card.accent}`}
            >
              {card.icon}
            </div>
          </div>
        ))}
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* C. Recent Articles */}
        <section className="lg:col-span-8 bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-navy">Recent Articles</h2>
            <Link
              href="/admin/articles"
              className="inline-flex items-center gap-1 text-xs font-semibold text-navy hover:text-saffron transition-colors"
            >
              <span>View All Articles</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentArticles.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-500">
              No articles yet. Create your first story to get started.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-100 text-left text-xs">
                <thead className="bg-gray-50/80 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 sm:px-5 py-2.5">Headline</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Date (IST)</th>
                    <th className="px-4 sm:px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {recentArticles.map((article) => {
                    const displayDate =
                      article.status === "scheduled"
                        ? formatUtcToIstParts(article.scheduledPublishAt).display
                        : article.status === "published"
                          ? formatUtcToIstParts(article.publishedAt || article.createdAt).display
                          : formatUtcToIstParts(article.createdAt).display;

                    return (
                      <tr key={article.id} className="hover:bg-gray-50/60 transition-colors">
                        <td className="px-4 sm:px-5 py-3 max-w-sm">
                          <Link
                            href={`/admin/articles/${article.id}/edit`}
                            className="font-semibold text-gray-900 hover:text-navy hover:underline line-clamp-1"
                          >
                            {article.title}
                          </Link>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-gray-600">
                          {article.category?.name || "—"}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {renderStatusBadge(article.status)}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-gray-500">
                          {displayDate}
                        </td>
                        <td className="px-4 sm:px-5 py-3 whitespace-nowrap text-right">
                          <Link
                            href={`/admin/articles/${article.id}/edit`}
                            className="inline-flex items-center px-2.5 py-1 rounded-md border border-gray-200 bg-white hover:bg-gray-50 text-navy font-semibold transition-colors"
                          >
                            Edit
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right Stack: Upcoming Publications + Contact Enquiries */}
        <div className="lg:col-span-4 space-y-5">
          {/* D. Upcoming Publications */}
          <section className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-navy" aria-hidden="true" />
                <h2 className="text-sm font-bold text-navy">Upcoming Publications</h2>
              </div>
              <span className="text-[11px] font-semibold text-gray-400">IST</span>
            </div>

            {upcomingPublications.length === 0 ? (
              <div className="p-6 text-center space-y-1.5">
                <p className="text-xs font-medium text-gray-600">
                  No upcoming scheduled articles
                </p>
                <p className="text-[11px] text-gray-400">
                  Use &ldquo;Schedule for later&rdquo; in the editor to queue a release.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {upcomingPublications.map((item) => (
                  <li
                    key={item.id}
                    className="px-4 sm:px-5 py-3 flex items-start justify-between gap-3 hover:bg-gray-50/60 transition-colors"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/articles/${item.id}/edit`}
                        className="text-xs font-semibold text-gray-900 hover:text-navy hover:underline line-clamp-2"
                      >
                        {item.title}
                      </Link>
                      <p className="text-[11px] text-indigo-700 font-medium mt-0.5">
                        {formatUtcToIstParts(item.scheduledPublishAt).display}
                      </p>
                    </div>
                    <Link
                      href={`/admin/articles/${item.id}/edit`}
                      className="text-[11px] font-semibold text-navy hover:text-saffron shrink-0 pt-0.5"
                    >
                      Edit
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* E. Contact Enquiries */}
          <section className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-gray-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-navy" aria-hidden="true" />
                <h2 className="text-sm font-bold text-navy">Contact Enquiries</h2>
              </div>
              <Link
                href="/admin/contact-enquiries"
                className="text-xs font-semibold text-navy hover:text-saffron transition-colors"
              >
                Open Inbox
              </Link>
            </div>

            <div className="px-4 sm:px-5 py-3 bg-slate-50/60 border-b border-gray-100 flex items-center justify-between text-xs">
              <span className="text-gray-600">
                Unread enquiries:{" "}
                <strong className="text-navy">{unreadEnquiriesCount}</strong>
              </span>
              <span className="text-gray-500">Total: {totalEnquiriesCount}</span>
            </div>

            {recentEnquiries.length === 0 ? (
              <div className="p-5 text-center text-xs text-gray-500">
                No enquiries received yet.
              </div>
            ) : (
              <ul className="divide-y divide-gray-100">
                {recentEnquiries.map((enq) => (
                  <li key={enq.id}>
                    <Link
                      href={`/admin/contact-enquiries?ref=${encodeURIComponent(enq.referenceId)}`}
                      className="block px-4 sm:px-5 py-3 hover:bg-gray-50/70 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-gray-900 truncate">
                          {enq.fullName}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                            enq.status === "NEW"
                              ? "bg-saffron/15 text-saffron"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {enq.status === "NEW" ? "Unread" : enq.status.replace("_", " ")}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-600 truncate mt-0.5">
                        {enq.subject}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
