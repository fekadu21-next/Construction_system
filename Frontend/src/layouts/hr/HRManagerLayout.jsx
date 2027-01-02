import { useState, useRef, useEffect } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  HardHat,
  ClipboardCheck,
  Briefcase,
  CalendarCheck,
  Users,
  Bell,
  Settings as SettingsIcon,
  User as UserIcon,
  LogOut,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useNotifications } from "../../contexts/NotificationContext.jsx";
import { hrApi } from "../../services/hr/hrApi.js";

export default function HRManagerLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const { user, logout } = useAuth();
  const { unreadCount, refreshNotifications } = useNotifications();
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  // Real-time pending approvals badge counter
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const fetchPendingCount = async () => {
      try {
        const res = await hrApi.getTemporaryRequests({ status: "PENDING_APPROVAL", limit: 1 });
        if (isMounted && res.success && res.data) {
          const count = res.data.counts?.pending ?? (res.data.pagination?.total ?? 0);
          setPendingApprovalsCount(count);
        }
      } catch {
        // silently fallback
      }
    };

    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 25000);
    const handleUpdated = () => fetchPendingCount();
    window.addEventListener("approvals-updated", handleUpdated);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener("approvals-updated", handleUpdated);
    };
  }, [location.pathname]);

  // Close profile dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    navigate("/login");
  };

  // Sidebar navigation list for HR Suite (Exactly 8 items)
  const navItems = [
    { label: t("overview") || "Overview", path: "/hr/dashboard", icon: LayoutDashboard },
    { label: t("workers") || "Workers", path: "/hr/workers", icon: HardHat },
    { label: t("approvals") || "Approvals", path: "/hr/approvals", icon: ClipboardCheck },
    { label: t("assignments") || "Assignments", path: "/hr/assignments", icon: Briefcase },
    { label: t("attendance") || "Attendance", path: "/hr/attendance", icon: CalendarCheck },
    { label: t("availability") || "Availability", path: "/hr/availability", icon: Users },
    { label: t("settings") || "Settings", path: "/hr/settings", icon: SettingsIcon },
    { label: t("myProfile") || "My Profile", path: "/hr/profile", icon: UserIcon },
  ];

  // Clean one-line, 1-2 words page title for top left
  const getPageTitle = (pathname) => {
    if (pathname.includes("/hr/profile")) return "Profile";
    if (pathname.includes("/hr/workers")) return "Workers";
    if (pathname.includes("/hr/approvals")) return "Approvals";
    if (pathname.includes("/hr/assignments")) return "Assignments";
    if (pathname.includes("/hr/attendance")) return "Attendance";
    if (pathname.includes("/hr/availability")) return "Workforce Availability";
    if (pathname.includes("/hr/notifications")) return "Notifications";
    if (pathname.includes("/hr/settings")) return "Settings";
    return "Overview";
  };

  const pageTitle = getPageTitle(location.pathname);

  return (
    <div className={`fixed inset-0 w-full h-full overflow-hidden flex ${isDark ? "bg-[#0b1329] text-slate-100" : "bg-slate-50 text-slate-900"} transition-colors duration-200`}>
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Modern Compact Sidebar Matching General Manager UI */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 h-full min-h-0 shrink-0 flex flex-col border-r transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static ${
          isDark
            ? "bg-[#08182e] border-slate-800/80 text-slate-200"
            : "bg-[#062444] border-slate-700/50 text-white shadow-xl"
        } ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* Top Branding Header */}
        <div className="px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-teal-600 via-cyan-500 to-teal-600 flex items-center justify-center shadow-md shadow-teal-500/25 shrink-0">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black tracking-tight text-white flex items-center gap-1.5 leading-tight">
                BuildManage
                <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded-full bg-teal-600/20 text-cyan-300 border border-teal-600/30">
                  HR
                </span>
              </h1>
              <p className="text-[11px] text-blue-200/70 truncate leading-none mt-0.5">
                Construction System
              </p>
            </div>
          </div>
        </div>

        {/* Full-height Sidebar Nav — Evenly distributed across available space */}
        <nav className="flex-1 min-h-0 px-3.5 py-4 flex flex-col justify-between gap-1.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || (item.path !== "/hr/dashboard" && location.pathname.startsWith(item.path));
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex-1 min-h-[46px] max-h-[58px] flex items-center gap-4 px-4 py-2.5 rounded-xl text-[15px] font-semibold transition-all duration-150 group cursor-pointer ${
                  isActive
                    ? "bg-gradient-to-r from-teal-600 to-teal-500 text-white shadow-sm shadow-teal-600/30 font-bold"
                    : "text-white hover:bg-white/10"
                }`}
              >
                <Icon className="w-5 h-5 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
                <span className="whitespace-nowrap tracking-wide">{item.label}</span>
                {item.path === "/hr/approvals" && pendingApprovalsCount > 0 && (
                  <span className="ml-auto px-2 py-0.5 rounded-full text-[11px] font-black bg-[#ff5c00] text-white shadow-xs animate-pulse">
                    {pendingApprovalsCount}
                  </span>
                )}
                {isActive && (item.path !== "/hr/approvals" || pendingApprovalsCount === 0) && (
                  <span className="ml-auto w-2 h-2 rounded-full bg-cyan-300 shadow-xs shadow-cyan-300 shrink-0" />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Pinned Bottom Logout without dividing line */}
        <div className="shrink-0 px-3.5 pb-3 pt-1">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-[15px] font-semibold text-rose-300 hover:bg-rose-500/20 hover:text-rose-100 transition-all duration-150 text-left group cursor-pointer"
          >
            <LogOut className="w-5 h-5 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity" />
            <span className="whitespace-nowrap tracking-wide">{t("logout") || "Logout"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 h-full min-h-0 flex flex-col overflow-hidden">
        {/* Top Header: Simple One-Line Two-Words Title Left + User Profile Right */}
        <header
          className={`shrink-0 sticky top-0 z-30 w-full border-b backdrop-blur-md transition-colors duration-200 ${
            isDark
              ? "bg-[#0b172d]/90 border-slate-800 text-slate-100"
              : "bg-white/95 border-slate-200/80 text-slate-900 shadow-xs"
          }`}
        >
          <div className="px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center justify-between gap-4">
              {/* Left: Mobile hamburger + Clean Short Page Title */}
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300 transition-colors shrink-0"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>

                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {pageTitle}
                </h1>
              </div>

              {/* Right: Notification Bell + User Avatar & Profile Dropdown */}
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    refreshNotifications?.();
                    navigate("/hr/notifications");
                  }}
                  title="Notifications"
                  aria-label="Notifications"
                  className="relative p-2 rounded-xl border transition-all duration-150 bg-slate-100/90 hover:bg-slate-200/80 text-slate-700 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 dark:text-slate-200 border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 cursor-pointer shrink-0"
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center leading-none ring-2 ring-white dark:ring-[#0b172d] tabular-nums">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>

                <div className="relative" ref={profileMenuRef}>
                  <button
                    onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                    className="flex items-center gap-2.5 py-1.5 px-3 rounded-xl border transition-all duration-150 bg-slate-100/90 hover:bg-slate-200/80 text-slate-800 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 dark:text-slate-100 border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                    aria-label="User profile menu"
                  >
                    <div className="relative shrink-0">
                      {user?.profilePhotoUrl ? (
                        <img
                          src={user.profilePhotoUrl}
                          alt={user.fullName || "HR Manager"}
                          className="h-8 w-8 rounded-full object-cover ring-2 ring-blue-500/40"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white font-black flex items-center justify-center text-sm shadow-sm ring-2 ring-blue-500/40">
                          {user?.fullName?.charAt(0).toUpperCase() || "H"}
                        </div>
                      )}
                      <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                    </div>

                    <div className="flex flex-col text-left">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
                        {user?.fullName || "HR Manager"}
                      </span>
                      <span className="text-[10px] font-semibold text-blue-600 dark:text-cyan-400 leading-none mt-0.5">
                        HR Manager
                      </span>
                    </div>

                    <svg
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${profileMenuOpen ? "rotate-180" : ""}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  {/* Dropdown Menu - EXACTLY 3 LIST ITEMS ONLY: Profile, Settings, Logout */}
                  {profileMenuOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-52 rounded-2xl shadow-2xl border py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ${
                        isDark
                          ? "bg-[#0b172d] border-slate-800 text-slate-200"
                          : "bg-white border-slate-200 text-slate-800 shadow-xl"
                      }`}
                    >
                      <div className="px-1 space-y-0.5">
                        {/* 1. Profile */}
                        <NavLink
                          to="/hr/profile"
                          onClick={() => setProfileMenuOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                            location.pathname === "/hr/profile"
                              ? "bg-blue-600 text-white"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          <span className="text-sm">👤</span>
                          <span>{t("profile") || "My Profile"}</span>
                        </NavLink>

                        {/* 2. Settings */}
                        <NavLink
                          to="/hr/settings"
                          onClick={() => setProfileMenuOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                            location.pathname === "/hr/settings"
                              ? "bg-blue-600 text-white"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          <span className="text-sm">⚙️</span>
                          <span>{t("settings") || "Settings"}</span>
                        </NavLink>

                        <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                        {/* 3. Logout */}
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors text-left"
                        >
                          <span className="text-sm">🚪</span>
                          <span>{t("logout") || "Logout"}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Dynamic Outlet Page Content */}
        <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
