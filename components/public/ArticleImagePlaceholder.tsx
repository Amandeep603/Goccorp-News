import { Newspaper } from "lucide-react";

interface ArticleImagePlaceholderProps {
  className?: string;
  iconClassName?: string;
  category?: string;
}

export default function ArticleImagePlaceholder({
  className = "",
  iconClassName = "w-8 h-8",
  category,
}: ArticleImagePlaceholderProps) {
  return (
    <div
      className={`w-full h-full relative overflow-hidden select-none bg-gradient-to-br from-slate-900 via-navy to-slate-950 flex flex-col items-center justify-center p-3 text-center ${className}`}
      aria-hidden="true"
    >
      {/* Subtle geometric background grid pattern */}
      <div
        className="absolute inset-0 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:12px_12px]"
        aria-hidden="true"
      />

      {/* Subtle saffron brand accent glow */}
      <div
        className="absolute -top-6 -right-6 w-20 h-20 bg-saffron/15 rounded-full blur-xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Editorial Emblem & Icon */}
      <div className="relative z-10 flex flex-col items-center justify-center space-y-1.5">
        <div className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center shadow-inner">
          <Newspaper className={`text-white/80 ${iconClassName}`} strokeWidth={1.5} />
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-1 h-1 rounded-full bg-saffron inline-block"></span>
          <span className="text-[10px] font-bold uppercase tracking-widest text-white/70 font-sans">
            GovCorp News
          </span>
        </div>
        {category && (
          <span className="text-[9px] font-medium text-white/40 truncate max-w-[120px] font-sans">
            {category}
          </span>
        )}
      </div>
    </div>
  );
}
