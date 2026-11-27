// shared/Topbar.jsx
import { NavLink } from "react-router-dom";
import { Bell, Sun, Moon, Menu } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import ProjectSelector from "./ProjectSelector.jsx";
import ProfileMenu from "./ProfileMenu.jsx";

const iconBtn =
  "p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800 transition-colors";

export default function Topbar({ config, isDark, onOpenSidebar, onLogout }) {
  const { language, setLanguage } = useLanguage();
  const { toggleTheme } = useTheme();

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-200 ${
        isDark
          ? "bg-[#0b172d]/90 border-slate-800 text-slate-100"
          : "bg-white/95 border-slate-200/80 text-slate-900 shadow-xs"
      }`}
    >
      <div className="px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between">
        {/* Left */}
        <div className="flex items-center gap-2">
          <button type="button" className={`lg:hidden ${iconBtn}`} onClick={onOpenSidebar} aria-label="Open sidebar">
            <Menu className="h-5 w-5" />
          </button>
          <ProjectSelector isDark={isDark} />
        </div>

        {/* Right */}
        <div className="flex items-center gap-2 sm:gap-3">
          {config.showLanguageToggle && (
            <button
              type="button"
              onClick={() => setLanguage(language === "en" ? "am" : "en")}
              className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/90 hover:bg-slate-200/80 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-200 transition-colors"
              title="Switch Language"
            >
              {language === "en" ? "አማ" : "EN"}
            </button>
          )}

          <button type="button" onClick={toggleTheme} className={iconBtn} aria-label="Toggle theme"
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}>
            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          <NavLink to={config.notificationsPath} className={`relative ${iconBtn}`} title="Notifications">
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900" />
          </NavLink>

          <ProfileMenu config={config} isDark={isDark} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
}