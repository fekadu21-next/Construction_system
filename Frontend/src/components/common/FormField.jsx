import React from "react";

/**
 * FormField Component
 * Standard wrapper for inputs, selects, textareas with consistent label, required asterisk, and error message
 */
export default function FormField({
  label,
  required = false,
  error = null,
  helperText = null,
  children,
  className = "",
  id,
}) {
  return (
    <div className={`space-y-1 ${className}`}>
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-bold text-slate-700 dark:text-slate-200"
        >
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {children}

      {error ? (
        <p className="text-[11px] font-semibold text-rose-500 dark:text-rose-400 mt-1">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
