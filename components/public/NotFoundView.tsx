import Link from "next/link";

export default function NotFoundView() {
  return (
    <main className="w-full bg-background min-h-[70vh] flex items-center justify-center px-4 py-16 font-sans">
      <div className="max-w-lg w-full bg-white border border-gray-200 rounded-xl p-8 text-center shadow-2xs space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-saffron/10 text-saffron text-xs font-extrabold uppercase tracking-wider">
          Error 404
        </div>
        <h1 className="font-playfair text-3xl sm:text-4xl font-extrabold text-navy tracking-tight">
          Page Not Found
        </h1>
        <p className="text-sm text-gray-600 leading-relaxed">
          The article or page you are looking for does not exist, may have been moved, or is not publicly available.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="px-5 py-2.5 rounded-lg bg-navy hover:bg-navy/90 text-white text-xs font-bold transition-colors"
          >
            Go to Homepage
          </Link>
          <Link
            href="/top-stories"
            className="px-4 py-2.5 rounded-lg border border-gray-300 text-navy hover:bg-gray-50 text-xs font-semibold transition-colors"
          >
            Top Stories
          </Link>
          <Link
            href="/search"
            className="px-4 py-2.5 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 text-xs font-semibold transition-colors"
          >
            Search News
          </Link>
        </div>
      </div>
    </main>
  );
}
