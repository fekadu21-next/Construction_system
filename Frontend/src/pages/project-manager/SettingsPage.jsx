import React from "react";
import { Moon, Sun } from "lucide-react";
import { PageShell, SectionCard } from "../../components/common/index.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";

function ThemeOption({ active, icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
        active
          ? "bg-blue-600 text-white border-transparent shadow-xs"
          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700"
      }`}
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}

export default function SettingsPage() {
  const { isDark, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();

  return (
    <PageShell title="Settings" subtitle="Appearance and language preferences apply immediately.">
      <div className="max-w-2xl space-y-4">
        <SectionCard title="Appearance" padded>
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">Choose how the dashboard looks.</p>
          <div className="flex items-center gap-3">
            <ThemeOption active={!isDark} icon={Sun} label="Light" onClick={() => isDark && toggleTheme()} />
            <ThemeOption active={isDark} icon={Moon} label="Dark" onClick={() => !isDark && toggleTheme()} />
          </div>
        </SectionCard>

        <SectionCard title="Language" padded>
          <label htmlFor="settings-language" className="block mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
            Interface language
          </label>
          <select
            id="settings-language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full sm:w-64 px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          >
            <option value="en">English (US)</option>
            <option value="am">አማርኛ (Amharic)</option>
          </select>
        </SectionCard>
      </div>
    </PageShell>
  );
}