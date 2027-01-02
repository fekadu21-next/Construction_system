import { useState, useRef, useEffect, useMemo } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Briefcase,
  CreditCard,
  CalendarCheck,
  ShoppingCart,
  Wrench,
  BarChart3,
  FileText,
  Bell,
  Settings as SettingsIcon,
  User as UserIcon,
  LogOut,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useNotifications } from "../../contexts/NotificationContext.jsx";
import { accountantApi } from "../../services/accountant/accountantApi.js";

export default function AccountantLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const { user, logout } = useAuth();
  const { unreadCount, refreshNotifications } = useNotifications();
  const { t, language } = useLanguage();
  const { isDark } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  // Real-time pending approvals & unposted expenses badge counter + assigned project
  const [pendingCount, setPendingCount] = useState(0);
  const [assignedProjects, setAssignedProjects] = useState([]);
  const [scopeLoaded, setScopeLoaded] = useState(false);

  const normalizedRole = (user?.role || "").toUpperCase();
  const isGM = normalizedRole === "GENERAL_MANAGER" || normalizedRole === "ADMIN";
  const activeAssignedProject = assignedProjects[0] || null;

  useEffect(() => {
    let isMounted = true;
    const fetchLiveCounters = async () => {
      try {
        const res = await accountantApi.getDashboard();
        if (isMounted && res.success && res.data) {
          const count = Number(res.data.pendingExpensesCount || 0);
          setPendingCount(count);
          setAssignedProjects(res.data.projects || []);
          setScopeLoaded(true);
        }
      } catch {
        // silent fallback
      }
    };

    fetchLiveCounters();
    const interval = setInterval(fetchLiveCounters, 25000);
    return () => {
      isMounted = false;
      clearInterval(interval);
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

  // Dynamic sidebar navigation list with multi-language and live badges
  const navItems = useMemo(
    () => [
      {
        id: "overview",
        label: language === "am" ? "አጠቃላይ እይታ" : "Overview",
        path: "/accountant/dashboard",
        icon: LayoutDashboard,
      },
      {
        id: "budgets",
        label: language === "am" ? "የፕሮጀክት በጀቶች" : "Project Budgets",
        path: "/accountant/budgets",
        icon: Briefcase,
      },
      {
        id: "expenses",
        label: language === "am" ? "የፕሮጀክት ወጪዎች" : "Project Expenses",
        path: "/accountant/expenses",
        icon: CreditCard,
        badge: pendingCount > 0 ? pendingCount : null,
      },
      {
        id: "labor-costs",
        label: language === "am" ? "የጉልበት ወጪዎች" : "Labor Costs",
        path: "/accountant/labor-costs",
        icon: CalendarCheck,
      },
      {
        id: "procurement-costs",
        label: language === "am" ? "የቁሳቁስ ወጪዎች" : "Material Cost",
        path: "/accountant/procurement-costs",
        icon: ShoppingCart,
      },
      {
        id: "equipment-costs",
        label: language === "am" ? "የመሳሪያ እና ሌሎች ወጪዎች" : "Equipment & Other Costs",
        path: "/accountant/equipment-other-costs",
        icon: Wrench,
      },
      {
        id: "analysis",
        label: language === "am" ? "የፋይናንስ ትንተና" : "Financial Analysis",
        path: "/accountant/analysis",
        icon: BarChart3,
      },
      {
        id: "reports",
        label: language === "am" ? "የፋይናንስ ሪፖርቶች" : "Financial Reports",
        path: "/accountant/reports",
        icon: FileText,
      },
      {
        id: "notifications",
        label: language === "am" ? "ማሳወቂያዎች" : "Notifications",
        path: "/accountant/notifications",
        icon: Bell,
      },
      {
        id: "settings",
        label: language === "am" ? "ቅንብሮች" : "Settings",
        path: "/accountant/settings",
        icon: SettingsIcon,
      },
      {
        id: "profile",
        label: language === "am" ? "የግል መገለጫ" : "My Profile",
        path: "/accountant/profile",
        icon: UserIcon,
      },
    ],
    [language, pendingCount]
  );

  // Dynamic header title strictly reactive to the currently active route and language
  const pageTitle = useMemo(() => {
    const path = location.pathname;
    if (path.includes("/accountant/profile")) return language === "am" ? "የግል መገለጫ" : "My Profile";
    if (path.includes("/accountant/settings")) return language === "am" ? "ቅንብሮች" : "Settings";
    if (path.includes("/accountant/budgets")) return language === "am" ? "የፕሮጀክት በጀቶች" : "Project Budgets";
    if (path.includes("/accountant/expenses")) return language === "am" ? "የፕሮጀክት ወጪዎች" : "Project Expenses";
    if (path.includes("/accountant/material-costs")) return language === "am" ? "የቁሳቁስ ወጪዎች" : "Material Costs";
    if (path.includes("/accountant/labor-costs") || path.includes("/accountant/attendance")) {
      return language === "am" ? "የጉልበት ወጪዎች" : "Labor Costs";
    }
    if (path.includes("/accountant/procurement-costs") || path.includes("/accountant/material-costs")) {
      return language === "am" ? "የቁሳቁስ ወጪዎች" : "Material Cost";
    }
    if (path.includes("/accountant/equipment-other-costs")) {
      return language === "am" ? "የመሳሪያ እና ሌሎች ወጪዎች" : "Equipment & Other Costs";
    }
    if (path.includes("/accountant/analysis")) return language === "am" ? "የፋይናንስ ትንተና" : "Financial Analysis";
    if (path.includes("/accountant/reports")) return language === "am" ? "የፋይናንስ ሪፖርቶች" : "Financial Reports";
    if (path.includes("/accountant/notifications")) return language === "am" ? "ማሳወቂያዎች" : "Notifications";
    return language === "am" ? "አጠቃላይ እይታ" : "Overview";
  }, [location.pathname, language]);

  // Dynamic User Role & Initials from Auth context
  const userRoleDisplay = useMemo(() => {
    if (user?.jobPosition) return user.jobPosition;
    if (typeof user?.role === "string") return user.role.replace(/_/g, " ");
    if (user?.role?.name) return user.role.name.replace(/_/g, " ");
    return "Accountant";
  }, [user]);

  const userInitials = useMemo(() => {
    if (!user?.fullName) return "AC";
    const parts = user.fullName.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }, [user?.fullName]);

  return (
    <div className={`fixed inset-0 w-full h-full overflow-hidden flex ${isDark ? "bg-[#0b1329] text-slate-100" : "bg-slate-50 text-slate-900"} transition-colors duration-200`}>
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Modern Compact Sidebar matching HR Module standard */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 h-full min-h-0 shrink-0 flex flex-col border-r transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static ${isDark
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
                  ACCOUNTANT
                </span>
              </h1>
              <p className="text-[11px] text-blue-200/70 truncate leading-none mt-0.5">
                Construction System
              </p>
            </div>
          </div>
        </div>

        {/* Full-height Sidebar Nav with Reactive Electric Blue Active and Cyan Indicator Dot */}
        <nav className="flex-1 min-h-0 px-3.5 py-4 flex flex-col gap-1.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive: navActive }) => {
                  const active =
                    navActive ||
                    location.pathname === item.path ||
                    (item.path === "/accountant/dashboard" &&
                      (location.pathname === "/accountant" || location.pathname === "/accountant/")) ||
                    (item.path === "/accountant/labor-costs" &&
                      location.pathname.startsWith("/accountant/attendance")) ||
                    (item.path !== "/accountant/dashboard" && location.pathname.startsWith(item.path));

                  return `flex items-center gap-4 px-4 py-2.5 rounded-xl text-[14px] font-semibold transition-all duration-150 group cursor-pointer ${active
                      ? "bg-gradient-to-r from-teal-600 to-teal-500 text-white shadow-sm shadow-teal-600/30 font-bold"
                      : "text-white hover:bg-white/10"
                    }`;
                }}
              >
                {({ isActive: navActive }) => {
                  const active =
                    navActive ||
                    location.pathname === item.path ||
                    (item.path === "/accountant/dashboard" &&
                      (location.pathname === "/accountant" || location.pathname === "/accountant/")) ||
                    (item.path === "/accountant/labor-costs" &&
                      location.pathname.startsWith("/accountant/attendance")) ||
                    (item.path !== "/accountant/dashboard" && location.pathname.startsWith(item.path));

                  return (
                    <>
                      <Icon className="w-5 h-5 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
                      <span className="whitespace-nowrap tracking-wide">{item.label}</span>
                      {item.badge && (
                        <span className="ml-auto px-2 py-0.5 rounded-full text-[11px] font-black bg-[#ff5c00] text-white shadow-xs animate-pulse">
                          {item.badge}
                        </span>
                      )}
                      {active && !item.badge && (
                        <span className="ml-auto w-2 h-2 rounded-full bg-cyan-300 shadow-xs shadow-cyan-300 shrink-0" />
                      )}
                    </>
                  );
                }}
              </NavLink>
            );
          })}

          {/* Spacer that pushes logout flush against the bottom */}
          <div className="flex-1" />
        </nav>

        {/* Pinned Bottom Logout */}
        <div className="shrink-0 border-t border-white/10 p-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-4 px-4 py-3.5 text-[14px] font-semibold text-rose-300 hover:bg-rose-500/20 hover:text-rose-100 transition-all duration-150 text-left group cursor-pointer"
          >
            <LogOut className="w-5 h-5 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity" />
            <span className="whitespace-nowrap tracking-wide">{t("logout") || "Logout"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 h-full min-h-0 flex flex-col overflow-hidden">
        {/* Top Header: Dynamic Page Title Left + Live Date + User Profile Dropdown Right */}
        <header
          className={`shrink-0 sticky top-0 z-30 w-full border-b backdrop-blur-md transition-colors duration-200 ${isDark
              ? "bg-[#0b172d]/90 border-slate-800 text-slate-100"
              : "bg-white/95 border-slate-200/80 text-slate-900 shadow-xs"
            }`}
        >
          <div className="px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center justify-between gap-4">
              {/* Left: Mobile hamburger + Dynamic Title of Current Route */}
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-300 transition-colors shrink-0 cursor-pointer"
                >
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>

                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {pageTitle}
                </h1>
              </div>

              {/* Right: Assigned Project Indicator + User Profile Dropdown */}
              <div className="flex items-center gap-3 shrink-0">
                {scopeLoaded && (
                  isGM ? (
                    <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                      <Briefcase className="w-3.5 h-3.5" />
                      <span>All Projects (GM)</span>
                    </span>
                  ) : activeAssignedProject ? (
                    <span
                      title={assignedProjects.map((p) => `${p.projectName} (${p.projectCode})`).join(", ")}
                      className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 max-w-xs truncate"
                    >
                      <Briefcase className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {assignedProjects.length === 1
                          ? activeAssignedProject.projectCode
                          : `${assignedProjects.length} Assigned Projects`}
                      </span>
                    </span>
                  ) : (
                    <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                      <Briefcase className="w-3.5 h-3.5" />
                      <span>No Project Assigned</span>
                    </span>
                  )
                )}
                {/* Notification Bell Icon (immediately left of Profile button) */}
                <button
                  type="button"
                  onClick={() => {
                    refreshNotifications?.();
                    navigate("/accountant/notifications");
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

                {/* User Profile Pill Dropdown */}
                <div className="relative" ref={profileMenuRef}>
                  <button
                    onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                    className="flex items-center gap-2.5 py-1.5 px-3 rounded-xl border transition-all duration-150 bg-slate-100/90 hover:bg-slate-200/80 text-slate-800 dark:bg-slate-800/90 dark:hover:bg-slate-700/80 dark:text-slate-100 border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 cursor-pointer"
                    aria-label="User profile menu"
                  >
                    <div className="relative shrink-0">
                      {user?.profilePhotoUrl ? (
                        <img
                          src={user.profilePhotoUrl}
                          alt={user.fullName || "Accountant"}
                          className="h-8 w-8 rounded-full object-cover ring-2 ring-blue-500/40"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white font-black flex items-center justify-center text-xs shadow-sm ring-2 ring-blue-500/40 font-mono">
                          {userInitials}
                        </div>
                      )}
                      <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                    </div>

                    <div className="flex flex-col text-left">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
                        {user?.fullName || "Accountant"}
                      </span>
                      <span className="text-[10px] font-semibold text-blue-600 dark:text-cyan-400 capitalize leading-none mt-0.5">
                        {userRoleDisplay}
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

                  {/* Dropdown Menu */}
                  {profileMenuOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-52 rounded-2xl shadow-2xl border py-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150 ${isDark
                          ? "bg-[#0b172d] border-slate-800 text-slate-200"
                          : "bg-white border-slate-200 text-slate-800 shadow-xl"
                        }`}
                    >
                      <div className="px-1 space-y-0.5">
                        <NavLink
                          to="/accountant/profile"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-cyan-400 transition-colors"
                        >
                          <UserIcon className="w-4 h-4 text-blue-500" />
                          <span>{language === "am" ? "የግል መገለጫ" : "My Profile"}</span>
                        </NavLink>

                        <NavLink
                          to="/accountant/settings"
                          onClick={() => setProfileMenuOpen(false)}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs font-bold rounded-xl hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-cyan-400 transition-colors"
                        >
                          <SettingsIcon className="w-4 h-4 text-slate-400" />
                          <span>{language === "am" ? "ቅንብሮች" : "Settings"}</span>
                        </NavLink>

                        <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-bold text-rose-500 rounded-xl hover:bg-rose-500/10 transition-colors text-left cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-rose-500" />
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

        {/* Dynamic Page Outlet */}
        <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar">
          {scopeLoaded && !isGM && assignedProjects.length === 0 && (
            <div className="mb-5 p-4 rounded-2xl border border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-200 flex items-center gap-3 text-sm font-semibold">
              <Briefcase className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <div>
                <p className="font-bold">No Construction Project Assigned</p>
                <p className="text-xs opacity-90 mt-0.5">
                  Your Accountant account is not currently assigned to a project. Please contact HR to assign your project so you can view and manage financial records.
                </p>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
