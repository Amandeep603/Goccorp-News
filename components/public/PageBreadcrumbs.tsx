import Link from "next/link";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageBreadcrumbsProps {
  items: BreadcrumbItem[];
}

export default function PageBreadcrumbs({ items }: PageBreadcrumbsProps) {
  return (
    <div className="bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <nav aria-label="Breadcrumb">
          <ol className="flex items-center flex-wrap gap-2 text-xs sm:text-sm text-gray-500 font-sans">
            {items.map((item, idx) => {
              const isLast = idx === items.length - 1;
              return (
                <li key={`${item.label}-${idx}`} className="inline-flex items-center gap-2">
                  {idx > 0 && (
                    <span className="text-gray-300 select-none" aria-hidden="true">
                      /
                    </span>
                  )}
                  {item.href && !isLast ? (
                    <Link
                      href={item.href}
                      className="hover:text-navy hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-saffron rounded-xs"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      className={isLast ? "font-semibold text-navy" : "text-gray-500"}
                      aria-current={isLast ? "page" : undefined}
                    >
                      {item.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      </div>
    </div>
  );
}
