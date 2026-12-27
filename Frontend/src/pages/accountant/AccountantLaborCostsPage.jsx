import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Users,
  Calendar,
  HardHat,
  BarChart3,
  Search,
  Download,
  FileText,
  Calculator,
  Building,
  CheckCircle2,
  ChevronDown,
  X,
  Send,
  AlertCircle,
  Clock,
  UserCheck,
  Briefcase,
  DollarSign,
  CreditCard,
  History,
  Check,
  Eye,
  Info,
  ShieldCheck,
  Filter,
  ArrowRight,
  Receipt,
  Layers,
  ChevronRight,
  ChevronLeft,
  RefreshCw,
} from "lucide-react";
import { accountantApi } from "../../services/accountant/accountantApi.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";
import {
  getActiveCalendarType,
  formatSiteDate,
} from "../../utils/ethiopianCalendar.js";

export default function AccountantLaborCostsPage() {
  const { isDark } = useTheme();
  const { language } = useLanguage();

  const calendarType = getActiveCalendarType();
  const fmtDate = useCallback(
    (dateStr) => (dateStr ? formatSiteDate(new Date(dateStr), calendarType, language) : "—"),
    [calendarType, language]
  );
  const fmtShortDate = useCallback((dateStr) => {
    if (!dateStr) return "—";
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return "—";
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  }, []);

  // Filter & Navigation States (Matching HR Module Architecture)
  const [activeTab, setActiveTab] = useState("today"); // "today" | "history"
  const [historyPreset, setHistoryPreset] = useState("today"); // "today" | "yesterday" | "7days" | "30days" | "custom"
  const [historyStartDate, setHistoryStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [historyEndDate, setHistoryEndDate] = useState(new Date().toISOString().split("T")[0]);
  const [todayRecordCount, setTodayRecordCount] = useState(0);

  const [selectedProject, setSelectedProject] = useState("all");
  const [employmentFilter, setEmploymentFilter] = useState("all"); // "all" | "permanent" | "contractual" | "daily"
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toastMsg, setToastMsg] = useState("");

  // Modals & Records
  const [showDetailedReport, setShowDetailedReport] = useState(false);
  const [rawRecords, setRawRecords] = useState([]);
  const [rawSheets, setRawSheets] = useState([]);
  const [activeWorkforceCounts, setActiveWorkforceCounts] = useState(null);
  const [dashboardTrends, setDashboardTrends] = useState([]);

  // ==========================================
  // Worker Payment Management States (Section 3)
  // ==========================================
  const [paymentWorkerType, setPaymentWorkerType] = useState("PERMANENT"); // "PERMANENT" | "DAILY" | "CONTRACTUAL"
  const [staffFilter, setStaffFilter] = useState("all"); // "all" | "system" | "field"
  const [paymentPeriod, setPaymentPeriod] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [paymentSearch, setPaymentSearch] = useState("");
  const [paymentWorkers, setPaymentWorkers] = useState([]);
  const [loadingPaymentWorkers, setLoadingPaymentWorkers] = useState(false);
  const [selectedWorkerIds, setSelectedWorkerIds] = useState(new Set());
  const [paymentSummary, setPaymentSummary] = useState(null);
  const [showPaymentExportMenu, setShowPaymentExportMenu] = useState(false);
  const [exportingCategory, setExportingCategory] = useState("");
  const WORKERS_PER_PAGE = 6;
  const HISTORY_PER_PAGE = 10;
  const [workerPage, setWorkerPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);

  // Payment Preparation & Recording Modals
  const [showPrepareModal, setShowPrepareModal] = useState(false);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [confirmOfflineHandled, setConfirmOfflineHandled] = useState(true);
  const [paymentForm, setPaymentForm] = useState({
    projectId: "",
    paymentDate: new Date().toISOString().split("T")[0],
    paymentMethod: "CASH",
    referenceNumber: "",
    notes: "",
    disbursedAmount: "",
  });

  // ==========================================
  // Payment History States (Section 4)
  // ==========================================
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyFilterType, setHistoryFilterType] = useState("all");
  const [historyFilterStatus, setHistoryFilterStatus] = useState("all");
  const [historyTimePreset, setHistoryTimePreset] = useState("all"); // "all" | "today" | "yesterday" | "last_month"
  const [historySearchQuery, setHistorySearchQuery] = useState("");
  const [selectedPaymentDetail, setSelectedPaymentDetail] = useState(null);
  const [loadingPaymentDetail, setLoadingPaymentDetail] = useState(false);
  const [selectedWorkerDetail, setSelectedWorkerDetail] = useState(null);
  const [loadingWorkerDetail, setLoadingWorkerDetail] = useState(false);
  const [workerDetailError, setWorkerDetailError] = useState("");

  // Load projects list on mount
  useEffect(() => {
    loadProjects();
    loadTrends();
  }, []);

  // Load labor data whenever tab, preset, date range, or project changes
  useEffect(() => {
    fetchLaborData();
    fetchTodayCount();
  }, [activeTab, historyPreset, historyStartDate, historyEndDate, selectedProject]);

  // Load eligible workers for Payment Management whenever payment type, period, or project changes
  useEffect(() => {
    fetchEligiblePaymentWorkers();
  }, [paymentWorkerType, paymentPeriod, selectedProject]);

  // Load Payment History
  useEffect(() => {
    fetchPaymentHistory();
  }, [selectedProject, historyFilterType, historyFilterStatus, historyTimePreset]);

  // Reset pagination to page 1 when filters, search, or date selection change
  useEffect(() => {
    setWorkerPage(1);
  }, [paymentSearch, staffFilter, paymentWorkerType, paymentPeriod, selectedProject, employmentFilter]);

  useEffect(() => {
    setHistoryPage(1);
  }, [selectedProject, historyFilterType, historyFilterStatus, historyTimePreset]);

  const loadProjects = async () => {
    try {
      const res = await accountantApi.getBudgets();
      if (res.success && res.data) {
        const list = Array.isArray(res.data) ? res.data : res.data.projects || [];
        setProjects(list);
      }
    } catch {
      // Fallback
    }
  };

  const loadTrends = async () => {
    try {
      const res = await accountantApi.getDashboard(selectedProject);
      if (res.success && res.data && res.data.monthlyTrends) {
        setDashboardTrends(res.data.monthlyTrends);
      }
    } catch {
      // Fallback
    }
  };

  const fetchTodayCount = async () => {
    try {
      const todayStr = new Date().toISOString().split("T")[0];
      const params = {
        startDate: todayStr,
        endDate: todayStr,
      };
      if (selectedProject && selectedProject !== "all") {
        params.projectId = selectedProject;
      }
      const res = await accountantApi.getEligibleLaborCosts(params);
      if (res.success && res.data) {
        const records = res.data.records || (Array.isArray(res.data) ? res.data.flatMap((s) => s.records || []) : []);
        setTodayRecordCount(records.length);
      }
    } catch {
      // Fallback
    }
  };

  const getDateRange = () => {
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    if (activeTab === "today") {
      return { startDate: todayStr, endDate: todayStr };
    }

    if (historyPreset === "today") {
      return { startDate: todayStr, endDate: todayStr };
    }
    if (historyPreset === "yesterday") {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const yStr = y.toISOString().split("T")[0];
      return { startDate: yStr, endDate: yStr };
    }
    if (historyPreset === "7days") {
      const d7 = new Date(today);
      d7.setDate(d7.getDate() - 6);
      return { startDate: d7.toISOString().split("T")[0], endDate: todayStr };
    }
    if (historyPreset === "30days") {
      const d30 = new Date(today);
      d30.setDate(d30.getDate() - 29);
      return { startDate: d30.toISOString().split("T")[0], endDate: todayStr };
    }
    return {
      startDate: historyStartDate || todayStr,
      endDate: historyEndDate || todayStr,
    };
  };

  const handlePresetChange = (preset) => {
    setHistoryPreset(preset);
    const today = new Date();
    const todayStr = today.toISOString().split("T")[0];

    if (preset === "today") {
      setHistoryStartDate(todayStr);
      setHistoryEndDate(todayStr);
    } else if (preset === "yesterday") {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const yStr = y.toISOString().split("T")[0];
      setHistoryStartDate(yStr);
      setHistoryEndDate(yStr);
    } else if (preset === "7days") {
      const d7 = new Date(today);
      d7.setDate(d7.getDate() - 6);
      setHistoryStartDate(d7.toISOString().split("T")[0]);
      setHistoryEndDate(todayStr);
    } else if (preset === "30days") {
      const d30 = new Date(today);
      d30.setDate(d30.getDate() - 29);
      setHistoryStartDate(d30.toISOString().split("T")[0]);
      setHistoryEndDate(todayStr);
    }
  };

  const fetchLaborData = async () => {
    setLoading(true);
    setError("");
    try {
      const { startDate, endDate } = getDateRange();
      const params = {
        startDate,
        endDate,
      };
      if (selectedProject && selectedProject !== "all") {
        params.projectId = selectedProject;
      }

      const res = await accountantApi.getEligibleLaborCosts(params);
      if (res.success && res.data) {
        if (Array.isArray(res.data)) {
          setRawSheets(res.data);
          const flat = res.data.flatMap((s) => s.records || []);
          setRawRecords(flat);
        } else {
          setRawSheets(res.data.sheets || []);
          setRawRecords(res.data.records || []);
          if (res.data.workforce) {
            setActiveWorkforceCounts(res.data.workforce);
          } else if (res.data.summary && res.data.summary.totalWorkers !== undefined) {
            setActiveWorkforceCounts({
              totalWorkers: res.data.summary.totalWorkers,
              permanentWorkers: res.data.summary.permanentWorkers || 0,
              contractWorkers: res.data.summary.contractWorkers || 0,
              dailyWorkers: res.data.summary.dailyWorkers || 0,
            });
          }
        }
      } else {
        setRawSheets([]);
        setRawRecords([]);
      }
    } catch {
      setError("Failed to fetch supervisor attendance records from database");
      setRawSheets([]);
      setRawRecords([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch eligible payment workers
  const fetchEligiblePaymentWorkers = async () => {
    setLoadingPaymentWorkers(true);
    try {
      const params = {
        workerType: paymentWorkerType,
        period: paymentPeriod,
      };
      if (selectedProject && selectedProject !== "all") {
        params.projectId = selectedProject;
      }
      const res = await accountantApi.getEligibleLaborPaymentWorkers(params);
      if (res.success && res.data) {
        setPaymentWorkers(res.data.workers || []);
        setPaymentSummary(res.data.summary || null);
        // Pre-select only active eligible workers (exclude already paid or locked workers)
        const selectableIds = new Set(
          (res.data.workers || [])
            .filter((w) => w.paymentStatus !== "PAID" && !w.isLocked)
            .map((w) => w.id)
        );
        setSelectedWorkerIds(selectableIds);
      } else {
        setPaymentWorkers([]);
        setPaymentSummary(null);
        setSelectedWorkerIds(new Set());
      }
    } catch {
      setPaymentWorkers([]);
    } finally {
      setLoadingPaymentWorkers(false);
    }
  };

  // Fetch payment history
  const fetchPaymentHistory = async () => {
    setLoadingHistory(true);
    try {
      const params = {};
      if (selectedProject && selectedProject !== "all") {
        params.projectId = selectedProject;
      }
      if (historyFilterType !== "all") {
        params.workerType = historyFilterType;
      }
      if (historyFilterStatus !== "all") {
        params.status = historyFilterStatus;
      }

      if (historyTimePreset === "today") {
        const todayStr = new Date().toISOString().split("T")[0];
        params.startDate = todayStr;
        params.endDate = todayStr;
      } else if (historyTimePreset === "yesterday") {
        const y = new Date();
        y.setDate(y.getDate() - 1);
        const yStr = y.toISOString().split("T")[0];
        params.startDate = yStr;
        params.endDate = yStr;
      } else if (historyTimePreset === "last_week") {
        const now = new Date();
        const past7 = new Date();
        past7.setDate(past7.getDate() - 7);
        params.startDate = past7.toISOString().split("T")[0];
        params.endDate = now.toISOString().split("T")[0];
      } else if (historyTimePreset === "last_month") {
        const now = new Date();
        const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const end = new Date(now.getFullYear(), now.getMonth(), 0);
        params.startDate = start.toISOString().split("T")[0];
        params.endDate = end.toISOString().split("T")[0];
      }

      const res = await accountantApi.getLaborPaymentHistory(params);
      if (res.success && res.data) {
        setPaymentHistory(res.data || []);
      } else {
        setPaymentHistory([]);
      }
    } catch {
      setPaymentHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Fetch single payment detail modal
  const handleViewPaymentDetail = async (paymentId) => {
    setLoadingPaymentDetail(true);
    try {
      const res = await accountantApi.getLaborPaymentById(paymentId);
      if (res.success && res.data) {
        setSelectedPaymentDetail(res.data);
      } else {
        alert(res.error || "Failed to load payment detail");
      }
    } catch {
      alert("Error retrieving payment detail");
    } finally {
      setLoadingPaymentDetail(false);
    }
  };

  // Fetch complete worker details for right-side drawer
  const handleViewWorkerDetail = async (worker) => {
    setSelectedWorkerDetail({ preview: worker });
    setLoadingWorkerDetail(true);
    setWorkerDetailError("");
    try {
      const res = await accountantApi.getWorkerPaymentDetails(worker.id, {
        period: paymentPeriod,
        workerType: paymentWorkerType,
      });
      if (res.success && res.data) {
        setSelectedWorkerDetail(res.data);
      } else {
        setWorkerDetailError(res.error || "Failed to load worker details");
      }
    } catch {
      setWorkerDetailError("Error retrieving worker details");
    } finally {
      setLoadingWorkerDetail(false);
    }
  };

  // Purely dynamic worker aggregation from database attendance records
  const workerTableRows = useMemo(() => {
    if (!rawRecords || rawRecords.length === 0) {
      return [];
    }

    const grouped = new Map();

    rawRecords.forEach((r) => {
      const id = r.employeeId || r.name;
      if (!grouped.has(id)) {
        grouped.set(id, {
          id,
          name: r.name,
          code: r.code || "EMP",
          position: r.trade || r.category || "General Laborer",
          employmentType: r.employmentType || "DAILY_LABORER",
          project: r.project || "All Projects",
          dailyRate: Number(r.dailyRate || 0),
          workingDays: 0,
          workHours: 0,
          overtimeHours: 0,
          laborCost: 0,
          presentDays: 0,
          halfDays: 0,
          absentDays: 0,
          laborCostPosted: r.laborCostPosted || false,
          paymentDate: r.date || null,
        });
      }
      const w = grouped.get(id);
      if (["PRESENT", "LATE"].includes(r.status)) {
        w.workingDays += 1;
        w.presentDays += 1;
      } else if (r.status === "HALF_DAY") {
        w.workingDays += 0.5;
        w.halfDays += 1;
      } else if (r.status === "ABSENT") {
        w.absentDays += 1;
      }
      const regH = Number(r.workHours || (["PRESENT", "LATE"].includes(r.status) ? 8 : r.status === "HALF_DAY" ? 4 : 0));
      const otH = Number(r.overtimeHours || 0);
      w.workHours += regH;
      w.overtimeHours += otH;
      w.laborCost += Number(r.cost || r.totalCost || 0);
      if (r.laborCostPosted) {
        w.laborCostPosted = true;
      }
      if (!w.dailyRate && r.dailyRate) {
        w.dailyRate = Number(r.dailyRate);
      }
    });

    let list = Array.from(grouped.values()).map((w) => ({
      ...w,
      workingDays: Math.round(w.workingDays * 10) / 10,
      workHours: Math.round(w.workHours * 10) / 10,
      overtimeHours: Math.round(w.overtimeHours * 10) / 10,
      laborCost: Math.round(w.laborCost),
      dailyRate: w.dailyRate > 0 ? w.dailyRate : (w.workingDays > 0 ? Math.round(w.laborCost / w.workingDays) : 450),
    }));

    if (employmentFilter === "permanent") {
      list = list.filter((w) => {
        const t = (w.employmentType || "").toUpperCase();
        return t.includes("PERM") || t.includes("FULL_TIME") || t.includes("SALARIED");
      });
    } else if (employmentFilter === "contractual") {
      list = list.filter((w) => {
        const t = (w.employmentType || "").toUpperCase();
        return t.includes("CONT") || t.includes("SUBCONTRACTOR");
      });
    } else if (employmentFilter === "daily") {
      list = list.filter((w) => {
        const t = (w.employmentType || "").toUpperCase();
        return !t.includes("PERM") && !t.includes("FULL_TIME") && !t.includes("SALARIED") && !t.includes("CONT") && !t.includes("SUBCONTRACTOR");
      });
    }

    return list;
  }, [rawRecords, employmentFilter]);

  // Aggregate Workforce & Shift Breakdown
  const workforceBreakdown = useMemo(() => {
    let totalWorkHours = 0;
    let totalLaborCost = 0;
    let postedCost = 0;

    const uniqueEmployees = new Map();

    (rawRecords || []).forEach((r) => {
      const id = r.employeeId || r.name;
      if (!uniqueEmployees.has(id)) {
        uniqueEmployees.set(id, {
          id,
          employmentType: (r.employmentType || "DAILY_LABORER").toUpperCase(),
        });
      }
      const regH = Number(r.workHours || (["PRESENT", "LATE"].includes(r.status) ? 8 : r.status === "HALF_DAY" ? 4 : 0));
      const otH = Number(r.overtimeHours || 0);
      totalWorkHours += (regH + otH);
      const c = Number(r.cost || r.totalCost || 0);
      totalLaborCost += c;
      if (r.laborCostPosted) {
        postedCost += c;
      }
    });

    let permanentWorkersFromRec = 0;
    let contractWorkersFromRec = 0;
    let dailyWorkersFromRec = 0;

    uniqueEmployees.forEach((emp) => {
      const t = emp.employmentType;
      if (t.includes("PERM") || t.includes("FULL_TIME") || t.includes("SALARIED")) {
        permanentWorkersFromRec++;
      } else if (t.includes("CONT") || t.includes("SUBCONTRACTOR")) {
        contractWorkersFromRec++;
      } else {
        dailyWorkersFromRec++;
      }
    });

    const totalWorkers = activeWorkforceCounts?.totalWorkers !== undefined
      ? activeWorkforceCounts.totalWorkers
      : uniqueEmployees.size;

    const permanentWorkers = activeWorkforceCounts?.permanentWorkers !== undefined
      ? activeWorkforceCounts.permanentWorkers
      : permanentWorkersFromRec;

    const contractWorkers = activeWorkforceCounts?.contractWorkers !== undefined
      ? activeWorkforceCounts.contractWorkers
      : contractWorkersFromRec;

    const dailyWorkers = activeWorkforceCounts?.dailyWorkers !== undefined
      ? activeWorkforceCounts.dailyWorkers
      : dailyWorkersFromRec;

    return {
      totalWorkers,
      permanentWorkers,
      contractWorkers,
      dailyWorkers,
      totalWorkHours: Math.round(totalWorkHours * 10) / 10,
      totalLaborCost: Math.round(totalLaborCost),
      postedCost: Math.round(postedCost),
      unpostedCost: Math.max(0, Math.round(totalLaborCost - postedCost)),
    };
  }, [rawRecords, activeWorkforceCounts]);

  // Financial KPI Calculations
  const laborCostAccrued = workforceBreakdown.totalLaborCost;
  // Paid labor cost: sum of payments recorded in paymentHistory + postedCost
  const historyPaidSum = useMemo(() => {
    return paymentHistory.reduce((s, p) => s + Number(p.totalPaid || p.amount || 0), 0);
  }, [paymentHistory]);

  const laborCostPaid = Math.max(workforceBreakdown.postedCost, historyPaidSum);
  const outstandingLaborCost = Math.max(0, laborCostAccrued - laborCostPaid);

  const totalWorkers = workforceBreakdown.totalWorkers;
  const totalWorkingDays = workerTableRows.reduce((sum, w) => sum + Number(w.workingDays || 0), 0);

  // Attendance Breakdown for Donut Chart
  const attendanceBreakdown = useMemo(() => {
    if (!rawRecords || rawRecords.length === 0) {
      return { present: 0, absent: 0, halfDay: 0, presentPct: 0, absentPct: 0, halfDayPct: 0, total: 0 };
    }
    let present = 0;
    let absent = 0;
    let halfDay = 0;

    rawRecords.forEach((r) => {
      if (["PRESENT", "LATE"].includes(r.status)) present++;
      else if (r.status === "HALF_DAY") halfDay++;
      else if (r.status === "ABSENT") absent++;
    });

    const total = rawRecords.length;
    return {
      present,
      absent,
      halfDay,
      presentPct: total > 0 ? Math.round((present / total) * 100) : 0,
      absentPct: total > 0 ? Math.round((absent / total) * 100) : 0,
      halfDayPct: total > 0 ? Math.round((halfDay / total) * 100) : 0,
      total,
    };
  }, [rawRecords]);

  // Budget Allocation for Selected Project
  const selectedProjObj = projects.find((p) => p.id === selectedProject);

  const projectPlannedBudget = useMemo(() => {
    if (selectedProject !== "all" && selectedProjObj) {
      return Number(selectedProjObj.budget || selectedProjObj.allocatedBudget || 0);
    }
    return projects.reduce((sum, p) => sum + Number(p.budget || p.allocatedBudget || 0), 0);
  }, [projects, selectedProject, selectedProjObj]);

  const budgetUtilPercent =
    projectPlannedBudget > 0
      ? Math.min(100, Math.round((laborCostAccrued / projectPlannedBudget) * 1000) / 10)
      : 0;
  const budgetRemainingPercent = Math.max(0, Math.round((100 - budgetUtilPercent) * 10) / 10);

  // ==========================================
  // Worker Payment Selection & Handlers
  // ==========================================
  const filteredPaymentWorkers = useMemo(() => {
    let list = paymentWorkers;
    if (staffFilter === "system") {
      list = list.filter((w) => w.isSystemUser);
    } else if (staffFilter === "field") {
      list = list.filter((w) => !w.isSystemUser);
    }
    if (!paymentSearch || paymentSearch.trim() === "") {
      return list;
    }
    const q = paymentSearch.trim().toLowerCase();
    return list.filter(
      (w) =>
        (w.fullName || "").toLowerCase().includes(q) ||
        (w.employeeCode || "").toLowerCase().includes(q) ||
        (w.trade || "").toLowerCase().includes(q) ||
        (w.systemRole || "").toLowerCase().includes(q)
    );
  }, [paymentWorkers, paymentSearch, staffFilter]);

  const totalWorkerPages = Math.max(1, Math.ceil(filteredPaymentWorkers.length / WORKERS_PER_PAGE));
  const safeWorkerPage = Math.min(workerPage, totalWorkerPages);
  const paginatedPaymentWorkers = useMemo(() => {
    const start = (safeWorkerPage - 1) * WORKERS_PER_PAGE;
    return filteredPaymentWorkers.slice(start, start + WORKERS_PER_PAGE);
  }, [filteredPaymentWorkers, safeWorkerPage]);

  const totalHistoryPages = Math.max(1, Math.ceil(paymentHistory.length / HISTORY_PER_PAGE));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const paginatedHistory = useMemo(() => {
    const start = (safeHistoryPage - 1) * HISTORY_PER_PAGE;
    return paymentHistory.slice(start, start + HISTORY_PER_PAGE);
  }, [paymentHistory, safeHistoryPage]);

  const selectedWorkersList = useMemo(() => {
    return paymentWorkers.filter((w) => selectedWorkerIds.has(w.id));
  }, [paymentWorkers, selectedWorkerIds]);

  const selectedWorkersTotals = useMemo(() => {
    let gross = 0;
    let paye = 0;
    let empPension = 0;
    let employerPension = 0;
    let otherDeductions = 0;
    let totalDeductions = 0;
    let net = 0;

    selectedWorkersList.forEach((w) => {
      gross += Number(w.grossAmount || 0);
      paye += Number(w.payeTax || 0);
      empPension += Number(w.employeePension || 0);
      employerPension += Number(w.employerPension || 0);
      otherDeductions += Number(w.otherDeductions || 0);
      totalDeductions += Number(w.totalDeductions || 0);
      net += Number(w.netPayable || 0);
    });

    return {
      count: selectedWorkersList.length,
      gross: Math.round(gross * 100) / 100,
      paye: Math.round(paye * 100) / 100,
      empPension: Math.round(empPension * 100) / 100,
      employerPension: Math.round(employerPension * 100) / 100,
      otherDeductions: Math.round(otherDeductions * 100) / 100,
      totalDeductions: Math.round(totalDeductions * 100) / 100,
      net: Math.round(net * 100) / 100,
    };
  }, [selectedWorkersList]);

  const handleToggleSelectWorker = (id) => {
    setSelectedWorkerIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleToggleSelectAllWorkers = () => {
    const selectableWorkers = filteredPaymentWorkers.filter((w) => w.paymentStatus !== "PAID" && !w.isLocked);
    if (selectedWorkerIds.size >= selectableWorkers.length && selectableWorkers.length > 0) {
      setSelectedWorkerIds(new Set());
    } else {
      setSelectedWorkerIds(new Set(selectableWorkers.map((w) => w.id)));
    }
  };

  const handleOpenRecordModal = (prefilledWorker = null) => {
    if (prefilledWorker && (prefilledWorker.paymentStatus === "PAID" || prefilledWorker.isLocked)) {
      alert(
        `Worker "${prefilledWorker.fullName}" has already received payment (Cooldown active: next payout in ${
          prefilledWorker.cooldownDays || (paymentWorkerType === "PERMANENT" ? 30 : 7)
        } days).`
      );
      return;
    }

    const defaultProjId =
      selectedProject !== "all"
        ? selectedProject
        : prefilledWorker?.projectId || selectedWorkersList[0]?.projectId || projects[0]?.id || "";
    if (prefilledWorker) {
      setSelectedWorkerIds(new Set([prefilledWorker.id]));
      setPaymentForm({
        projectId: defaultProjId,
        paymentDate: new Date().toISOString().split("T")[0],
        paymentMethod: "CASH",
        referenceNumber: `PV-${prefilledWorker.employeeCode || "PAY"}-${Date.now().toString().slice(-4)}`,
        notes: `Disbursement for ${prefilledWorker.fullName}`,
        disbursedAmount: String(prefilledWorker.netPayable),
      });
    } else {
      const eligibleSelected = selectedWorkersList.filter((w) => w.paymentStatus !== "PAID" && !w.isLocked);
      if (eligibleSelected.length === 0) {
        alert("Please select at least one eligible worker who has not already been paid for this period.");
        return;
      }
      setPaymentForm({
        projectId: defaultProjId,
        paymentDate: new Date().toISOString().split("T")[0],
        paymentMethod: "CASH",
        referenceNumber: `PV-${paymentWorkerType.slice(0, 3)}-${Date.now().toString().slice(-4)}`,
        notes: `${paymentWorkerType} worker disbursement (${selectedWorkersList.length} workers)`,
        disbursedAmount: String(selectedWorkersTotals.net),
      });
    }
    setConfirmOfflineHandled(true);
    setShowPrepareModal(false);
    setShowRecordModal(true);
  };

  const handleConfirmDisbursement = async () => {
    if (selectedWorkersList.length === 0) {
      alert("No workers selected for payment.");
      return;
    }

    const targetProjId =
      paymentForm.projectId ||
      (selectedProject !== "all" ? selectedProject : selectedWorkersList[0]?.projectId || projects[0]?.id);
    if (!targetProjId) {
      alert("Please select a specific project for this payment.");
      return;
    }

    if (!paymentForm.paymentDate) {
      alert("Please select an actual payment date.");
      return;
    }

    setRecordingPayment(true);
    try {
      const items = selectedWorkersList.map((w) => ({
        employeeId: w.id,
        employeeCode: w.employeeCode,
        workerName: w.fullName,
        trade: w.trade,
        workingDays: w.workingDays,
        workHours: w.workHours,
        rate: w.rate,
        grossAmount: w.grossAmount,
        payeTax: w.payeTax,
        employeePension: w.employeePension,
        employerPension: w.employerPension,
        otherDeductions: w.otherDeductions,
        totalDeductions: w.totalDeductions,
        netAmount: w.netPayable,
        paidAmount: Number(paymentForm.disbursedAmount || w.netPayable) / selectedWorkersList.length,
      }));

      const payload = {
        projectId: targetProjId,
        workerType: paymentWorkerType,
        periodType: paymentWorkerType === "PERMANENT" ? "MONTHLY" : paymentWorkerType === "DAILY" ? "WEEKLY" : "COMPLETION",
        periodLabel: paymentPeriod,
        paymentDate: paymentForm.paymentDate,
        paymentMethod: paymentForm.paymentMethod,
        referenceNumber: paymentForm.referenceNumber,
        notes: paymentForm.notes,
        items,
      };

      const res = await accountantApi.confirmLaborPayment(payload);
      if (res.success) {
        setToastMsg(`✓ Labor payment confirmed! Created project expense under ref: ${res.data?.referenceNumber || "EXP"}`);
        setTimeout(() => setToastMsg(""), 5000);
        setShowRecordModal(false);
        // Refresh all data
        fetchEligiblePaymentWorkers();
        fetchPaymentHistory();
        fetchLaborData();
        loadProjects();
      } else {
        alert(res.error || "Failed to record payment");
      }
    } catch {
      alert("An unexpected error occurred while confirming payment.");
    } finally {
      setRecordingPayment(false);
    }
  };

  // ========================================================
  // Three Labor Payment CSV Export Handlers (Prompt Requirements)
  // 1. Permanent Workers – Monthly Payment CSV (15 columns)
  // 2. Daily Workers – Weekly Payment CSV (15 columns)
  // 3. Contractual Workers – Milestone Payment CSV (13 columns)
  // ========================================================
  const handleExportCategoryCSV = async (type = paymentWorkerType) => {
    setShowPaymentExportMenu(false);
    setExportingCategory(type);
    try {
      const params = {
        workerType: type,
        period: paymentPeriod,
      };
      if (selectedProject && selectedProject !== "all") {
        params.projectId = selectedProject;
      }
      if (paymentSearch && paymentSearch.trim() !== "") {
        params.search = paymentSearch.trim();
      }
      if (staffFilter && staffFilter !== "all") {
        params.staffFilter = staffFilter;
      }

      const safePeriod = (paymentPeriod || "").replace(/[^a-zA-Z0-9_\-\.]/g, "_");
      const projObj = projects.find((p) => p.id === selectedProject);
      const safeProj = (projObj?.projectName || "Project").replace(/[^a-zA-Z0-9_\-\.]/g, "_");

      let defaultFilename = "";
      if (type === "PERMANENT") {
        defaultFilename = `Permanent_Worker_Payments_${safePeriod || "2026-11"}.csv`;
      } else if (type === "DAILY") {
        defaultFilename = `Daily_Worker_Payments_${safePeriod || "Weekly"}.csv`;
      } else {
        defaultFilename = `Contractual_Worker_Payments_${safeProj}_${safePeriod || "Milestone"}.csv`;
      }


      let csvText = "";
      let filename = defaultFilename;

      // 1. Try Backend CSV Export Endpoint
      try {
        let res;
        if (type === "PERMANENT") {
          res = await accountantApi.exportPermanentWorkersCSV(params);
        } else if (type === "DAILY") {
          res = await accountantApi.exportDailyWorkersCSV(params);
        } else {
          res = await accountantApi.exportContractualWorkersCSV(params);
        }

        if (res && res.success && res.data) {
          const disp = res.headers?.["content-disposition"] || res.headers?.get?.("content-disposition");
          if (disp && disp.includes("filename=")) {
            const match = disp.match(/filename="?([^"]+)"?/);
            if (match && match[1]) filename = match[1];
          }
          csvText = await (res.data instanceof Blob ? res.data.text() : Promise.resolve(res.data));
        }
      } catch {
        // Fall through to client-side fallback
      }

      // 2. Client-side Fallback Generator (decimal-safe & exact columns)
      if (!csvText || csvText.length < 10) {
        let sourceWorkers = [];
        if (paymentWorkerType === type && filteredPaymentWorkers.length > 0) {
          sourceWorkers = selectedWorkersList.length > 0 ? selectedWorkersList : filteredPaymentWorkers;
        } else {
          const fetchRes = await accountantApi.getEligibleLaborPaymentWorkers(params);
          sourceWorkers = fetchRes?.data?.workers || [];
          if (paymentSearch && paymentSearch.trim() !== "") {
            const q = paymentSearch.trim().toLowerCase();
            sourceWorkers = sourceWorkers.filter(
              (w) =>
                (w.fullName || "").toLowerCase().includes(q) ||
                (w.employeeCode || "").toLowerCase().includes(q) ||
                (w.trade || "").toLowerCase().includes(q)
            );
          }
        }

        if (sourceWorkers.length === 0) {
          alert(`No ${type.toLowerCase()} workers found matching the selected project and period.`);
          return;
        }

        const esc = (val) => {
          if (val === null || val === undefined) return '""';
          const str = String(val).replace(/"/g, '""');
          return `"${str}"`;
        };

        const num = (val) => {
          if (val === null || val === undefined || isNaN(val)) return "0.00";
          return Number(val).toFixed(2);
        };

        let headers = [];
        let rows = [];

        if (type === "PERMANENT") {
          // Exact 15 columns for Permanent Workers
          headers = [
            "Payment ID",
            "Worker ID",
            "Worker Name",
            "Project Name",
            "Position",
            "Payment Month",
            "Basic Salary",
            "Attendance Days",
            "Gross Salary",
            "PAYE Tax",
            "Employee Pension",
            "Other Deductions",
            "Employer Pension",
            "Net Payable",
            "Payment Status",
          ];
          rows = sourceWorkers.map((w) => [
            esc(w.paymentId || (w.employeeCode ? `PAY-PERM-${w.employeeCode}` : "PAY-PERM")),
            esc(w.employeeCode || "EMP"),
            esc(w.fullName || "Worker"),
            esc(w.projectName || projObj?.projectName || "Construction Project"),
            esc(w.position || w.systemRole || w.trade || "Staff"),
            esc(w.periodLabel || paymentPeriod),
            num(w.basicSalary || w.rate || 0),
            w.attendanceDays !== undefined ? w.attendanceDays : (w.workingDays || 26),
            num(w.grossAmount || 0),
            num(w.payeTax || 0),
            num(w.employeePension || 0),
            num(w.otherDeductions || 0),
            num(w.employerPension || 0),
            num(w.netPayable || 0),
            esc(w.paymentStatus || "PENDING"),
          ]);
        } else if (type === "DAILY") {
          // Exact 15 columns for Daily Workers
          headers = [
            "Payment ID",
            "Worker ID",
            "Worker Name",
            "Project Name",
            "Trade",
            "Payment Week",
            "Daily Rate",
            "Approved Working Days",
            "Regular Wages",
            "Overtime Hours",
            "Overtime Amount",
            "Gross Amount",
            "Applicable Deductions",
            "Net Payable",
            "Payment Status",
          ];
          rows = sourceWorkers.map((w) => {
            const dRate = Number(w.dailyRate || w.rate || 0);
            const aDays = Number(w.approvedWorkingDays !== undefined ? w.approvedWorkingDays : (w.workingDays || 0));
            const regWages = Number(w.regularWages !== undefined ? w.regularWages : Math.round(dRate * aDays * 100) / 100);
            const otHours = Number(w.overtimeHours || 0);
            const otAmt = Number(w.overtimeAmount !== undefined ? w.overtimeAmount : Math.round(otHours * (dRate / 8) * 1.5 * 100) / 100);
            const gross = Number(w.grossAmount || (regWages + otAmt));
            const deds = Number(w.otherDeductions || w.totalDeductions || 0);
            const net = Number(w.netPayable || Math.max(0, gross - deds));
            return [
              esc(w.paymentId || (w.employeeCode ? `PAY-DAI-${w.employeeCode}` : "PAY-DAI")),
              esc(w.employeeCode || "EMP"),
              esc(w.fullName || "Worker"),
              esc(w.projectName || projObj?.projectName || "Construction Project"),
              esc(w.trade || "Daily Laborer"),
              esc(w.periodLabel || paymentPeriod),
              num(dRate),
              aDays,
              num(regWages),
              otHours,
              num(otAmt),
              num(gross),
              num(deds),
              num(net),
              esc(w.paymentStatus || "PENDING"),
            ];
          });
        } else {
          // Exact 13 columns for Contractual Workers
          headers = [
            "Payment ID",
            "Contractor ID",
            "Contractor Name",
            "Project Name",
            "Contract ID",
            "Milestone Name",
            "Contract Amount",
            "Retention Amount",
            "Withholding Tax",
            "Other Deductions",
            "Net Payable",
            "Approval Status",
            "Payment Status",
          ];
          rows = sourceWorkers.map((w) => {
            const cntAmt = Number(w.contractAmount || w.grossAmount || w.monthlySalary || 15000);
            const retAmt = Number(w.retentionAmount !== undefined ? w.retentionAmount : Math.round(cntAmt * 0.05 * 100) / 100);
            const whTax = Number(w.withholdingTax !== undefined ? w.withholdingTax : Math.round(cntAmt * 0.02 * 100) / 100);
            const otherD = Number(w.otherDeductions || 0);
            const net = Number(w.netPayable !== undefined ? w.netPayable : Math.max(0, cntAmt - retAmt - whTax - otherD));
            return [
              esc(w.paymentId || (w.employeeCode ? `PAY-CON-${w.employeeCode}` : "PAY-CON")),
              esc(w.employeeCode || "CTR"),
              esc(w.fullName || "Contractor"),
              esc(w.projectName || projObj?.projectName || "Construction Project"),
              esc(w.contractId || `CNT-${w.employeeCode || "CTR"}`),
              esc(w.milestoneName || "Milestone Completion Phase"),
              num(cntAmt),
              num(retAmt),
              num(whTax),
              num(otherD),
              num(net),
              esc(w.approvalStatus || "APPROVED"),
              esc(w.paymentStatus || "PENDING"),
            ];
          });
        }

        csvText = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
      }

      // Download file to accountant machine
      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const categoryLabel =
        type === "PERMANENT" ? "Permanent Workers" : type === "DAILY" ? "Daily Workers" : "Contractual Workers";
      setToastMsg(`✓ Successfully downloaded ${categoryLabel} CSV: ${filename}`);
      setTimeout(() => setToastMsg(""), 6000);
    } catch {
      alert(`An error occurred while exporting ${type} CSV.`);
    } finally {
      setExportingCategory("");
    }
  };

  const handleExportTabPaymentCSV = () => {
    handleExportCategoryCSV(paymentWorkerType);
  };

  // ==========================================
  // Dual CSV Export Handlers (Section 6)
  // ==========================================
  const handleExportAttendanceCSV = () => {
    if (!rawRecords || rawRecords.length === 0) {
      alert("No attendance records available to export.");
      return;
    }
    const headers = [
      "Worker ID / Code",
      "Worker Full Name",
      "Trade / Role",
      "Worker Type",
      "Project Name",
      "Project Site",
      "Attendance Date",
      "Attendance Status",
      "Regular Hours",
      "Overtime Hours",
      "Daily Rate (ETB)",
      "Calculated Cost (ETB)",
      "Approved By / Supervisor",
    ];

    const rows = rawRecords.map((r) => [
      `"${r.code || "EMP"}"`,
      `"${(r.name || "Worker").replace(/"/g, '""')}"`,
      `"${(r.trade || "Laborer").replace(/"/g, '""')}"`,
      `"${(r.employmentType || "DAILY").replace("_", " ")}"`,
      `"${(r.project || "Project").replace(/"/g, '""')}"`,
      `"${(r.site || r.project || "Main Site").replace(/"/g, '""')}"`,
      `"${r.date || ""}"`,
      `"${r.status || "PRESENT"}"`,
      Number(r.workHours || 8),
      Number(r.overtimeHours || 0),
      Number(r.dailyRate || 0),
      Number(r.cost || r.totalCost || 0),
      `"${(r.supervisor || "Site Supervisor").replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Worker_Attendance_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPaymentCSV = () => {
    if (!paymentHistory || paymentHistory.length === 0) {
      alert("No payment history records found to export.");
      return;
    }
    const headers = [
      "Payment Voucher / Ref",
      "Payment Number",
      "Project Code",
      "Project Name",
      "Worker ID / Code",
      "Worker Full Name",
      "Trade / Role",
      "Worker Type",
      "Payment Period",
      "Days Worked",
      "Hours Worked",
      "Daily Rate / Base Wage (ETB)",
      "Gross Amount (ETB)",
      "PAYE Tax (ETB)",
      "Employee Pension 7% (ETB)",
      "Employer Pension 11% (ETB)",
      "Other Deductions (ETB)",
      "Total Deductions (ETB)",
      "Net Amount (ETB)",
      "Paid Amount (ETB)",
      "Remaining Balance (ETB)",
      "Payment Date",
      "Payment Method",
      "Payment Status",
      "Recorded By",
    ];

    const rows = [];
    paymentHistory.forEach((p) => {
      const proj = projects.find((prj) => prj.id === p.projectId);
      const projCode = p.projectCode || proj?.projectCode || "-";
      const projName = p.projectName || proj?.projectName || "Construction Project";
      const pDate = p.paymentDate ? new Date(p.paymentDate).toISOString().split("T")[0] : "-";
      const pMethod = p.paymentMethod || "CASH";
      const recordedBy = p.recordedByName || "Accountant";

      if (p.items && p.items.length > 0) {
        p.items.forEach((item) => {
          rows.push([
            `"${p.referenceNumber || item.referenceNumber || "-"}"`,
            `"${p.paymentNumber || p.id}"`,
            `"${item.projectCode || projCode}"`,
            `"${(item.projectName || projName).replace(/"/g, '""')}"`,
            `"${item.employeeCode || "EMP"}"`,
            `"${(item.workerName || "Worker").replace(/"/g, '""')}"`,
            `"${(item.trade || "Laborer").replace(/"/g, '""')}"`,
            `"${item.workerType || p.workerType || "LABOR"}"`,
            `"${item.periodLabel || p.periodLabel || "-"}"`,
            Number(item.workingDays || 0),
            Number(item.workHours || 0),
            Number(item.rate || 0),
            Number(item.grossAmount || 0),
            Number(item.payeTax || 0),
            Number(item.employeePension || 0),
            Number(item.employerPension || 0),
            Number(item.otherDeductions || 0),
            Number(item.totalDeductions || 0),
            Number(item.netAmount || 0),
            Number(item.paidAmount || item.netAmount || 0),
            Number(item.remainingBalance || 0),
            `"${pDate}"`,
            `"${pMethod}"`,
            `"${item.status || p.status || "PAID"}"`,
            `"${recordedBy.replace(/"/g, '""')}"`,
          ]);
        });
      } else {
        rows.push([
          `"${p.referenceNumber || "-"}"`,
          `"${p.paymentNumber || p.id}"`,
          `"${projCode}"`,
          `"${projName.replace(/"/g, '""')}"`,
          `"ALL-BATCH"`,
          `"${p.workerCount ? `${p.workerCount} Workers (Batch)` : "Workforce Batch"}"`,
          `"Multiple Trades"`,
          `"${p.workerType || "LABOR"}"`,
          `"${p.periodLabel || "-"}"`,
          "-",
          "-",
          "-",
          Number(p.totalGross || 0),
          Number(p.totalPaye || 0),
          Number(p.totalEmployeePension || 0),
          Number(p.totalOtherDeductions || 0),
          Number(p.totalEmployerPension || 0),
          (Number(p.totalPaye || 0) + Number(p.totalEmployeePension || 0) + Number(p.totalOtherDeductions || 0)),
          Number(p.totalNet || 0),
          Number(p.totalPaid || p.amount || p.totalNet || 0),
          Number(p.remainingBalance || 0),
          `"${pDate}"`,
          `"${pMethod}"`,
          `"${p.status || "PAID"}"`,
          `"${recordedBy.replace(/"/g, '""')}"`,
        ]);
      }
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Labor_Payment_History_Detailed_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-sm sm:text-base font-bold flex items-center justify-between shadow-xs animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button onClick={() => setToastMsg("")} className="text-sm hover:underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-base flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchLaborData} className="underline font-bold text-sm cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* 1. Top Navigation & Section Switcher (Matching Images 1, 3, 4) */}
      <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
        {/* Left: Tab Switcher (Today with live badge & History) - Matching Image 1 */}
        <div
          className={`p-1 rounded-full border flex items-center gap-1 w-fit ${
            isDark ? "bg-[#0a1628] border-slate-800" : "bg-white border-slate-200 shadow-2xs"
          }`}
        >
          <button
            type="button"
            onClick={() => setActiveTab("today")}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "today"
                ? "bg-[#2563eb] text-white shadow-md shadow-blue-600/25 font-bold"
                : isDark
                ? "text-slate-400 hover:text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Today</span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-bold ml-0.5 ${
                activeTab === "today"
                  ? "bg-blue-700/80 text-white"
                  : isDark
                  ? "bg-slate-800 text-slate-300"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {todayRecordCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold transition-all cursor-pointer ${
              activeTab === "history"
                ? "bg-[#2daebf] text-white shadow-md shadow-cyan-600/25 font-bold"
                : isDark
                ? "text-slate-400 hover:text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>History</span>
          </button>
        </div>

        {/* Right: Project Selector (Matching Image 3) */}
        <div className="flex items-center gap-2.5">
          {/* Project Pill Dropdown */}
          <div className="relative">
            <Building className="absolute left-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              className={`pl-9 pr-8 py-2 rounded-full border text-sm font-bold outline-none appearance-none transition cursor-pointer ${
                isDark
                  ? "bg-[#0d1c33] border-slate-700 text-slate-100 focus:border-blue-500"
                  : "bg-white border-slate-200 text-slate-800 focus:border-blue-500 shadow-2xs"
              }`}
            >
              <option value="all">🏢 All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  🏢 {p.projectName || p.name}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* ── Secondary Filter Bar for History (Matching Image 2) ── */}
      {activeTab === "history" && (
        <div
          className={`p-2.5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-1 duration-150 ${
            isDark ? "bg-[#0a1628]/90 border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"
          }`}
        >
          {/* Preset Buttons matching Image 2 */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-full border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
            {[
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "7days", label: "Last 7 Days" },
              { id: "30days", label: "Last 30 Days" },
              { id: "custom", label: "Custom Range" },
            ].map((p) => {
              const isSelected = historyPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePresetChange(p.id)}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-bold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#4338ca] text-white shadow-xs"
                      : isDark
                      ? "text-slate-400 hover:text-white hover:bg-slate-800/60"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          {/* Date Range Inputs matching Image 2 */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={historyStartDate}
              onChange={(e) => {
                setHistoryStartDate(e.target.value);
                setHistoryPreset("custom");
              }}
              className={`px-3.5 py-1.5 rounded-full border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900 shadow-2xs"
              }`}
            />
            <span className="text-sm text-slate-400 font-bold">to</span>
            <input
              type="date"
              value={historyEndDate}
              onChange={(e) => {
                setHistoryEndDate(e.target.value);
                setHistoryPreset("custom");
              }}
              className={`px-3.5 py-1.5 rounded-full border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                isDark ? "bg-slate-800/80 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900 shadow-2xs"
              }`}
            />
          </div>
        </div>
      )}

      {/* 2. Summary Metric Cards - Compact Financial KPIs */}
      <div className="space-y-3">
        {/* Workforce Breakdown */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Card 1: Total Workers */}
          <button
            type="button"
            onClick={() => setEmploymentFilter("all")}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              employmentFilter === "all"
                ? "ring-2 ring-blue-500 border-blue-500 bg-blue-50/60 dark:bg-blue-950/40"
                : isDark
                ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
                : "bg-white border-slate-200/90 hover:border-slate-300 shadow-2xs"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Workers
              </span>
              <Users className="h-4 w-4 text-blue-500 shrink-0" />
            </div>
            <p className="text-3xl font-black text-slate-900 dark:text-white mt-1 font-mono tracking-tight">
              {workforceBreakdown.totalWorkers}
            </p>
          </button>

          {/* Card 2: Permanent Workers */}
          <button
            type="button"
            onClick={() => setEmploymentFilter(employmentFilter === "permanent" ? "all" : "permanent")}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              employmentFilter === "permanent"
                ? "ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40"
                : isDark
                ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
                : "bg-white border-slate-200/90 hover:border-slate-300 shadow-2xs"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Permanent
              </span>
              <UserCheck className="h-4 w-4 text-emerald-500 shrink-0" />
            </div>
            <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono tracking-tight">
              {workforceBreakdown.permanentWorkers}
            </p>
          </button>

          {/* Card 3: Contractual Workers */}
          <button
            type="button"
            onClick={() => setEmploymentFilter(employmentFilter === "contractual" ? "all" : "contractual")}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              employmentFilter === "contractual"
                ? "ring-2 ring-purple-500 border-purple-500 bg-purple-50/60 dark:bg-purple-950/40"
                : isDark
                ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
                : "bg-white border-slate-200/90 hover:border-slate-300 shadow-2xs"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                Contractual
              </span>
              <Briefcase className="h-4 w-4 text-purple-500 shrink-0" />
            </div>
            <p className="text-3xl font-black text-purple-600 dark:text-purple-400 mt-1 font-mono tracking-tight">
              {workforceBreakdown.contractWorkers}
            </p>
          </button>

          {/* Card 4: Daily Workers */}
          <button
            type="button"
            onClick={() => setEmploymentFilter(employmentFilter === "daily" ? "all" : "daily")}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
              employmentFilter === "daily"
                ? "ring-2 ring-amber-500 border-amber-500 bg-amber-50/60 dark:bg-amber-950/40"
                : isDark
                ? "bg-[#0b172d] border-slate-800 hover:border-slate-700"
                : "bg-white border-slate-200/90 hover:border-slate-300 shadow-2xs"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Daily Workers
              </span>
              <HardHat className="h-4 w-4 text-amber-500 shrink-0" />
            </div>
            <p className="text-3xl font-black text-amber-600 dark:text-amber-400 mt-1 font-mono tracking-tight">
              {workforceBreakdown.dailyWorkers}
            </p>
          </button>
        </div>

        {/* Labor Hours & Financial Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Card 5: Total Work Hours */}
          <div className={`p-3.5 rounded-xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                Total Hours
              </span>
              <Clock className="h-4 w-4 text-cyan-500 shrink-0" />
            </div>
            <p className="text-3xl font-black text-cyan-600 dark:text-cyan-400 mt-1 font-mono tracking-tight">
              {workforceBreakdown.totalWorkHours} <span className="text-sm font-bold text-slate-400">hrs</span>
            </p>
          </div>

          {/* Card 6: Total Labor Cost */}
          <div className={`p-3.5 rounded-xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                Total Labor Cost
              </span>
              <Calculator className="h-4 w-4 text-blue-500 shrink-0" />
            </div>
            <p className="text-3xl font-black text-blue-600 dark:text-blue-400 mt-1 font-mono tracking-tight truncate">
              {laborCostAccrued.toLocaleString()} <span className="text-sm font-bold text-slate-400">ETB</span>
            </p>
          </div>

          {/* Card 7: Paid Labor Cost */}
          <div className={`p-3.5 rounded-xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Paid Cost
              </span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            </div>
            <p className="text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono tracking-tight truncate">
              {laborCostPaid.toLocaleString()} <span className="text-sm font-bold text-slate-400">ETB</span>
            </p>
          </div>

          {/* Card 8: Outstanding Balance */}
          <div className={`p-3.5 rounded-xl border ${isDark ? "bg-[#0b172d] border-slate-800" : "bg-white border-slate-200/90 shadow-2xs"}`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                Outstanding
              </span>
              <CreditCard className="h-4 w-4 text-rose-500 shrink-0" />
            </div>
            <p className="text-3xl font-black text-rose-600 dark:text-rose-400 mt-1 font-mono tracking-tight truncate">
              {outstandingLaborCost.toLocaleString()} <span className="text-sm font-bold text-slate-400">ETB</span>
            </p>
          </div>
        </div>
      </div>



      {/* ========================================================
          4. WORKER PAYMENT MANAGEMENT SECTION (Section 3)
          ======================================================== */}
      <div
        className={`w-full p-5 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        } space-y-4`}
      >
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Worker Payment Management
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={selectedWorkersList.length === 0}
              onClick={() => setShowPrepareModal(true)}
              className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="h-4 w-4 text-slate-400" />
              <span>Prepare Payment ({selectedWorkersList.length})</span>
            </button>

            <button
              type="button"
              disabled={selectedWorkersList.length === 0}
              onClick={() => handleOpenRecordModal()}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-xs disabled:opacity-50 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <DollarSign className="h-4 w-4" />
              <span>Record Payment</span>
            </button>
          </div>
        </div>

        {/* Category Tabs + Active CSV Export */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "PERMANENT", label: "Permanent", icon: UserCheck },
              { id: "DAILY", label: "Daily", icon: HardHat },
              { id: "CONTRACTUAL", label: "Contractual", icon: Briefcase },
            ].map((tab) => {
              const isSelected = paymentWorkerType === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPaymentWorkerType(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-xs"
                      : isDark
                      ? "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => handleExportCategoryCSV(paymentWorkerType)}
            disabled={exportingCategory !== ""}
            className={`px-3 py-1.5 rounded-xl border text-sm font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
              paymentWorkerType === "PERMANENT"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20"
                : paymentWorkerType === "DAILY"
                ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20"
                : "border-purple-500/40 bg-purple-500/10 text-purple-700 dark:text-purple-400 hover:bg-purple-500/20"
            }`}
          >
            <Download className={`h-3.5 w-3.5 ${exportingCategory === paymentWorkerType ? "animate-spin" : ""}`} />
            <span>
              {exportingCategory === paymentWorkerType
                ? "Exporting..."
                : paymentWorkerType === "PERMANENT"
                ? "Export Permanent CSV"
                : paymentWorkerType === "DAILY"
                ? "Export Daily CSV"
                : "Export Contractual CSV"}
            </span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap flex-1">
            <div className="relative min-w-[200px] max-w-xs flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={paymentSearch}
                onChange={(e) => setPaymentSearch(e.target.value)}
                placeholder="Search worker name, ID, role..."
                className={`w-full pl-9 pr-3 py-1.5 rounded-xl border text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-slate-50 border-slate-200 text-slate-800"
                }`}
              />
            </div>

            <input
              type={paymentWorkerType === "PERMANENT" ? "month" : "text"}
              value={paymentPeriod}
              onChange={(e) => setPaymentPeriod(e.target.value)}
              placeholder={paymentWorkerType === "DAILY" ? "YYYY-MM-DD,YYYY-MM-DD" : "YYYY-MM"}
              className={`px-2.5 py-1.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
              title="Payment period"
            />

            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className={`px-3 py-1.5 rounded-xl border text-sm font-bold focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                isDark ? "bg-[#0a1628] border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Workforce</option>
              <option value="field">Site / Field Workers</option>
              <option value="system">Engineers & Office Staff</option>
            </select>
          </div>

          <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {filteredPaymentWorkers.length} workers
          </span>
        </div>

        {/* Worker Payment List Table (6 workers per page, single-line rows) */}
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr
                className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                  isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"
                }`}
              >
                <th className="py-2.5 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={
                      filteredPaymentWorkers.filter((w) => w.paymentStatus !== "PAID" && !w.isLocked).length > 0 &&
                      selectedWorkerIds.size === filteredPaymentWorkers.filter((w) => w.paymentStatus !== "PAID" && !w.isLocked).length
                    }
                    onChange={handleToggleSelectAllWorkers}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </th>
                <th className="py-2.5 px-3">Worker Name</th>
                <th className="py-2.5 px-3">Worker Type</th>
                <th className="py-2.5 px-3">Project / Site</th>
                <th className="py-2.5 px-3 text-center">Attendance</th>
                <th className="py-2.5 px-3 text-right">
                  {paymentWorkerType === "PERMANENT"
                    ? "Monthly Salary"
                    : paymentWorkerType === "DAILY"
                    ? "Daily Rate"
                    : "Contract Rate"}
                </th>
                <th className="py-2.5 px-3 text-right">Gross Amount</th>
                <th className="py-2.5 px-3 text-right">Deductions</th>
                <th className="py-2.5 px-3 text-right">Net Amount</th>
                <th className="py-2.5 px-3 text-center">Payment Status</th>
                <th className="py-2.5 px-3 text-center">Details</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loadingPaymentWorkers ? (
                <tr>
                  <td colSpan="12" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                    Loading workers...
                  </td>
                </tr>
              ) : filteredPaymentWorkers.length === 0 ? (
                <tr>
                  <td colSpan="12" className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 font-semibold">
                    No {paymentWorkerType.toLowerCase()} workers found for this period.
                  </td>
                </tr>
              ) : (
                paginatedPaymentWorkers.map((w) => {
                  const isChecked = selectedWorkerIds.has(w.id);
                  const isPaid = w.paymentStatus === "PAID" || w.isLocked;
                  const isRejectedOrOverdue = ["REJECTED", "OVERDUE"].includes((w.paymentStatus || "").toUpperCase());
                  const statusLabel = isPaid
                    ? "Paid"
                    : isRejectedOrOverdue
                    ? w.paymentStatus
                    : w.paymentStatus === "PARTIAL"
                    ? "Partial"
                    : "Pending";
                  const statusClasses = isPaid
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                    : isRejectedOrOverdue
                    ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30"
                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30";
                  const typeLabel =
                    paymentWorkerType === "PERMANENT"
                      ? "Permanent"
                      : paymentWorkerType === "DAILY"
                      ? "Daily"
                      : "Contractual";

                  return (
                    <tr
                      key={w.id}
                      className={`whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                        isChecked ? "bg-blue-50/40 dark:bg-blue-950/20" : ""
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          disabled={isPaid}
                          checked={isChecked && !isPaid}
                          onChange={() => handleToggleSelectWorker(w.id)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 max-w-[210px]">
                        <span
                          className="block truncate font-semibold text-slate-900 dark:text-slate-100"
                          title={`${w.fullName}${w.employeeCode ? ` (${w.employeeCode})` : ""}`}
                        >
                          {w.fullName}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                            paymentWorkerType === "PERMANENT"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                              : paymentWorkerType === "DAILY"
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                              : "bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400"
                          }`}
                        >
                          {typeLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 max-w-[195px]">
                        <span
                          className="block truncate text-slate-700 dark:text-slate-300 font-medium"
                          title={w.projectName || "Project Site"}
                        >
                          {w.projectName || "Project Site"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {paymentWorkerType === "PERMANENT"
                          ? `${w.workingDays || 26}/26 d`
                          : paymentWorkerType === "DAILY"
                          ? `${w.workingDays || 0} d`
                          : "Verified"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {Number(w.rate || 0).toLocaleString()} ETB
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {Number(w.grossAmount).toLocaleString()} ETB
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                        -{Number(w.totalDeductions).toLocaleString()} ETB
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {Number(w.netPayable).toLocaleString()} ETB
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusClasses}`}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleViewWorkerDetail(w)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-slate-800 cursor-pointer transition-colors inline-flex items-center justify-center"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {isPaid ? (
                          <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            Paid
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenRecordModal(w)}
                            className="px-2.5 py-1 rounded-lg text-sm font-bold bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-500/15 dark:text-blue-400 dark:hover:bg-blue-500/25 cursor-pointer transition-colors"
                          >
                            Pay
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Worker Table Pagination (6 per page) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-sm text-slate-500 dark:text-slate-400">
          <span>
            {filteredPaymentWorkers.length === 0
              ? "Showing 0 of 0 workers"
              : `Showing ${(safeWorkerPage - 1) * WORKERS_PER_PAGE + 1}–${Math.min(
                  safeWorkerPage * WORKERS_PER_PAGE,
                  filteredPaymentWorkers.length
                )} of ${filteredPaymentWorkers.length} workers`}
          </span>

          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">
              Page {safeWorkerPage} of {totalWorkerPages}
            </span>
            <button
              type="button"
              disabled={safeWorkerPage <= 1}
              onClick={() => setWorkerPage((p) => Math.max(1, p - 1))}
              className={`px-3 py-1.5 rounded-lg border text-sm font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isDark
                  ? "border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={safeWorkerPage >= totalWorkerPages}
              onClick={() => setWorkerPage((p) => Math.min(totalWorkerPages, p + 1))}
              className={`px-3 py-1.5 rounded-lg border text-sm font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isDark
                  ? "border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          6. PAYMENT HISTORY SECTION (Section 4)
          ======================================================== */}
      <div
        className={`w-full p-5 rounded-2xl border ${
          isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200/80 shadow-xs"
        } space-y-4`}
      >
        {/* Header Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
          <div className="flex items-center gap-2.5">
            <History className="h-5 w-5 text-purple-600 dark:text-purple-400 shrink-0" />
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Payment History
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              {paymentHistory.length}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportPaymentCSV}
              className={`px-3 py-1.5 rounded-xl border text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                isDark
                  ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Download className="h-3.5 w-3.5 text-purple-500" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={fetchPaymentHistory}
              disabled={loadingHistory}
              className={`px-3 py-1.5 rounded-xl border text-sm font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                isDark
                  ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingHistory ? "animate-spin text-purple-500" : "text-slate-400"}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div
            className={`p-0.5 rounded-lg border flex items-center gap-0.5 flex-wrap w-fit ${
              isDark ? "bg-[#0a1628] border-slate-800" : "bg-slate-50 border-slate-200"
            }`}
          >
            {[
              { id: "all", label: "All" },
              { id: "today", label: "Today" },
              { id: "yesterday", label: "Yesterday" },
              { id: "last_week", label: "Last Week" },
              { id: "last_month", label: "Last Month" },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setHistoryTimePreset(btn.id)}
                className={`px-3 py-1 rounded-md text-sm font-bold transition-all cursor-pointer ${
                  historyTimePreset === btn.id
                    ? "bg-purple-600 text-white shadow-xs"
                    : isDark
                    ? "text-slate-400 hover:text-white hover:bg-slate-800/60"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={historyFilterType}
              onChange={(e) => setHistoryFilterType(e.target.value)}
              className={`px-3 py-1.5 rounded-lg border text-sm font-bold focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                isDark ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Worker Types</option>
              <option value="PERMANENT">Permanent</option>
              <option value="DAILY">Daily</option>
              <option value="CONTRACTUAL">Contractual</option>
            </select>

            <select
              value={historyFilterStatus}
              onChange={(e) => setHistoryFilterStatus(e.target.value)}
              className={`px-3 py-1.5 rounded-lg border text-sm font-bold focus:outline-none focus:ring-1 focus:ring-purple-500 ${
                isDark ? "bg-slate-800 border-slate-700 text-slate-200" : "bg-white border-slate-200 text-slate-700"
              }`}
            >
              <option value="all">All Status</option>
              <option value="PAID">Paid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
            </select>
          </div>
        </div>

        {/* History Table (10 records per page, single-line rows) */}
        <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
              <tr
                className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${
                  isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"
                }`}
              >
                <th className="py-2.5 px-3">Payment ID</th>
                <th className="py-2.5 px-3">Worker Type</th>
                <th className="py-2.5 px-3">Project / Site</th>
                <th className="py-2.5 px-3">Period</th>
                <th className="py-2.5 px-3 text-center">Workers</th>
                <th className="py-2.5 px-3 text-right">Gross</th>
                <th className="py-2.5 px-3 text-right">Deductions</th>
                <th className="py-2.5 px-3 text-right">Net Amount</th>
                <th className="py-2.5 px-3 text-right">Amount Paid</th>
                <th className="py-2.5 px-3 text-center">Date</th>
                <th className="py-2.5 px-3">Method / Ref</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loadingHistory ? (
                <tr>
                  <td colSpan="13" className="py-10 text-center text-sm text-slate-400 animate-pulse">
                    Loading payment history...
                  </td>
                </tr>
              ) : paymentHistory.length === 0 ? (
                <tr>
                  <td colSpan="13" className="py-10 text-center text-sm text-slate-500 dark:text-slate-400 font-semibold">
                    No recorded labor payments found.
                  </td>
                </tr>
              ) : (
                paginatedHistory.map((p) => {
                  const isPaid = p.status === "PAID";
                  const isRejectedOrOverdue = ["REJECTED", "OVERDUE"].includes((p.status || "").toUpperCase());
                  const statusClasses = isPaid
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                    : isRejectedOrOverdue
                    ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30"
                    : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30";
                  const methodLabel =
                    p.paymentMethod === "CASH"
                      ? "Cash"
                      : p.paymentMethod === "CHECK"
                      ? "Check"
                      : p.paymentMethod?.replace("_", " ") || "Cash";

                  return (
                    <tr
                      key={p.id}
                      className="whitespace-nowrap hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-cyan-400">
                        {p.paymentNumber || p.id?.slice(0, 12)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                            (p.workerType || "").includes("PERM")
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
                              : (p.workerType || "").includes("CONT")
                              ? "bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400"
                          }`}
                        >
                          {p.workerType}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 max-w-[190px]">
                        <span
                          className="block truncate font-medium text-slate-700 dark:text-slate-300"
                          title={p.projectName || "Project Site"}
                        >
                          {p.projectName || "Project Site"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-600 dark:text-slate-300">
                        {p.periodLabel}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {p.workerCount || 1}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {Number(p.totalGross || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600 dark:text-rose-400">
                        -{Number(p.totalDeductions || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {Number(p.totalNet || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        {Number(p.totalPaid || 0).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono text-sm text-slate-600 dark:text-slate-300">
                        {fmtShortDate(p.paymentDate)}
                      </td>
                      <td className="py-2.5 px-3 max-w-[170px]">
                        <span
                          className="block truncate text-slate-600 dark:text-slate-300"
                          title={`${methodLabel} • ${p.referenceNumber || "—"}`}
                        >
                          {methodLabel} • {p.referenceNumber || "—"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusClasses}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleViewPaymentDetail(p.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* History Pagination (10 per page) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-sm text-slate-500 dark:text-slate-400">
          <span>
            {paymentHistory.length === 0
              ? "Showing 0 of 0 records"
              : `Showing ${(safeHistoryPage - 1) * HISTORY_PER_PAGE + 1}–${Math.min(
                  safeHistoryPage * HISTORY_PER_PAGE,
                  paymentHistory.length
                )} of ${paymentHistory.length} records`}
          </span>

          <div className="flex items-center gap-2">
            <span className="font-medium mr-1">
              Page {safeHistoryPage} of {totalHistoryPages}
            </span>
            <button
              type="button"
              disabled={safeHistoryPage <= 1}
              onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
              className={`px-3 py-1.5 rounded-lg border text-sm font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isDark
                  ? "border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={safeHistoryPage >= totalHistoryPages}
              onClick={() => setHistoryPage((p) => Math.min(totalHistoryPages, p + 1))}
              className={`px-3 py-1.5 rounded-lg border text-sm font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isDark
                  ? "border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================
          7. MODALS
          ======================================================== */}

      {/* PREPARE PAYMENT MODAL */}
      {showPrepareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-4xl rounded-2xl border p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-blue-500" />
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Prepare Labor Payment Run
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrepareModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Statutory Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <span className="text-xs text-slate-400 uppercase font-bold block">Gross Labor Cost</span>
                <span className="font-mono font-black text-slate-900 dark:text-white text-base">
                  {selectedWorkersTotals.gross.toLocaleString()} ETB
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <span className="text-xs text-slate-400 uppercase font-bold block">PAYE Income Tax</span>
                <span className="font-mono font-black text-rose-500 text-base">
                  -{selectedWorkersTotals.paye.toLocaleString()} ETB
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <span className="text-xs text-slate-400 uppercase font-bold block">Employee Pension (7%)</span>
                <span className="font-mono font-black text-rose-500 text-base">
                  -{selectedWorkersTotals.empPension.toLocaleString()} ETB
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
                <span className="text-xs text-slate-400 uppercase font-bold block">Net Cash Payable</span>
                <span className="font-mono font-black text-emerald-500 text-base">
                  {selectedWorkersTotals.net.toLocaleString()} ETB
                </span>
              </div>
            </div>

            {/* Workers Table in Modal */}
            <div className="overflow-x-auto max-h-60 border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-sm border-collapse">
                <thead className={`sticky top-0 ${isDark ? "bg-[#0e1d35]" : "bg-slate-100"}`}>
                  <tr className={`border-b text-xs font-black uppercase tracking-wider ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-700"}`}>
                    <th className="py-2.5 px-3">Worker</th>
                    <th className="py-2.5 px-3 text-right">Gross</th>
                    <th className="py-2.5 px-3 text-right">PAYE</th>
                    <th className="py-2.5 px-3 text-right">Pension 7%</th>
                    <th className="py-2.5 px-3 text-right">Net Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {selectedWorkersList.map((w) => (
                    <tr key={w.id}>
                      <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{w.fullName} ({w.employeeCode})</span>
                          {w.isSystemUser && (
                            <span className="px-1.5 py-0.2 rounded text-xs font-extrabold bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30">
                              💼 Staff User
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono">{Number(w.grossAmount).toLocaleString()}</td>
                      <td className="py-2 px-3 text-right font-mono text-rose-500">-{Number(w.payeTax).toLocaleString()}</td>
                      <td className="py-2 px-3 text-right font-mono text-rose-500">-{Number(w.employeePension).toLocaleString()}</td>
                      <td className="py-2 px-3 text-right font-mono font-black text-emerald-500">{Number(w.netPayable).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowPrepareModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => handleOpenRecordModal()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center gap-1.5 shadow-md shadow-blue-500/20 cursor-pointer"
              >
                <span>Proceed to Record Payment</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RECORD PAYMENT MODAL (Section 5 - Automatic Project Expense Integration) */}
      {showRecordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-4 ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-emerald-500" />
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Record Labor Payment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRecordModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Sleek Summary Banner */}
            <div
              className={`p-3 rounded-xl border flex items-center justify-between ${
                isDark ? "bg-slate-800/50 border-slate-700/60" : "bg-slate-50 border-slate-200"
              }`}
            >
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                  {selectedProject !== "all"
                    ? projects.find((p) => p.id === selectedProject)?.projectName || "Construction Project"
                    : "Workforce"}
                </span>
                <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  {selectedWorkersList.length} {paymentWorkerType.toLowerCase()} workers
                  {selectedWorkersList.some((w) => w.isSystemUser)
                    ? ` (${selectedWorkersList.filter((w) => w.isSystemUser).length} Staff)`
                    : ""}
                </span>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                  Net Amount
                </span>
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">
                  {selectedWorkersTotals.net.toLocaleString()} ETB
                </span>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              {/* Project selector if "all" */}
              {selectedProject === "all" && (
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                    Charge to Construction Project *
                  </label>
                  <select
                    value={paymentForm.projectId || (selectedWorkersList[0]?.projectId || projects[0]?.id || "")}
                    onChange={(e) => setPaymentForm({ ...paymentForm, projectId: e.target.value })}
                    className={`w-full px-3 py-2 rounded-lg border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        🏢 {p.projectName || p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Row 1: Payment Date & Method */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                    Actual Payment Date *
                  </label>
                  <input
                    type="date"
                    value={paymentForm.paymentDate}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                    className={`w-full px-3 py-2 rounded-lg border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                    className={`w-full px-3 py-2 rounded-lg border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                  >
                    <option value="CASH">Cash (Site Payroll)</option>
                    <option value="CHECK">Company Cheque</option>
                    <option value="MANUAL_SLIP">Manual Transfer Slip</option>
                    <option value="VOUCHER">Payment Voucher</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Voucher No & Disbursed Amount */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                    Voucher / Receipt No. *
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. PV-DAI-5200"
                    value={paymentForm.referenceNumber}
                    onChange={(e) => setPaymentForm({ ...paymentForm, referenceNumber: e.target.value })}
                    className={`w-full px-3 py-2 rounded-lg border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase block mb-1">
                    Amount Paid (ETB)
                  </label>
                  <input
                    type="number"
                    placeholder="Amount"
                    value={paymentForm.disbursedAmount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, disbursedAmount: e.target.value })}
                    className={`w-full px-3 py-2 rounded-lg border text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-slate-200 text-slate-900"
                    }`}
                  />
                </div>
              </div>

              {/* Confirmation Checkbox */}
              <label className="flex items-center gap-2 pt-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmOfflineHandled}
                  onChange={(e) => setConfirmOfflineHandled(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  I confirm offline payment is completed (records to Project Expense).
                </span>
              </label>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowRecordModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={recordingPayment || !confirmOfflineHandled}
                onClick={handleConfirmDisbursement}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold flex items-center gap-1.5 shadow-md shadow-emerald-500/20 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{recordingPayment ? "Processing..." : "Confirm & Record Expense"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INDIVIDUAL PAYMENT DETAIL MODAL */}
      {selectedPaymentDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-2xl rounded-2xl border p-6 shadow-2xl space-y-5 max-h-[85vh] overflow-y-auto ${
              isDark ? "bg-[#0d1c33] border-slate-800" : "bg-white border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Payment Detail • {selectedPaymentDetail.paymentNumber}
                </h3>
                <p className="text-sm text-slate-400 mt-0.5">
                  Project: {selectedPaymentDetail.projectName} • Ref: {selectedPaymentDetail.referenceNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPaymentDetail(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 font-bold text-xl cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-400 uppercase font-bold block">Gross Labor Cost</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {Number(selectedPaymentDetail.totalGross || 0).toLocaleString()} ETB
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-400 uppercase font-bold block">Total Deductions</span>
                <span className="font-mono font-bold text-rose-500">
                  -{Number(selectedPaymentDetail.totalDeductions || 0).toLocaleString()} ETB
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-400 uppercase font-bold block">Amount Paid</span>
                <span className="font-mono font-bold text-emerald-500">
                  {Number(selectedPaymentDetail.totalPaid || 0).toLocaleString()} ETB
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <span className="text-xs text-slate-400 uppercase font-bold block">Payment Status</span>
                <span className="font-bold text-blue-500 uppercase">
                  {selectedPaymentDetail.status}
                </span>
              </div>
            </div>

            {/* Workers line items */}
            {selectedPaymentDetail.items && selectedPaymentDetail.items.length > 0 && (
              <div>
                <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Worker Line Items ({selectedPaymentDetail.items.length})
                </h4>
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-100"}>
                      <tr className={`border-b text-xs font-black uppercase tracking-wider ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-700"}`}>
                        <th className="py-2 px-3">Worker</th>
                        <th className="py-2 px-3 text-right">Gross</th>
                        <th className="py-2 px-3 text-right">PAYE</th>
                        <th className="py-2 px-3 text-right">Pension</th>
                        <th className="py-2 px-3 text-right">Net Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedPaymentDetail.items.map((it) => (
                        <tr key={it.id}>
                          <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            {it.workerName} ({it.employeeCode || it.trade})
                          </td>
                          <td className="py-2 px-3 text-right font-mono">{Number(it.grossAmount).toLocaleString()}</td>
                          <td className="py-2 px-3 text-right font-mono text-rose-500">-{Number(it.payeTax).toLocaleString()}</td>
                          <td className="py-2 px-3 text-right font-mono text-rose-500">-{Number(it.employeePension).toLocaleString()}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-500">{Number(it.paidAmount).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedPaymentDetail(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WORKER COMPLETE DETAILS CENTERED MODAL */}
      {selectedWorkerDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setSelectedWorkerDetail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-3xl max-h-[90vh] rounded-2xl flex flex-col border shadow-2xl ${
              isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"
            }`}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <h3 className="text-lg font-extrabold">
                  {selectedWorkerDetail.personal?.fullName || selectedWorkerDetail.preview?.fullName || "Worker Details"}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {selectedWorkerDetail.personal?.employeeCode || selectedWorkerDetail.preview?.employeeCode || "—"} •{" "}
                  {selectedWorkerDetail.personal?.jobPosition || selectedWorkerDetail.preview?.systemRole || selectedWorkerDetail.preview?.trade || "Worker"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWorkerDetail(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close worker details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 text-sm">
              {loadingWorkerDetail ? (
                <div className="py-16 text-center text-slate-400 animate-pulse">
                  Loading worker records...
                </div>
              ) : workerDetailError ? (
                <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
                  {workerDetailError}
                </div>
              ) : (
                <>
                  {/* A. Personal Information */}
                  <section className="space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      A. Personal Information
                    </h4>
                    <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl border ${isDark ? "bg-[#0a1628]/60 border-slate-800" : "bg-slate-50/70 border-slate-200/80"}`}>
                      <div>
                        <span className="text-xs text-slate-400 block">Full Name</span>
                        <span className="font-semibold">{selectedWorkerDetail.personal?.fullName || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Employee ID</span>
                        <span className="font-mono font-semibold">{selectedWorkerDetail.personal?.employeeCode || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Phone Number</span>
                        <span className="font-mono font-semibold">{selectedWorkerDetail.personal?.phone || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Email Address</span>
                        <span className="font-medium break-all">{selectedWorkerDetail.personal?.email || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Worker Type</span>
                        <span className="font-semibold">{selectedWorkerDetail.personal?.workerType || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Job Position</span>
                        <span className="font-semibold">{selectedWorkerDetail.personal?.jobPosition || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Employment Status</span>
                        <span className="font-semibold">{selectedWorkerDetail.personal?.employmentStatus || "—"}</span>
                      </div>
                    </div>
                  </section>

                  {/* B. Project & Assignment Information */}
                  <section className="space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      B. Project & Assignment Information
                    </h4>
                    <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl border ${isDark ? "bg-[#0a1628]/60 border-slate-800" : "bg-slate-50/70 border-slate-200/80"}`}>
                      <div>
                        <span className="text-xs text-slate-400 block">Assigned Project</span>
                        <span className="font-semibold">{selectedWorkerDetail.assignment?.assignedProject || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Construction Site</span>
                        <span className="font-semibold">{selectedWorkerDetail.assignment?.constructionSite || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Assigned Position</span>
                        <span className="font-semibold">{selectedWorkerDetail.assignment?.assignedPosition || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Assignment Start Date</span>
                        <span className="font-mono font-semibold">
                          {selectedWorkerDetail.assignment?.startDate ? fmtDate(selectedWorkerDetail.assignment.startDate) : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Assignment End Date</span>
                        <span className="font-mono font-semibold">
                          {selectedWorkerDetail.assignment?.endDate ? fmtDate(selectedWorkerDetail.assignment.endDate) : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Assignment Status</span>
                        <span className="font-semibold">{selectedWorkerDetail.assignment?.status || "—"}</span>
                      </div>
                    </div>
                  </section>

                  {/* C. Attendance Information */}
                  <section className="space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      C. Attendance Information
                    </h4>
                    <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl border ${isDark ? "bg-[#0a1628]/60 border-slate-800" : "bg-slate-50/70 border-slate-200/80"}`}>
                      <div>
                        <span className="text-xs text-slate-400 block">Total Working Days</span>
                        <span className="font-mono font-bold">{selectedWorkerDetail.attendance?.totalWorkingDays ?? 0}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Present Days</span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                          {selectedWorkerDetail.attendance?.presentDays ?? 0}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Absent Days</span>
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                          {selectedWorkerDetail.attendance?.absentDays ?? 0}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Leave Days</span>
                        <span className="font-mono font-bold">{selectedWorkerDetail.attendance?.leaveDays ?? 0}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Overtime Hours</span>
                        <span className="font-mono font-bold">{selectedWorkerDetail.attendance?.overtimeHours ?? 0} hrs</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Attendance Percentage</span>
                        <span className="font-mono font-bold">
                          {selectedWorkerDetail.attendance?.attendancePercentage !== null &&
                          selectedWorkerDetail.attendance?.attendancePercentage !== undefined
                            ? `${selectedWorkerDetail.attendance.attendancePercentage}%`
                            : "—"}
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* D. Payment Information */}
                  <section className="space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      D. Payment Information
                    </h4>
                    <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl border ${isDark ? "bg-[#0a1628]/60 border-slate-800" : "bg-slate-50/70 border-slate-200/80"}`}>
                      <div>
                        <span className="text-xs text-slate-400 block">Payment Period</span>
                        <span className="font-semibold">{selectedWorkerDetail.payment?.paymentPeriod || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">
                          {selectedWorkerDetail.payment?.rateLabel || "Basic Salary / Daily Rate"}
                        </span>
                        <span className="font-mono font-bold">
                          {Number(selectedWorkerDetail.payment?.basicRate || 0).toLocaleString()} ETB
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Total Working Days</span>
                        <span className="font-mono font-bold">{selectedWorkerDetail.payment?.totalWorkingDays ?? 0}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Overtime Payment</span>
                        <span className="font-mono font-bold">
                          {Number(selectedWorkerDetail.payment?.overtimePayment || 0).toLocaleString()} ETB
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Gross Amount</span>
                        <span className="font-mono font-bold">
                          {Number(selectedWorkerDetail.payment?.grossAmount || 0).toLocaleString()} ETB
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Total Deductions</span>
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                          -{Number(selectedWorkerDetail.payment?.deductions || 0).toLocaleString()} ETB
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Tax (PAYE / Withholding)</span>
                        <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                          -{Number(selectedWorkerDetail.payment?.tax || 0).toLocaleString()} ETB
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Other Deductions</span>
                        <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                          -{Number(selectedWorkerDetail.payment?.otherDeductions || 0).toLocaleString()} ETB
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Net Payable Amount</span>
                        <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
                          {Number(selectedWorkerDetail.payment?.netPayable || 0).toLocaleString()} ETB
                        </span>
                      </div>
                    </div>
                  </section>

                  {/* E. Payment Status */}
                  <section className="space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      E. Payment Status
                    </h4>
                    <div className={`grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl border ${isDark ? "bg-[#0a1628]/60 border-slate-800" : "bg-slate-50/70 border-slate-200/80"}`}>
                      <div>
                        <span className="text-xs text-slate-400 block">Payment Status</span>
                        <span
                          className={`inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                            selectedWorkerDetail.paymentStatus?.status === "PAID"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                              : ["REJECTED", "OVERDUE"].includes((selectedWorkerDetail.paymentStatus?.status || "").toUpperCase())
                              ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30"
                              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30"
                          }`}
                        >
                          {selectedWorkerDetail.paymentStatus?.status || "PENDING"}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Payment Date</span>
                        <span className="font-mono font-semibold">
                          {selectedWorkerDetail.paymentStatus?.paymentDate ? fmtDate(selectedWorkerDetail.paymentStatus.paymentDate) : "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Payment Method</span>
                        <span className="font-semibold">{selectedWorkerDetail.paymentStatus?.paymentMethod || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Transaction Reference</span>
                        <span className="font-mono font-semibold">{selectedWorkerDetail.paymentStatus?.transactionReference || "—"}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-400 block">Payment Approved By</span>
                        <span className="font-semibold">{selectedWorkerDetail.paymentStatus?.approvedBy || "—"}</span>
                      </div>
                      <div className="col-span-2 sm:col-span-3">
                        <span className="text-xs text-slate-400 block">Payment Notes</span>
                        <span className="font-medium">{selectedWorkerDetail.paymentStatus?.notes || "—"}</span>
                      </div>
                    </div>
                  </section>

                  {/* F. Payment History */}
                  <section className="space-y-2.5">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      F. Payment History
                    </h4>
                    <div className={`overflow-x-auto rounded-xl border ${isDark ? "border-slate-800" : "border-slate-200"}`}>
                      <table className="w-full text-left text-sm border-collapse">
                        <thead className={isDark ? "bg-[#0e1d35]" : "bg-slate-50"}>
                          <tr className={`border-b text-xs font-bold uppercase tracking-wider whitespace-nowrap ${isDark ? "border-slate-800 text-slate-300" : "border-slate-200 text-slate-600"}`}>
                            <th className="py-2 px-3">Period</th>
                            <th className="py-2 px-3 text-right">Gross</th>
                            <th className="py-2 px-3 text-right">Deductions</th>
                            <th className="py-2 px-3 text-right">Net Paid</th>
                            <th className="py-2 px-3 text-center">Date</th>
                            <th className="py-2 px-3 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {!selectedWorkerDetail.history || selectedWorkerDetail.history.length === 0 ? (
                            <tr>
                              <td colSpan="6" className="py-6 text-center text-slate-400">
                                No previous payment records found for this worker.
                              </td>
                            </tr>
                          ) : (
                            selectedWorkerDetail.history.map((h) => (
                              <tr key={h.id} className="whitespace-nowrap">
                                <td className="py-2 px-3 font-medium">{h.periodLabel || "—"}</td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums">
                                  {Number(h.grossAmount || 0).toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums text-rose-500">
                                  -{Number(h.deductions || 0).toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                                  {Number(h.netPaid || 0).toLocaleString()}
                                </td>
                                <td className="py-2 px-3 text-center font-mono text-sm text-slate-500">
                                  {h.paymentDate ? fmtShortDate(h.paymentDate) : "—"}
                                </td>
                                <td className="py-2 px-3 text-center">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold border ${
                                      h.status === "PAID"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                                        : ["REJECTED", "OVERDUE"].includes((h.status || "").toUpperCase())
                                        ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30"
                                        : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30"
                                    }`}
                                  >
                                    {h.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              )}
            </div>

            {/* Drawer Footer */}
            <div className="flex items-center justify-end px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedWorkerDetail(null)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
