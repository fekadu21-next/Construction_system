// shared/ProfileMenu.jsx
import { useState, useRef, useCallback } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, Sun, Moon } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useClickOutside } from "./useClickOutside.js";

export default function ProfileMenu({ config, isDark, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { user } = useAuth();
  const { toggleTheme } = useTheme();
  const { pathname } = useLocation();

  const close = useCallback(() => setOpen(false), []);
  useClickOutside(ref, close);

  const name = user?.fullName || config.fallbackName;
  const itemBase = "flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors";

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        aria-label="User profile menu"
        className="flex items-center gap-2.5 py-1.5 px-3 rounded-xl border transition-all duration-150 bg-slate-100/90 hover:bg-slate-200/80 text-slate-800 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 dark:text-slate-100 border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
      >
        <div className="relative shrink-0">
          {user?.profilePhotoUrl ? (
            <img src={user.profilePhotoUrl} alt={name} className="h-8 w-8 rounded-full object-cover ring-2 ring-blue-500/40" />
          ) : (
            <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white font-black flex items-center justify-center text-sm shadow-sm ring-2 ring-blue-500/40">
              {name.charAt(0).toUpperCase()}
            </div>
          )}
          <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
        </div>

        <div className="flex flex-col text-left">
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">{name}</span>
          <span className="text-[10px] font-semibold text-blue-600 dark:text-cyan-400 leading-none mt-0.5">
            {config.roleLabel}
          </span>
        </div>

        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-52 rounded-2xl shadow-2xl border py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ${
            isDark ? "bg-[#0b172d] border-slate-800 text-slate-200" : "bg-white border-slate-200 text-slate-800 shadow-xl"
          }`}
        >
          {config.showUserInfoInMenu && (
            <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800/80">
              <p className="font-bold text-slate-900 dark:text-white truncate text-xs">{user?.fullName}</p>
              <p className="text-[10px] text-slate-500 truncate">{user?.email}</p>
            </div>
          )}

          <div className="p-1 space-y-0.5">
            {config.menuItems.map(({ label, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                onClick={close}
                className={`${itemBase} ${
                  pathname === path
                    ? "bg-blue-600 text-white"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </NavLink>
            ))}

            <button
              type="button"
              onClick={() => { toggleTheme(); close(); }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors text-left"
            >
              <div className="flex items-center gap-2.5">
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
                <span>{isDark ? "Light Mode" : "Dark Mode"}</span>
              </div>
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                {isDark ? "Dark" : "Light"}
              </span>
            </button>

            <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

            <button
              onClick={() => { close(); onLogout(); }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors text-left"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}