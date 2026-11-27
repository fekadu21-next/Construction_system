import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { SURFACE } from "./surface.js";

/** footerLink: { to, label } */
export default function SectionCard({
  title,
  icon: Icon,
  iconClassName = "text-slate-400",
  badge,
  headerRight,
  footerLink,
  padded = false,
  className = "",
  children,
}) {
  return (
    <section className={`${SURFACE} overflow-hidden ${className}`}>
      {(title || headerRight) && (
        <header className="p-3 sm:p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h3 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            {Icon && <Icon className={`w-4 h-4 ${iconClassName}`} aria-hidden="true" />}
            <span>{title}</span>
            {badge}
          </h3>
          {headerRight}
        </header>
      )}

      <div className={padded ? "p-3 sm:p-4" : ""}>{children}</div>

      {footerLink && (
        <footer className="px-4 py-3 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-center">
          <Link
            to={footerLink.to}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
          >
            <span>{footerLink.label}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </footer>
      )}
    </section>
  );
}