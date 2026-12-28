import { useState, useRef, useEffect, Suspense } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Bell,
  FolderKanban,
  CheckSquare,
  Users,
  HardHat,
  Package,
  Wrench,
  ShoppingCart,
  Coins,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  Settings,
  User,
  LogOut,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useNotifications } from "../../contexts/NotificationContext.jsx";

const GM_PREFETCH = {
  "/general-manager/dashboard": () => import("../../pages/general-manager/DashboardPage.jsx"),
  "/general-manager/notifications": () => import("../../pages/general-manager/NotificationsPage.jsx"),
  "/general-manager/projects": () => import("../../pages/general-manager/ProjectsPage.jsx"),
  "/general-manager/tasks": () => import("../../pages/general-manager/TasksPage.jsx"),
  "/general-manager/users": () => import("../../pages/general-manager/UsersPage.jsx"),
  "/general-manager/workforce": () => import("../../pages/general-manager/WorkforcePage.jsx"),
  "/general-manager/inventory": () => import("../../pages/general-manager/InventoryPage.jsx"),
  "/general-manager/equipment": () => import("../../pages/general-manager/EquipmentPage.jsx"),
  "/general-manager/procurement": () => import("../../pages/general-manager/ProcurementPage.jsx"),
  "/general-manager/finance": () => import("../../pages/general-manager/FinancePage.jsx"),
  "/general-manager/ai-insights": () => import("../../pages/general-manager/AiInsightsPage.jsx"),
  "/general-manager/reports": () => import("../../pages/general-manager/ReportsPage.jsx"),
  "/general-manager/audit-logs": () => import("../../pages/general-manager/AuditLogsPage.jsx"),
  "/general-manager/settings": () => import("../../pages/general-manager/SettingsPage.jsx"),
  "/general-manager/profile": () => import("../../pages/general-manager/ProfilePage.jsx"),
};
const _gmPrefetched = new Set();
function prefetchGmRoute(path) {
  if (_gmPrefetched.has(path) || !GM_PREFETCH[path]) return;
  _gmPrefetched.add(path);
  GM_PREFETCH[path]().catch(() => _gmPrefetched.delete(path));
}

export default function GeneralManagerLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const notifMenuRef = useRef(null);
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const { isDark } = useTheme();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target)) {
        setProfileMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target)) {
        setNotifMenuOpen(false);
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

  // Sidebar navigation list
  const navItems = [
    { label: t("overview") || "Dashboard", path: "/general-manager/dashboard", icon: LayoutDashboard },
    { label: t("notifications") || "Notifications", path: "/general-manager/notifications", icon: Bell },
    { label: t("projects") || "Projects", path: "/general-manager/projects", icon: FolderKanban },
    { label: t("tasks") || "Tasks & Progress", path: "/general-manager/tasks", icon: CheckSquare },
    { label: t("users") || "User Management", path: "/general-manager/users", icon: Users },
    { label: t("workforce") || "Workforce", path: "/general-manager/workforce", icon: HardHat },
    { label: t("inventory") || "Materials & Inventory", path: "/general-manager/inventory", icon: Package },
    { label: "Equipment & Machinery", path: "/general-manager/equipment", icon: Wrench },
    { label: t("procurement") || "Procurement & Suppliers", path: "/general-manager/procurement", icon: ShoppingCart },
    { label: t("finance") || "Finance & Expenses", path: "/general-manager/finance", icon: Coins },
    { label: t("aiInsights") || "AI Insights", path: "/general-manager/ai-insights", icon: Sparkles },
    { label: t("reports") || "Reports & Analytics", path: "/general-manager/reports", icon: TrendingUp },
    { label: t("auditLogs") || "Audit Logs", path: "/general-manager/audit-logs", icon: ShieldCheck },
    { label: t("settings") || "Settings", path: "/general-manager/settings", icon: Settings },
    { label: t("profile") || "My Profile", path: "/general-manager/profile", icon: User },
  ];

  // Dynamic Page Title & Badge for Header
  const getPageInfo = (pathname) => {
    if (pathname.includes("/general-manager/profile")) {
      return {
        badge: "Identity & Security",
        title: "General Manager Profile & Account Settings",
        subtitle: "Manage your personal profile photo, official contact credentials, and account authentication.",
      };
    }
    if (pathname.includes("/general-manager/notifications")) {
      return {
        badge: "Alerts & Updates",
        title: "Executive Notification Center",
        subtitle: "Alerts addressed to you as General Manager — approval requests, warnings, and urgent updates.",
      };
    }
    if (pathname.includes("/general-manager/projects")) {
      return {
        badge: "Project Portfolio",
        title: "Projects & Construction Portfolio",
        subtitle: "Monitor project milestones, timelines, budgets, and operational health.",
      };
    }
    if (pathname.includes("/general-manager/tasks")) {
      return {
        badge: "Operations Tracking",
        title: "Tasks & Operational Progress",
        subtitle: "Track construction site tasks, deliverables, and field progress.",
      };
    }
    if (pathname.includes("/general-manager/users")) {
      return {
        badge: "Access Control",
        title: "System User Management",
        subtitle: "Manage user credentials, operational roles, and platform permissions.",
      };
    }
    if (pathname.includes("/general-manager/workforce")) {
      return {
        badge: "Human Resources",
        title: "Enterprise Workforce",
        subtitle: "Company-wide labor statistics, site allocations, and headcounts.",
      };
    }
    if (pathname.includes("/general-manager/inventory")) {
      return {
        badge: "Supply Chain",
        title: "Materials & Inventory Overview",
        subtitle: "Track warehouse stock levels, material consumption, and warehouse balances.",
      };
    }
    if (pathname.includes("/general-manager/equipment")) {
      return {
        badge: "Fleet & Machinery",
        title: "Equipment & Machinery Overview",
        subtitle: "Monitor heavy equipment availability, site deployments, maintenance, and requests.",
      };
    }
    if (pathname.includes("/general-manager/procurement")) {
      return {
        badge: "Purchasing",
        title: "Procurement & Suppliers",
        subtitle: "Purchase orders, vendor contracts, and supplier performance tracking.",
      };
    }
    if (pathname.includes("/general-manager/finance")) {
      return {
        badge: "Financial Management",
        title: "Finance & Expense Tracking",
        subtitle: "Project expenditures, cash flow, operational budgets, and financial audits.",
      };
    }
    if (pathname.includes("/general-manager/ai-insights")) {
      return {
        badge: "AI Intelligence",
        title: "AI Predictive Analytics & Insights",
        subtitle: "Automated risk analysis, schedule forecasting, and cost optimization.",
      };
    }
    if (pathname.includes("/general-manager/reports")) {
      return {
        badge: "Analytics & Export",
        title: "Executive Reports & Analytics",
        subtitle: "Comprehensive reports on workforce, budget, project progress, and procurement.",
      };
    }
    if (pathname.includes("/general-manager/audit-logs")) {
      return {
        badge: "Compliance & Security",
        title: "System Audit Logs",
        subtitle: "Complete historical trail of user activities, data modifications, and approvals.",
      };
    }
    if (pathname.includes("/general-manager/settings")) {
      return {
        badge: "System Configuration",
        title: "Enterprise Settings",
        subtitle: "System-wide preferences, security rules, and global configurations.",
      };
    }
    return {
      badge: "Executive Dashboard",
      title: "General Manager Executive Overview",
      subtitle: "High-level performance metrics, cross-project status, and enterprise KPIs.",
    };
  };

  const pageInfo = getPageInfo(location.pathname);

  return (
    <div className={`h-screen overflow-hidden flex ${isDark ? "bg-[#0b1329] text-slate-100" : "bg-slate-50 text-slate-900"} transition-colors duration-200`}>
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Non-scrolling Compact Modern Fixed Sidebar */}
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
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-blue-600 via-cyan-500 to-indigo-500 flex items-center justify-center shadow-md shadow-blue-500/25 shrink-0">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-black tracking-tight text-white flex items-center gap-1.5 leading-tight">
                BuildManage
                <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded-full bg-blue-500/20 text-cyan-300 border border-blue-400/30">
                  GM
                </span>
              </h1>
              <p className="text-[11px] text-blue-200/70 truncate leading-none mt-0.5">
                Construction System
              </p>
            </div>
          </div>
        </div>

        {/* Full-height Sidebar Nav — items distributed top-to-bottom */}
        <nav className="flex-1 min-h-0 px-3.5 py-4 flex flex-col gap-1.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || (item.path !== "/general-manager/dashboard" && location.pathname.startsWith(item.path));
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onMouseEnter={() => prefetchGmRoute(item.path)}
                onFocus={() => prefetchGmRoute(item.path)}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-4 px-4 py-3 rounded-xl text-[15px] font-semibold transition-all duration-150 group ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-sm shadow-blue-600/30 font-bold"
                    : "text-blue-100/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="w-[21px] h-[21px] shrink-0 group-hover:scale-110 transition-transform" />
                <span className="whitespace-nowrap tracking-wide">{item.label}</span>
                {item.path === "/general-manager/notifications" && unreadCount > 0 ? (
                  <span
                    className={`ml-auto min-w-5 h-5 px-1 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                      isActive ? "bg-white text-blue-700" : "bg-rose-500 text-white"
                    }`}
                    aria-label={`${unreadCount} unread notifications`}
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : (
                  isActive && (
                    <span className="ml-auto w-2 h-2 rounded-full bg-cyan-300 shadow-xs shadow-cyan-300 shrink-0" />
                  )
                )}
              </NavLink>
            );
          })}

          {/* Spacer that pushes logout flush against the bottom */}
          <div className="flex-1" />
        </nav>

        {/* Pinned Bottom Logout without any padding bottom */}
        <div className="shrink-0 border-t border-white/10 p-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-4 px-4 py-4 text-[15px] font-semibold text-rose-300 hover:bg-rose-500/20 hover:text-rose-100 transition-all duration-150 text-left group"
          >
            <LogOut className="w-[21px] h-[21px] shrink-0 group-hover:scale-110 transition-transform" />
            <span className="whitespace-nowrap tracking-wide">{t("logout") || "Logout"}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Top Navigation Bar: Dynamic Page Title on Left + User Profile on Right */}
        <header
          className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors duration-200 ${
            isDark
              ? "bg-[#0b172d]/90 border-slate-800 text-slate-100"
              : "bg-white/95 border-slate-200/80 text-slate-900 shadow-xs"
          }`}
        >
          <div className="px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="flex items-center justify-between gap-4">
              {/* Left: Mobile hamburger + Dynamic Page Title, Badge & Subtitle */}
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

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20 shrink-0">
                      {pageInfo.badge}
                    </span>
                    <h1 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white truncate">
                      {pageInfo.title}
                    </h1>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden md:block mt-0.5">
                    {pageInfo.subtitle}
                  </p>
                </div>
              </div>

              {/* Right: Interactive Notification Bell + GM Name & Profile Avatar */}
              <div className="flex items-center gap-3 shrink-0">
                <div className="relative" ref={notifMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setNotifMenuOpen((prev) => !prev);
                      setProfileMenuOpen(false);
                    }}
                    aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
                    title="Notifications"
                    className={`relative p-2.5 rounded-xl border transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563eb]/30 ${
                      notifMenuOpen || location.pathname.startsWith("/general-manager/notifications")
                        ? "bg-[#2563eb] text-white border-[#2563eb] shadow-sm shadow-blue-600/30"
                        : isDark
                        ? "bg-slate-800/90 hover:bg-slate-700/80 text-slate-200 border-slate-700"
                        : "bg-slate-100/90 hover:bg-slate-200/80 text-slate-700 border-slate-200"
                    }`}
                  >
                    <Bell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#ff5c00] text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </button>

                  {notifMenuOpen && (
                    <div
                      className={`absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border shadow-2xl z-50 overflow-hidden ${
                        isDark ? "bg-slate-900 border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
                      }`}
                    >
                      <div className="px-4 py-3.5 border-b border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black">Unread Alerts</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-[#2563eb]/15 text-[#2563eb]">
                            {unreadCount}
                          </span>
                        </div>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={() => markAllAsRead()}
                            className="text-[11px] font-bold text-[#16a34a] hover:underline cursor-pointer"
                          >
                            Mark all read
                          </button>
                        )}
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-200/60 dark:divide-slate-800">
                        {notifications.filter((n) => !n.isRead).length === 0 ? (
                          <div className="py-8 text-center text-xs text-slate-400">
                            You&apos;re all caught up — no unread alerts.
                          </div>
                        ) : (
                          notifications
                            .filter((n) => !n.isRead)
                            .slice(0, 8)
                            .map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                onClick={async () => {
                                  await markAsRead(n.id);
                                  setNotifMenuOpen(false);
                                  navigate(n.link || "/general-manager/notifications");
                                }}
                                className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                                  isDark ? "hover:bg-slate-800/70" : "hover:bg-slate-50"
                                }`}
                              >
                                <span className="w-2 h-2 rounded-full bg-[#2563eb] mt-1.5 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-black truncate text-[#2563eb] dark:text-blue-300">
                                    {n.title}
                                  </p>
                                  <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                                    {n.message}
                                  </p>
                                  <span className="text-[10px] text-slate-400 mt-1 block">
                                    {new Date(n.createdAt).toLocaleString()}
                                  </span>
                                </div>
                              </button>
                            ))
                        )}
                      </div>

                      <div className="p-2.5 border-t border-slate-200/70 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setNotifMenuOpen(false);
                            navigate("/general-manager/notifications");
                          }}
                          className="w-full py-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          View All in Notification Center →
                        </button>
                      </div>
                    </div>
                  )}
                </div>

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
                          alt={user.fullName || "General Manager"}
                          className="h-8 w-8 rounded-full object-cover ring-2 ring-blue-500/40"
                        />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white font-black flex items-center justify-center text-sm shadow-sm ring-2 ring-blue-500/40">
                          {user?.fullName?.charAt(0).toUpperCase() || "G"}
                        </div>
                      )}
                      <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                    </div>

                    <div className="flex flex-col text-left">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
                        {user?.fullName || "General Manager"}
                      </span>
                      <span className="text-[10px] font-semibold text-blue-600 dark:text-cyan-400 leading-none mt-0.5">
                        General Manager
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
                          to="/general-manager/profile"
                          onClick={() => setProfileMenuOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                            location.pathname === "/general-manager/profile"
                              ? "bg-blue-600 text-white"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          <User className="w-4 h-4 shrink-0" />
                          <span>{t("profile") || "My Profile"}</span>
                        </NavLink>

                        {/* 2. Settings */}
                        <NavLink
                          to="/general-manager/settings"
                          onClick={() => setProfileMenuOpen(false)}
                          className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                            location.pathname === "/general-manager/settings"
                              ? "bg-blue-600 text-white"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          <Settings className="w-4 h-4 shrink-0" />
                          <span>{t("settings") || "Settings"}</span>
                        </NavLink>

                        <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                        {/* 3. Logout */}
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors text-left"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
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
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Suspense fallback={<div className="py-12 flex items-center justify-center text-xs font-semibold text-slate-400 animate-pulse">Loading...</div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
