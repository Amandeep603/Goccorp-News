import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import prisma from "@/lib/prisma";
import { isArticlePubliclyVisible } from "@/lib/visibility";
import {
  clearInvalidAuthCookies,
  getRequiredAuthSecret,
  hasAnyNextAuthSessionCookie,
  isAllowedAdminRole,
  isSecureSessionCookie,
} from "@/lib/authConfig";

const KNOWN_STATIC_ROOTS = new Set([
  "",
  "about-us",
  "contact-us",
  "privacy-policy",
  "terms-of-use",
  "editorial-policy",
  "corrections-policy",
  "disclaimer",
  "advertising-disclosure",
  "authors",
  "top-stories",
  "hindi-news",
  "search",
  "ads.txt",
  "rss.xml",
  "feed.xml",
  "feed",
  "sitemap.xml",
  "news-sitemap.xml",
  "robots.txt",
  "about",
  "contact",
  "privacy",
  "terms",
  "terms-and-conditions",
  "home",
]);

function rewriteNotFound(req: NextRequest): NextResponse {
  // Rewriting to an unmatched 3-segment path routes Next.js directly to `/_not-found`
  // (`app/not-found.tsx`), guaranteeing a true HTTP 404 status before SSR streaming starts.
  const url = new URL("/__not-found/404/page", req.url);
  const internalBindHost = process.env.NEXT_INTERNAL_HOST?.trim();
  if (internalBindHost && url.hostname === "localhost") {
    url.hostname = internalBindHost;
  }
  const res = NextResponse.rewrite(url);
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}

function hasValidTokenIdentity(
  token: Record<string, unknown> | null
): token is Record<string, unknown> {
  return Boolean(
    token &&
      (typeof token.email === "string" ||
        typeof token.id === "string" ||
        typeof token.sub === "string")
  );
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 1. Admin & preview authentication guard
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    const isTokenPreview =
      pathname.startsWith("/admin/preview/") &&
      Boolean(req.nextUrl.searchParams.get("token")?.trim());

    const requestHeaders = new Headers(req.headers);
    requestHeaders.set(
      "x-govcorp-admin-route",
      isTokenPreview ? "preview" : "protected"
    );

    if (!isTokenPreview) {
      const token = await getToken({
        req,
        secret: getRequiredAuthSecret(),
        secureCookie: isSecureSessionCookie(),
      });
      const allowedRole = isAllowedAdminRole(token?.role);

      if (!hasValidTokenIdentity(token) || !allowedRole) {
        const loginUrl = req.nextUrl.clone();
        loginUrl.pathname = "/admin/login";
        loginUrl.search = "";
        loginUrl.searchParams.set("callbackUrl", req.nextUrl.pathname);
        const loginRedirect = NextResponse.redirect(loginUrl);
        if (hasAnyNextAuthSessionCookie(req)) {
          clearInvalidAuthCookies(req, loginRedirect);
        }
        return loginRedirect;
      }
    }

    const adminRes = NextResponse.next({
      request: { headers: requestHeaders },
    });
    adminRes.headers.set("X-Robots-Tag", "noindex, nofollow");
    return adminRes;
  }

  if (pathname === "/admin/login") {
    const token = await getToken({
      req,
      secret: getRequiredAuthSecret(),
      secureCookie: isSecureSessionCookie(),
    });
    if (hasValidTokenIdentity(token) && isAllowedAdminRole(token.role)) {
      const adminUrl = req.nextUrl.clone();
      adminUrl.pathname = "/admin";
      adminUrl.search = "";
      return NextResponse.redirect(adminUrl);
    }

    const requestHeaders = new Headers(req.headers);
    requestHeaders.set("x-govcorp-admin-route", "login");
    const loginRes = NextResponse.next({
      request: { headers: requestHeaders },
    });
    if (hasAnyNextAuthSessionCookie(req)) {
      clearInvalidAuthCookies(req, loginRes);
    }
    loginRes.headers.set("X-Robots-Tag", "noindex, nofollow");
    return loginRes;
  }

  // 2. Admin API guard: fail fast on missing/undecryptable/unauthorized cookies and clean stale tokens
  if (pathname.startsWith("/api/admin")) {
    const token = await getToken({
      req,
      secret: getRequiredAuthSecret(),
      secureCookie: isSecureSessionCookie(),
    });

    if (!hasValidTokenIdentity(token)) {
      const unauthRes = NextResponse.json(
        { error: "Unauthorized. Please sign in to access this resource." },
        { status: 401 }
      );
      if (hasAnyNextAuthSessionCookie(req)) {
        clearInvalidAuthCookies(req, unauthRes);
      }
      return unauthRes;
    }

    if (!isAllowedAdminRole(token.role)) {
      return NextResponse.json(
        { error: "Forbidden. Your role does not have permission for this operation." },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  // Skip internal assets & APIs
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    /\.(?:png|jpe?g|webp|gif|svg|ico|css|js|map|woff2?|ttf|txt|xml)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return NextResponse.next();
  }

  // 2. Article routes: handle genuine 404s (missing/draft/scheduled) & 308 slug redirects at HTTP layer
  if (segments[0] === "article" && segments.length === 2) {
    const slug = decodeURIComponent(segments[1]);
    try {
      const article = await prisma.article.findUnique({
        where: { slug },
        select: { slug: true, status: true, publishedAt: true },
      });

      if (article) {
        if (isArticlePubliclyVisible(article)) {
          return NextResponse.next();
        }
        return rewriteNotFound(req);
      }

      const slugRedirect = await prisma.articleSlugRedirect.findUnique({
        where: { oldSlug: slug },
        select: { articleId: true },
      });

      if (slugRedirect) {
        const target = await prisma.article.findUnique({
          where: { id: slugRedirect.articleId },
          select: { slug: true, status: true, publishedAt: true },
        });
        if (target && isArticlePubliclyVisible(target)) {
          const targetUrl = req.nextUrl.clone();
          targetUrl.pathname = `/article/${target.slug}`;
          targetUrl.search = "";
          return NextResponse.redirect(targetUrl, 308);
        }
      }

      return rewriteNotFound(req);
    } catch {
      return NextResponse.next();
    }
  }

  // 3. Author & Company 404 enforcement
  if (segments[0] === "author" && segments.length === 2) {
    const slug = decodeURIComponent(segments[1]).toLowerCase().trim();
    const exists = await prisma.author.findUnique({
      where: { slug },
      select: { id: true },
    }).catch(() => ({ id: "fallback" }));
    return exists ? NextResponse.next() : rewriteNotFound(req);
  }

  if (segments[0] === "company" && segments.length === 2) {
    const slug = decodeURIComponent(segments[1]).toLowerCase().trim();
    const exists = await prisma.company.findUnique({
      where: { slug },
      select: { id: true },
    }).catch(() => ({ id: "fallback" }));
    return exists ? NextResponse.next() : rewriteNotFound(req);
  }

  // 4. Category / Subcategory 404 enforcement for non-static routes
  if (
    !KNOWN_STATIC_ROOTS.has(segments[0].toLowerCase()) &&
    (segments.length === 1 || segments.length === 2)
  ) {
    const checkSlug = decodeURIComponent(segments[segments.length - 1])
      .toLowerCase()
      .trim();
    const exists = await prisma.category.findFirst({
      where: { slug: checkSlug },
      select: { id: true },
    }).catch(() => ({ id: "fallback" }));
    return exists ? NextResponse.next() : rewriteNotFound(req);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
