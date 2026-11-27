import React from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary: "bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white border-transparent shadow-xs",
  success: "bg-emerald-600 hover:bg-emerald-700 text-white border-transparent shadow-xs",
  warning: "bg-amber-600 hover:bg-amber-700 text-white border-transparent shadow-xs",
  danger: "bg-rose-600 hover:bg-rose-700 text-white border-transparent shadow-xs",
  outline:
    "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/80",
  "outline-danger":
    "bg-transparent text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40",
  ghost:
    "bg-transparent text-slate-600 dark:text-slate-300 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800",
  link: "bg-transparent text-blue-600 dark:text-cyan-400 border-transparent hover:underline",
};

const SIZES = { sm: "px-2.5 py-1.5 text-xs", md: "px-3.5 py-2 text-xs" };

/** Renders a react-router <Link> when `to` is given, otherwise a <button>. */
export default function Button({
  variant = "primary",
  size = "md",
  icon: Icon,
  loading = false,
  to,
  type = "button",
  disabled,
  className = "",
  children,
  ...props
}) {
  const classes = `inline-flex items-center justify-center gap-1.5 rounded-lg border font-bold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 disabled:opacity-50 disabled:cursor-not-allowed ${
    VARIANTS[variant]
  } ${variant === "link" ? "text-xs" : SIZES[size]} ${className}`;

  const content = (
    <>
      {loading ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      )}
      {children != null && <span>{children}</span>}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    );
  }
  return (
    <button type={type} disabled={disabled || loading} className={classes} {...props}>
      {content}
    </button>
  );
}