import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import {
  getActiveCalendarType,
  formatSiteDate,
} from "../../utils/ethiopianCalendar.js";

export default function AccountantDashboardPage() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [metrics, setMetrics] = useState(null);
  const [selectedProjectId, setSelectedProjectId] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const calendarType = getActiveCalendarType();
  const todayFormatted = useMemo(
    () => formatSiteDate(new Date(), calendarType, language),
    [calendarType, language]
  );

  useEffect(() => {
    fetchFinancialData();
  }, [selectedProjectId]);

  const fetchFinancialData = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await accountantApi.getDashboard(selectedProjectId);
      if (res.success) {
        setMetrics(res.data);
      } else {
        setError(res.error || "Failed to load financial overview");
      }
    } catch {
      setError("Failed to load financial dashboard from database");
    } finally {
      setLoading(false);
    }
  };

  // Helper for big numbers in ETB format
  const formatAmount = (val) => {
    if (val === undefined || val === null) return "ETB 0";
    const num = Number(val);
    if (isNaN(num) || num === 0) return "ETB 0";
    if (num >= 1_000_000) return `ETB ${(num / 1_000_000).toFixed(2)}M`;
    if (num >= 1_000) return `ETB ${(num / 1_000).toFixed(1)}K`;
    return `ETB ${num.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  };

  // Real financial metrics directly from database
  const totalBudget = Number(metrics?.totalBudget || 0);
  const actualExpenses = Number(metrics?.actualExpenses || 0);
  const remainingBudget = Number(metrics?.remainingBudget || Math.max(0, totalBudget - actualExpenses));
  const budgetUtilization = Number(
    metrics?.budgetUtilization !== undefined
      ? metrics.budgetUtilization
      : totalBudget > 0
      ? Math.round((actualExpenses / totalBudget) * 100)
      : 0
  );

  // Real today's project expenses by category from database
  const todayMaterial = Number(metrics?.todayExpenses?.categories?.materials || 0);
  const todayTransport = Number(metrics?.todayExpenses?.categories?.transportation || 0);
  const todayLabor = Number(metrics?.todayExpenses?.categories?.labor || 0);
  const todayEquipment = Number(metrics?.todayExpenses?.categories?.equipment || 0);
  const todayFuel = Number(metrics?.todayExpenses?.categories?.fuel || 0);
  const todayOther = Number(metrics?.todayExpenses?.categories?.other || 0);

  const todayExpenseBoxes = [
    {
      id: "materials",
      title: "Material Expenses",
      amTitle: "የማቴሪያል ወጪ",
      amount: todayMaterial,
      icon: "🧱",
      desc: "Cement, rebar, gravel & bulk site inventory",
      color: "text-amber-500",
      bg: "bg-amber-500/10 dark:bg-amber-500/15",
      border: "border-amber-500/30",
      pillBg: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
    },
    {
      id: "transportation",
      title: "Transport & Freight",
      amTitle: "የትራንስፖርት ወጪ",
      amount: todayTransport,
      icon: "🚚",
      desc: "Freight, dump trucks & material haulage",
      color: "text-blue-500",
      bg: "bg-blue-500/10 dark:bg-blue-500/15",
      border: "border-blue-500/30",
      pillBg: "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300",
    },
    {
      id: "labor",
      title: "Labor & Daily Wages",
      amTitle: "የጉልበት እና የቀን ደመወዝ",
      amount: todayLabor,
      icon: "👷‍♂️",
      desc: "Daily muster roll, site crew & tradesmen",
      color: "text-emerald-500",
      bg: "bg-emerald-500/10 dark:bg-emerald-500/15",
      border: "border-emerald-500/30",
      pillBg: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    {
      id: "equipment",
      title: "Equipment & Machinery",
      amTitle: "የማሽነሪ እና መሣሪያ ኪራይ",
      amount: todayEquipment,
      icon: "🚜",
      desc: "Excavator, crane & plant operating hours",
      color: "text-purple-500",
      bg: "bg-purple-500/10 dark:bg-purple-500/15",
      border: "border-purple-500/30",
      pillBg: "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300",
    },
    {
      id: "fuel",
      title: "Fuel & Power",
      amTitle: "የነዳጅ እና ኃይል ወጪ",
      amount: todayFuel,
      icon: "⛽",
      desc: "Generator diesel & heavy vehicle fueling",
      color: "text-cyan-500",
      bg: "bg-cyan-500/10 dark:bg-cyan-500/15",
      border: "border-cyan-500/30",
      pillBg: "bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-300",
    },
    {
      id: "other",
      title: "Site Utilities & Other",
      amTitle: "ጥገና እና ሌሎች ወጪዎች",
      amount: todayOther,
      icon: "⚡",
      desc: "Safety PPE, site water & minor consumables",
      color: "text-rose-500",
      bg: "bg-rose-500/10 dark:bg-rose-500/15",
      border: "border-rose-500/30",
      pillBg: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
    },
  ];

  const totalTodayExpenses =
    metrics?.todayExpenses?.total !== undefined
      ? Number(metrics.todayExpenses.total)
      : todayExpenseBoxes.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  // Cumulative expense breakdown by category from database
  const expenseBreakdown = [
    {
      category: "Labor costs",
      amount: Number(metrics?.categoryTotals?.labor || 0),
      icon: "👷‍♂️",
      color: "text-blue-500",
      bg: "bg-blue-500/10",
      border: "border-blue-500/20",
    },
    {
      category: "Material costs",
      amount: Number(metrics?.categoryTotals?.materials || 0),
      icon: "🧱",
      color: "text-amber-500",
      bg: "bg-amber-500/10",
      border: "border-amber-500/20",
    },
    {
      category: "Equipment costs",
      amount: Number(metrics?.categoryTotals?.equipment || 0),
      icon: "🚜",
      color: "text-purple-500",
      bg: "bg-purple-500/10",
      border: "border-purple-500/20",
    },
    {
      category: "Transportation",
      amount: Number(metrics?.categoryTotals?.transportation || 0),
      icon: "🚚",
      color: "text-cyan-500",
      bg: "bg-cyan-500/10",
      border: "border-cyan-500/20",
    },
    {
      category: "Fuel & Power",
      amount: Number(metrics?.categoryTotals?.fuel || 0),
      icon: "⛽",
      color: "text-orange-500",
      bg: "bg-orange-500/10",
      border: "border-orange-500/20",
    },
    {
      category: "Other costs",
      amount: Number(metrics?.categoryTotals?.other || 0),
      icon: "⚡",
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      border: "border-emerald-500/20",
    },
  ];

  // Real projects list from database
  const projectList = (metrics?.projects || []).map((p) => {
    const util = p.utilization || (p.budget > 0 ? Math.round((p.spent / p.budget) * 100) : 0);
    let status = "Within budget";
    let statusColor =
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/40";
    if (util > 100) {
      status = "Over budget";
      statusColor =
        "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200 dark:border-rose-800/40";
    } else if (util >= 85) {
      status = "Near budget";
      statusColor =
        "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800/40";
    }
    return {
      id: p.id,
      name: p.projectName || p.name || "Untitled Project",
      code: p.projectCode || "PRJ",
      budget: Number(p.budget || 0),
      spent: Number(p.spent || 0),
      status,
      statusColor,
      util,
    };
  });

  // Real recent financial activities from database
  const recentActivities = metrics?.recentActivities || [];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-sm flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button
            onClick={fetchFinancialData}
            className="underline font-bold text-xs cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Financial Summary Cards (Real database totals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Project Budgets */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          } shadow-xs`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Total Project Budgets
            </span>
            <span className="text-lg">💼</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-2">
            {formatAmount(totalBudget)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Approved allocation in database
          </div>
        </div>

        {/* Card 2: Actual Expenses */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          } shadow-xs`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-400">
              Actual Expenses
            </span>
            <span className="text-lg">📉</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-500 mt-2">
            {formatAmount(actualExpenses)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Recorded project disbursements
          </div>
        </div>

        {/* Card 3: Remaining Budget */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          } shadow-xs`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Remaining Budget
            </span>
            <span className="text-lg">🛡️</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-500 mt-2">
            {formatAmount(remainingBudget)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Available budget reserve
          </div>
        </div>

        {/* Card 4: Budget Utilization */}
        <div
          className={`p-5 rounded-2xl border transition-all ${
            isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
          } shadow-xs`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
              Budget Utilization
            </span>
            <span className="text-lg">📊</span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-blue-500 dark:text-cyan-400 mt-2">
            {budgetUtilization}%
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700/60 rounded-full h-1.5 mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                budgetUtilization >= 90
                  ? "bg-rose-500"
                  : budgetUtilization >= 80
                  ? "bg-amber-500"
                  : "bg-blue-600"
              }`}
              style={{ width: `${Math.min(100, budgetUtilization)}%` }}
            />
          </div>
        </div>
      </div>

      {/* TODAY'S PROJECT EXPENSES (Real records from database, each in a different box) */}
      <div
        className={`p-6 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
        } shadow-xs space-y-4`}
      >
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg">📅</span>
              <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 dark:text-white">
                {language === "am" ? "የዛሬ የፕሮጀክት ወጪዎች በየዘርፉ" : "Today's Project Expenses"}
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20">
                Database Verified
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {language === "am"
                ? "በዛሬው ዕለት ከመረጃ ቋቱ የተመዘገቡ ትክክለኛ የፕሮጀክት ወጪዎች በየዘርፉ"
                : "Real expenditures recorded in the database today broken down by cost category."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">
              {language === "am" ? "የዛሬ ድምር:" : "Total Today:"}
            </span>
            <span className="px-3 py-1.5 rounded-xl font-black text-xs sm:text-sm bg-blue-600 text-white shadow-xs">
              ETB {totalTodayExpenses.toLocaleString()}
            </span>
          </div>
        </div>

        {/* 6 Category Boxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {todayExpenseBoxes.map((box) => {
            const share =
              totalTodayExpenses > 0
                ? Math.round((box.amount / totalTodayExpenses) * 100)
                : 0;
            return (
              <div
                key={box.id}
                className={`p-4 rounded-xl border flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${box.bg} ${box.border}`}
              >
                <div>
                  {/* Top Bar: Icon & Share Pill */}
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-2xl">{box.icon}</span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono ${box.pillBg}`}
                    >
                      {share}%
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 leading-tight">
                    {language === "am" ? box.amTitle : box.title}
                  </h3>

                  {/* Amount */}
                  <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1.5 font-mono">
                    ETB {Number(box.amount).toLocaleString()}
                  </div>
                </div>

                {/* Subtitle / Description */}
                <p className="text-[11px] leading-snug text-slate-500 dark:text-slate-400 mt-2.5 pt-2 border-t border-slate-200/50 dark:border-slate-800/80">
                  {box.desc}
                </p>
              </div>
            );
          })}
        </div>

        {totalTodayExpenses === 0 && !loading && (
          <div className="py-2 text-center text-xs text-slate-400 italic">
            ℹ️ No expenditures have been posted with today&apos;s date in the database yet. New expenses logged will appear here in real-time.
          </div>
        )}
      </div>

      {/* Grid: Section A (Expense Breakdown) & Section C (Recent Financial Activities) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Section A: Expense Breakdown (2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            } shadow-xs`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>📑</span> Section A: Cumulative Expense Breakdown
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Total categorized expenses queried directly from the ledger database
                </p>
              </div>
              <Link
                to="/accountant/expenses"
                className="text-xs font-bold text-blue-600 dark:text-cyan-400 hover:underline"
              >
                View Ledger →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {expenseBreakdown.map((item) => (
                <div
                  key={item.category}
                  className={`p-4 rounded-xl border flex items-center justify-between transition-all ${
                    isDark
                      ? "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                      : "bg-slate-50/70 border-slate-200/80 hover:bg-slate-100/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl ${item.bg} ${item.border} border flex items-center justify-center text-lg`}
                    >
                      {item.icon}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 block">
                        {item.category}
                      </span>
                      <span className="text-sm font-black text-slate-900 dark:text-white mt-0.5 block">
                        ETB {Number(item.amount).toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-400">
                    {actualExpenses > 0
                      ? `${Math.round((item.amount / actualExpenses) * 100)}%`
                      : "0%"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Section B: Project Financial Overview Table */}
          <div
            className={`p-6 rounded-2xl border ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            } shadow-xs`}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>🏗️</span> Section B: Project Financial Overview
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Click on any project to examine and investigate its detailed expenditures
                </p>
              </div>
              <span className="text-xs text-slate-400 font-medium">
                {projectList.length} Active Projects in DB
              </span>
            </div>

            {projectList.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                No active projects found in database.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr
                      className={`border-b font-bold uppercase tracking-wider text-slate-400 ${
                        isDark ? "border-slate-800" : "border-slate-100"
                      }`}
                    >
                      <th className="py-3 px-3">Project</th>
                      <th className="py-3 px-3">Budget</th>
                      <th className="py-3 px-3">Actual Expenses</th>
                      <th className="py-3 px-3 text-center">Utilization</th>
                      <th className="py-3 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {projectList.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => navigate(`/accountant/budgets?projectId=${p.id}`)}
                        className="hover:bg-blue-50/50 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                        title="Click to investigate project budget and expenses"
                      >
                        <td className="py-3 px-3">
                          <span className="font-bold block text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-cyan-400">
                            {p.name}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">{p.code}</span>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200">
                          ETB {Number(p.budget).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 font-bold text-rose-500">
                          ETB {Number(p.spent).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-center font-bold text-slate-700 dark:text-slate-300">
                          {p.util}%
                        </td>
                        <td className="py-3 px-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${p.statusColor}`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                            {p.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Section C: Recent Financial Activities (1 col, real from database) */}
        <div className="space-y-6">
          <div
            className={`p-6 rounded-2xl border h-full ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80"
            } shadow-xs flex flex-col`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>⚡</span> Section C: Recent Financial Activities
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Live automated ledger updates and transactions fetched from database
            </p>

            <div className="space-y-3.5 flex-1">
              {recentActivities.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No recent financial transactions logged yet in the database.
                </div>
              ) : (
                recentActivities.map((act) => (
                  <div
                    key={act.id}
                    className={`p-3.5 rounded-xl border flex items-start gap-3 transition-colors ${
                      isDark
                        ? "bg-slate-900/60 border-slate-800/80 hover:border-slate-700"
                        : "bg-slate-50/70 border-slate-200/80 hover:bg-slate-100/70"
                    }`}
                  >
                    <span className="text-lg shrink-0 mt-0.5">{act.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                        {act.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-normal">
                        {act.desc}
                      </p>
                      <span className="text-[10px] font-mono text-slate-400 mt-1.5 block">
                        {act.time}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800">
              <Link
                to="/accountant/notifications"
                className="w-full py-2 rounded-xl text-center block text-xs font-bold text-blue-600 dark:text-cyan-400 bg-blue-50 dark:bg-slate-800 hover:bg-blue-100 dark:hover:bg-slate-700 transition"
              >
                View All Financial Alerts & Updates →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
