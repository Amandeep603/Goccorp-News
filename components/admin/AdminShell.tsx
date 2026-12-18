"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import {
  LayoutDashboard,
  Newspaper,
  FolderTree,
  Building2,
  Users,
  Hash,
  Mail,
  ExternalLink,
  LogOut,
  Menu,
  X,
  KeyRound,
} from "lucide-react";

interface AdminShellProps {
  children: React.ReactNode;
  newEnquiryCount?: number;
}

interface NavItem {
  name: string;
  href: string;
  badgeKey?: "newEnquiries";
  icon: React.ReactNode;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      {
        name: "Dashboard",
        href: "/admin",
        icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
  {
    label: "Content Management",
    items: [
      {
        name: "Articles",
        href: "/admin/articles",
        icon: <Newspaper className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        name: "Categories",
        href: "/admin/categories",
        icon: <FolderTree className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        name: "Companies",
        href: "/admin/companies",
        icon: <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        name: "Authors",
        href: "/admin/authors",
        icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
      {
        name: "Tags",
        href: "/admin/tags",
        icon: <Hash className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
  {
    label: "Communication",
    items: [
      {
        name: "Contact Enquiries",
        href: "/admin/contact-enquiries",
        badgeKey: "newEnquiries",
        icon: <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />,
      },
    ],
  },
];

function getBreadcrumbParts(pathname: string): { parent?: string; current: string } {
  if (pathname === "/admin") return { current: "Dashboard Overview" };
  if (pathname === "/admin/articles") return { current: "Articles" };
  if (pathname === "/admin/articles/new") return { parent: "Articles", current: "New Article" };
  if (/^\/admin\/articles\/[^/]+\/edit/.test(pathname)) {
    return { parent: "Articles", current: "Edit Article" };
  }
  if (pathname.startsWith("/admin/categories")) return { current: "Categories" };
  if (pathname.startsWith("/admin/companies")) return { current: "Companies" };
  if (pathname.startsWith("/admin/authors")) return { current: "Authors" };
  if (pathname.startsWith("/admin/tags")) return { current: "Tags" };
  if (pathname.startsWith("/admin/contact-enquiries")) return { current: "Contact Enquiries" };
  return { current: "Admin Workspace" };
}

function formatRoleLabel(role: string): string {
  switch (role) {
    case "super_admin":
      return "Super Admin";
    case "admin":
      return "Administrator";
    case "editor":
      return "Editor";
    default:
      return role.replace(/_/g, " ");
  }
}

export default function AdminShell({ children, newEnquiryCount = 0 }: AdminShellProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);

  const mainScrollRef = useRef<HTMLDivElement>(null);

  const isStandaloneAuthRoute =
    pathname === "/admin/login" || pathname.startsWith("/admin/preview");

  // Reset main scroll position cleanly when switching admin pages
  useEffect(() => {
    if (!isStandaloneAuthRoute) {
      mainScrollRef.current?.scrollTo({ top: 0 });
    }
  }, [pathname, isStandaloneAuthRoute]);

  // Escape & body scroll lock when mobile navigation drawer is open
  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileSidebarOpen]);

  // If on login or standalone preview page, render children without admin chrome
  if (isStandaloneAuthRoute) {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    await signOut({ callbackUrl: "/admin/login" });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (newPassword.length < 8) {
      setPwError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("Passwords do not match.");
      return;
    }
    setPwLoading(true);
    try {
      const res = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setPwError(data.error || "Failed to update password.");
      } else {
        setPwSuccess(true);
        setNewPassword("");
        setConfirmPassword("");
        window.setTimeout(() => {
          setPasswordModalOpen(false);
          setPwSuccess(false);
        }, 1200);
      }
    } catch {
      setPwError("Network error. Please try again.");
    } finally {
      setPwLoading(false);
    }
  };

  const adminName = session?.user?.name || "Admin";
  const adminEmail = session?.user?.email || "";
  const adminRole = (session?.user as { role?: string })?.role || "editor";
  const breadcrumb = getBreadcrumbParts(pathname);

  return (
    <div className="h-dvh w-full overflow-hidden bg-[#F4F6F9] flex font-sans text-gray-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-navy/60 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Fixed Viewport Sidebar (Desktop) & Slide-Over Drawer (Mobile/Tablet) */}
      <aside
        data-admin-sidebar="true"
        aria-label="Admin Navigation"
        className={`fixed inset-y-0 left-0 z-50 w-64 lg:w-60 lg:static lg:z-10 h-full shrink-0 bg-navy text-white flex flex-col border-r border-navy/20 transform transition-transform duration-200 ease-in-out lg:translate-x-0 ${
          mobileSidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        }`}
      >
        {/* A. Fixed Top Brand Section */}
        <div className="h-14 shrink-0 px-4 border-b border-white/10 flex items-center justify-between gap-2">
          <Link
            href="/admin"
            onClick={() => setMobileSidebarOpen(false)}
            className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron rounded-xs"
          >
            <span className="bg-white px-2 py-1 rounded-xs shrink-0 inline-flex items-center">
              <Image
                src="/logo.png"
                alt="GovCorp News"
                width={108}
                height={36}
                className="h-5 w-auto object-contain"
                priority
                unoptimized
              />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-200 truncate">
              CMS
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-md hover:bg-white/10 cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* B. Independently Scrollable Middle Navigation */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-3.5 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.label}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname.startsWith(item.href);

                  return (
                    <li key={item.name}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileSidebarOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron ${
                          isActive
                            ? "bg-white/15 text-white font-semibold border-l-3 border-saffron pl-2.5"
                            : "text-slate-200/90 hover:text-white hover:bg-white/10"
                        }`}
                      >
                        <span className={isActive ? "text-saffron" : "text-slate-300"}>
                          {item.icon}
                        </span>
                        <span className="flex-1 truncate">{item.name}</span>
                        {item.badgeKey === "newEnquiries" && newEnquiryCount > 0 && (
                          <span
                            className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-saffron text-white shrink-0"
                            aria-label={`${newEnquiryCount} new enquiries`}
                          >
                            {newEnquiryCount > 99 ? "99+" : newEnquiryCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* C. Fixed Bottom Account & Sign Out Section */}
        <div
          data-admin-sidebar-footer="true"
          className="shrink-0 border-t border-white/10 bg-[#071B4B] p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-white/15 border border-white/20 text-white text-xs font-bold flex items-center justify-center shrink-0"
              >
                {adminName[0]?.toUpperCase() || "A"}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {adminName}
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  {formatRoleLabel(adminRole)}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setPwError(null);
                setPwSuccess(false);
                setPasswordModalOpen(true);
              }}
              title="Change password"
              aria-label="Account password settings"
              className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 h-8 px-3 rounded-lg bg-white/10 hover:bg-red-600/90 text-slate-100 hover:text-white transition-colors text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Right Workspace Column: Persistent Header + Independently Scrollable Content */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        <header
          data-admin-header="true"
          className="h-14 shrink-0 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-3 z-20"
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="p-1.5 -ml-1.5 text-gray-600 hover:text-navy hover:bg-gray-100 lg:hidden rounded-md cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              {breadcrumb.parent && (
                <>
                  <Link
                    href="/admin/articles"
                    className="text-gray-500 hover:text-navy font-medium truncate hidden sm:inline"
                  >
                    {breadcrumb.parent}
                  </Link>
                  <span className="text-gray-300 hidden sm:inline">/</span>
                </>
              )}
              <span className="font-semibold text-navy truncate">
                {breadcrumb.current}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 hover:border-gray-300 text-xs font-semibold text-gray-700 hover:text-navy transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy"
            >
              <span>View Website</span>
              <ExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <main
          id="admin-main-scroll"
          ref={mainScrollRef}
          className="flex-1 min-w-0 min-h-0 overflow-y-auto p-4 sm:p-6"
        >
          {children}
        </main>
      </div>

      {/* Voluntary Password Update Modal */}
      {passwordModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="shell-password-modal-title"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-navy/60 backdrop-blur-xs"
        >
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-gray-100">
              <div>
                <h2
                  id="shell-password-modal-title"
                  className="text-base font-bold text-navy"
                >
                  Update Password
                </h2>
                {adminEmail && (
                  <p className="text-xs text-gray-500 mt-0.5">{adminEmail}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                aria-label="Close password modal"
                className="p-1 text-gray-400 hover:text-gray-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {pwError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {pwError}
              </div>
            )}
            {pwSuccess && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-semibold">
                Password updated successfully.
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <label
                  htmlFor="shell-new-password"
                  className="block text-xs font-semibold text-gray-700 mb-1"
                >
                  New Password (min 8 characters)
                </label>
                <input
                  id="shell-new-password"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-9 px-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="shell-confirm-password"
                  className="block text-xs font-semibold text-gray-700 mb-1"
                >
                  Confirm New Password
                </label>
                <input
                  id="shell-confirm-password"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-9 px-3 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-navy/30 focus:border-navy outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPasswordModalOpen(false)}
                  className="h-9 px-4 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwLoading || pwSuccess}
                  className="h-9 px-4 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {pwLoading ? "Updating..." : "Save Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
