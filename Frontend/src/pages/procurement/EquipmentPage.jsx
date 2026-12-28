import { useState, useEffect, useMemo, useRef } from "react";
import {
  Plus,
  Truck,
  Building2,
  Coins,
  CheckCircle2,
  AlertTriangle,
  Search,
  Eye,
  Pencil,
  RotateCcw,
  Trash2,
  X,
  Wrench,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  MapPin,
  LayoutGrid,
  List,
  Fuel,
  Gauge,
  Calendar,
  ArrowUpRight,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { equipmentService } from "../../services/procurement/equipmentService.js";

const CATEGORIES = [
  { value: "EARTHMOVING", label: "Earthmoving" },
  { value: "CONCRETE", label: "Concrete" },
  { value: "LIFTING", label: "Lifting & Cranes" },
  { value: "HAULAGE_TRANSPORT", label: "Haulage & Trucks" },
  { value: "POWER_ENERGY", label: "Power & Pumps" },
];

const STATUS_CONFIG = {
  ON_SITE: {
    label: "On Jobsite",
    dot: "bg-emerald-500 animate-pulse",
    cls: "bg-emerald-500/12 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
    bar: "from-emerald-500 to-teal-500",
  },
  AVAILABLE: {
    label: "Available",
    dot: "bg-blue-500",
    cls: "bg-blue-500/12 text-blue-700 border-blue-500/25 dark:text-cyan-300",
    bar: "from-blue-500 to-cyan-500",
  },
  STANDBY: {
    label: "Standby",
    dot: "bg-amber-500",
    cls: "bg-amber-500/12 text-amber-700 border-amber-500/25 dark:text-amber-300",
    bar: "from-amber-500 to-orange-500",
  },
  MAINTENANCE: {
    label: "Maintenance",
    dot: "bg-rose-500",
    cls: "bg-rose-500/12 text-rose-700 border-rose-500/25 dark:text-rose-300",
    bar: "from-rose-500 to-pink-500",
  },
  RETURNED: {
    label: "Returned",
    dot: "bg-slate-400",
    cls: "bg-slate-500/12 text-slate-600 border-slate-500/25 dark:text-slate-400",
    bar: "from-slate-400 to-slate-500",
  },
};

const BLANK = {
  code: "",
  name: "",
  model: "",
  category: "EARTHMOVING",
  ownership: "RENTED",
  supplierId: "",
  supplierName: "",
  supplierContact: "",
  rentalRateDailyETB: "",
  internalCostPerDayETB: "",
  rentalStartDate: new Date().toISOString().split("T")[0],
  rentalEndDate: "",
  agreementRef: "",
  projectId: "",
  projectName: "",
  status: "ON_SITE",
  serialOrPlate: "",
  currentHourMeter: "0",
  nextServiceHours: "",
  fuelRateType: "DRY_RATE",
  condition: "GOOD",
  notes: "",
};

function FleetSelect({ value, options, onChange, placeholder = "Select...", isDark, icon: Icon }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const selected = options.find((o) => o.value === value);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
          open ? "ring-2 ring-blue-500/40 border-blue-500" : isDark ? "border-slate-700" : "border-slate-200"
        } ${isDark ? "bg-[#091526] text-white" : "bg-slate-50 text-slate-800 hover:bg-white"}`}
      >
        <span className="flex items-center gap-2 truncate">
          {Icon && <Icon className="w-3.5 h-3.5 text-blue-500 dark:text-cyan-400 shrink-0" />}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          className={`absolute left-0 right-0 mt-1.5 z-50 rounded-2xl border shadow-2xl p-1.5 max-h-56 overflow-y-auto animate-in fade-in zoom-in-95 duration-150 ${
            isDark ? "bg-[#0b182e]/95 border-slate-700 text-slate-100 backdrop-blur-xl" : "bg-white/95 border-slate-200 text-slate-900 backdrop-blur-xl"
          }`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors cursor-pointer ${
                  active ? "bg-blue-600 text-white" : isDark ? "hover:bg-slate-800" : "hover:bg-blue-50"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

let _cachedEquipment = null;

export default function EquipmentPage() {
  const { isDark } = useTheme();

  const [equipmentList, setEquipmentList] = useState(_cachedEquipment?.list || []);
  const [stats, setStats] = useState(
    _cachedEquipment?.stats || {
      totalEquipment: 0,
      activeOnSite: 0,
      availableInYard: 0,
      rentedCount: 0,
      companyOwnedCount: 0,
      inMaintenance: 0,
      dailyRentalBurnETB: 0,
    }
  );
  const [projects, setProjects] = useState(_cachedEquipment?.projects || []);
  const [suppliers, setSuppliers] = useState(_cachedEquipment?.suppliers || []);
  const [loading, setLoading] = useState(!_cachedEquipment);
  const [error, setError] = useState("");
  const [toast, setToast] = useState({ show: false, msg: "" });

  const [viewMode, setViewMode] = useState("cards");
  const [activeTab, setActiveTab] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [sortField, setSortField] = useState("createdAt");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const PER_PAGE = 9;

  // Modals
  const [showFormModal, setShowFormModal] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [errs, setErrs] = useState({});
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState(null);
  const [selected, setSelected] = useState(null);

  const [showReturn, setShowReturn] = useState(false);
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnForm, setReturnForm] = useState({
    returnDate: "",
    finalHourMeter: "",
    conditionNotes: "",
  });
  const [returningNow, setReturningNow] = useState(false);

  useEffect(() => {
    loadAll(!_cachedEquipment);
  }, []);

  const showToast = (msg) => {
    setToast({ show: true, msg });
    setTimeout(() => setToast({ show: false, msg: "" }), 4000);
  };

  const loadAll = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError("");
    const [listR, statsR, projR, supR] = await Promise.all([
      equipmentService.getEquipment(),
      equipmentService.getEquipmentStats(),
      equipmentService.getActiveProjects(),
      equipmentService.getActiveSuppliers(),
    ]);

    const nextList = listR.success ? listR.data || [] : equipmentList;
    const nextStats = statsR.success ? statsR.data || {} : stats;
    const nextProjs = projR.success ? projR.data || [] : projects;
    const nextSups = supR.success ? supR.data || [] : suppliers;

    if (listR.success) setEquipmentList(nextList);
    else if (!_cachedEquipment) setError(listR.error || "Failed to load equipment");
    if (statsR.success) setStats(nextStats);
    if (projR.success) setProjects(nextProjs);
    if (supR.success) setSuppliers(nextSups);

    _cachedEquipment = { list: nextList, stats: nextStats, projects: nextProjs, suppliers: nextSups };
    setLoading(false);
  };

  const processed = useMemo(() => {
    let list = [...equipmentList];
    if (activeTab === "RENTED") list = list.filter((e) => e.ownership === "RENTED" && e.status !== "RETURNED");
    if (activeTab === "COMPANY_OWNED") list = list.filter((e) => e.ownership === "COMPANY_OWNED");
    if (activeTab === "RETURNED") list = list.filter((e) => e.status === "RETURNED");
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      list = list.filter((e) =>
        [e.name, e.code, e.model, e.supplierName, e.projectName, e.serialOrPlate].some((v) =>
          v?.toLowerCase().includes(q)
        )
      );
    }
    if (statusFilter !== "ALL") list = list.filter((e) => e.status === statusFilter);
    if (categoryFilter !== "ALL") list = list.filter((e) => e.category === categoryFilter);
    list.sort((a, b) => {
      let va = a[sortField] ?? "";
      let vb = b[sortField] ?? "";
      if (typeof va === "string") {
        va = va.toLowerCase();
        vb = vb.toLowerCase();
      }
      return sortAsc ? (va < vb ? -1 : 1) : va > vb ? -1 : 1;
    });
    return list;
  }, [equipmentList, activeTab, searchTerm, statusFilter, categoryFilter, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(processed.length / PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const rows = processed.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const generateEquipmentCode = () => {
    let n = equipmentList.length + 1;
    let code = `EQ-${String(n).padStart(3, "0")}`;
    while (equipmentList.some((e) => e.code?.toUpperCase() === code)) {
      n++;
      code = `EQ-${String(n).padStart(3, "0")}`;
    }
    return code;
  };

  const openAdd = () => {
    setForm({ ...BLANK, code: generateEquipmentCode() });
    setErrs({});
    setEditId(null);
    setShowFormModal(true);
  };

  const openEdit = (item) => {
    setEditId(item.id);
    setForm({
      code: item.code || "",
      name: item.name || "",
      model: item.model || "",
      category: item.category || "EARTHMOVING",
      ownership: item.ownership || "RENTED",
      supplierId: item.supplierId || "",
      supplierName: item.supplierName || "",
      supplierContact: item.supplierContact || "",
      rentalRateDailyETB: String(item.rentalRateDailyETB ?? ""),
      internalCostPerDayETB: String(item.internalCostPerDayETB ?? ""),
      rentalStartDate: item.rentalStartDate ? item.rentalStartDate.slice(0, 10) : "",
      rentalEndDate: item.rentalEndDate ? item.rentalEndDate.slice(0, 10) : "",
      agreementRef: item.agreementRef || "",
      projectId: item.projectId || "",
      projectName: item.projectName || "",
      status: item.status || "ON_SITE",
      serialOrPlate: item.serialOrPlate || "",
      currentHourMeter: String(item.currentHourMeter ?? "0"),
      nextServiceHours: String(item.nextServiceHours ?? ""),
      fuelRateType: item.fuelRateType || "DRY_RATE",
      condition: item.condition || "GOOD",
      notes: item.notes || "",
    });
    setErrs({});
    setShowFormModal(true);
  };

  const handleField = (name, value) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "supplierId" && value && value !== "__manual__") {
        const s = suppliers.find((x) => x.id === value);
        if (s) {
          next.supplierName = s.name;
          next.supplierContact = s.phone || "";
        }
      }
      if (name === "supplierId" && value === "__manual__") {
        next.supplierName = "";
        next.supplierContact = "";
      }
      if (name === "projectId") {
        const p = projects.find((x) => x.id === value);
        next.projectName = p ? `${p.projectName} (${p.projectCode})` : "";
        if (value && next.status === "AVAILABLE") next.status = "ON_SITE";
        if (!value) next.status = "AVAILABLE";
      }
      return next;
    });
    if (errs[name]) setErrs((prev) => ({ ...prev, [name]: "" }));
  };

  const validate = () => {
    const e = {};
    if (!form.code.trim()) e.code = "Required";
    if (!form.name.trim()) e.name = "Required";
    if (form.ownership === "RENTED") {
      if (!form.supplierName.trim()) e.supplierName = "Supplier required";
      if (!form.rentalRateDailyETB || Number(form.rentalRateDailyETB) <= 0)
        e.rentalRateDailyETB = "Enter daily rate";
      if (!form.rentalStartDate) e.rentalStartDate = "Start date required";
    }
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const payload = {
      ...form,
      rentalRateDailyETB: Number(form.rentalRateDailyETB) || 0,
      internalCostPerDayETB: Number(form.internalCostPerDayETB) || 0,
      currentHourMeter: Number(form.currentHourMeter) || 0,
      nextServiceHours: form.nextServiceHours ? Number(form.nextServiceHours) : null,
      supplierId: form.supplierId && form.supplierId !== "__manual__" ? form.supplierId : null,
      projectId: form.projectId || null,
    };
    const res = editId
      ? await equipmentService.updateEquipment(editId, payload)
      : await equipmentService.createEquipment(payload);
    if (res.success) {
      showToast(editId ? `"${form.name}" updated` : `"${form.name}" registered`);
      setShowFormModal(false);
      loadAll(false);
    } else {
      setErrs({ submit: res.error || "Operation failed" });
    }
    setSaving(false);
  };

  const openReturn = (item) => {
    setReturnTarget(item);
    setReturnForm({
      returnDate: new Date().toISOString().split("T")[0],
      finalHourMeter: String(item.currentHourMeter ?? ""),
      conditionNotes: "Equipment inspected and returned.",
    });
    setShowReturn(true);
  };

  const handleReturn = async (ev) => {
    ev.preventDefault();
    if (!returnTarget) return;
    setReturningNow(true);
    const res = await equipmentService.returnRentedEquipment(returnTarget.id, returnForm);
    if (res.success) {
      setShowReturn(false);
      showToast(`"${returnTarget.name}" returned`);
      loadAll(false);
    } else {
      setError(res.error || "Failed to return equipment");
    }
    setReturningNow(false);
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}" (${item.code})?`)) return;
    const res = await equipmentService.deleteEquipment(item.id);
    if (res.success) {
      showToast("Equipment deleted");
      loadAll(false);
    } else {
      setError(res.error || "Delete failed");
    }
  };

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setActiveTab("ALL");
    setPage(1);
  };

  const isFiltered = Boolean(searchTerm || statusFilter !== "ALL" || categoryFilter !== "ALL" || activeTab !== "ALL");

  const cardSurface = isDark
    ? "bg-[#0d1c33]/90 backdrop-blur-md border-slate-800/90 text-slate-100 shadow-lg shadow-slate-950/30"
    : "bg-white/95 backdrop-blur-md border-slate-200/90 text-slate-900 shadow-sm shadow-slate-200/50";

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-blue-500/40 transition-all ${
    isDark
      ? "bg-[#091526] border-slate-700 text-white placeholder-slate-500"
      : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white"
  }`;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-14">
      <style>{`
        @keyframes eqFadeUp {
          from { opacity: 0; transform: translateY(10px) scale(0.99); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .eq-fade { animation: eqFadeUp 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
      `}</style>

      {toast.show && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white shadow-xl text-xs font-bold animate-in fade-in slide-in-from-top-3">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div className="eq-fade flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-blue-600 via-cyan-500 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/25">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Equipment &amp; Machinery
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Fleet units, rental rates &amp; site allocations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className={`inline-flex rounded-xl p-1 border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-100 border-slate-200"}`}>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === "cards" ? "bg-blue-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === "table" ? "bg-blue-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              <List className="w-3.5 h-3.5" /> Table
            </button>
          </div>

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-md shadow-blue-600/25 transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Equipment</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            label: "Total Fleet",
            value: stats.totalEquipment ?? equipmentList.length,
            sub: `${stats.companyOwnedCount ?? 0} owned · ${stats.rentedCount ?? 0} rented`,
            icon: Truck,
            accent: "from-blue-500 to-cyan-500",
            iconCls: "bg-blue-500/10 text-blue-600 dark:text-cyan-400",
          },
          {
            label: "On Jobsite",
            value: stats.activeOnSite ?? 0,
            sub: `${stats.availableInYard ?? 0} in yard`,
            icon: MapPin,
            accent: "from-emerald-500 to-teal-500",
            iconCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
            valCls: "text-emerald-600 dark:text-emerald-400",
          },
          {
            label: "Daily Burn",
            value: `ETB ${Number(stats.dailyRentalBurnETB || 0).toLocaleString()}`,
            sub: "Active rentals / day",
            icon: Coins,
            accent: "from-amber-500 to-orange-500",
            iconCls: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
            valCls: "text-amber-600 dark:text-amber-400",
          },
          {
            label: "Maintenance",
            value: stats.inMaintenance ?? 0,
            sub: "Under service",
            icon: Wrench,
            accent: "from-rose-500 to-pink-500",
            iconCls: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
            valCls: "text-rose-600 dark:text-rose-400",
          },
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              style={{ animationDelay: `${idx * 45}ms` }}
              className={`eq-fade group relative overflow-hidden rounded-2xl border p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${cardSurface}`}
            >
              <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${kpi.accent}`} />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3 ${kpi.iconCls}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className={`text-xl sm:text-2xl font-black mt-1.5 font-mono truncate ${kpi.valCls || ""}`}>
                {kpi.value}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" />{error}</span>
          <button type="button" onClick={() => setError("")} className="cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Filter Bar */}
      <div className={`eq-fade rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { key: "ALL", label: "All Fleet" },
              { key: "RENTED", label: "Rented" },
              { key: "COMPANY_OWNED", label: "Company-Owned" },
              { key: "RETURNED", label: "Returned" },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setActiveTab(t.key);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  activeTab === t.key
                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-500/25"
                    : isDark
                    ? "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/70"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-slate-400">{processed.length} units</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="Search code, machine, supplier, project..."
              className={`w-full pl-9 pr-3 py-2.5 rounded-xl border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-blue-500/40 ${
                isDark ? "bg-[#091526] border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900 focus:bg-white"
              }`}
            />
          </div>

          <div className="lg:col-span-3">
            <FleetSelect
              value={categoryFilter}
              options={[{ value: "ALL", label: "All Categories" }, ...CATEGORIES]}
              onChange={(v) => {
                setCategoryFilter(v);
                setPage(1);
              }}
              isDark={isDark}
              icon={Wrench}
            />
          </div>

          <div className="lg:col-span-2">
            <FleetSelect
              value={statusFilter}
              options={[
                { value: "ALL", label: "All Status" },
                ...Object.entries(STATUS_CONFIG).map(([k, v]) => ({ value: k, label: v.label })),
              ]}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              isDark={isDark}
            />
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <div className="flex-1">
              <FleetSelect
                value={`${sortField}-${sortAsc ? "asc" : "desc"}`}
                options={[
                  { value: "createdAt-desc", label: "Newest" },
                  { value: "name-asc", label: "Name A–Z" },
                  { value: "rentalRateDailyETB-desc", label: "Rate High–Low" },
                ]}
                onChange={(v) => {
                  const [f, d] = v.split("-");
                  setSortField(f);
                  setSortAsc(d === "asc");
                }}
                isDark={isDark}
              />
            </div>
            {isFiltered && (
              <button
                type="button"
                onClick={resetFilters}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-blue-600 cursor-pointer shrink-0"
                title="Reset filters"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Fleet Grid or Table */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`h-56 rounded-2xl border p-5 animate-pulse ${cardSurface}`} />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className={`rounded-2xl border p-12 text-center ${cardSurface}`}>
          <Truck className="w-10 h-10 mx-auto text-slate-400 mb-2" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">No equipment units found</p>
        </div>
      ) : viewMode === "cards" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {rows.map((item, idx) => {
            const st = STATUS_CONFIG[item.status] || STATUS_CONFIG.AVAILABLE;
            const isRented = item.ownership === "RENTED";
            const rate = isRented ? Number(item.rentalRateDailyETB || 0) : Number(item.internalCostPerDayETB || 0);
            const hrs = Number(item.currentHourMeter || 0);
            const nextSvc = Number(item.nextServiceHours || 0);
            const svcPct = nextSvc > 0 ? Math.min(100, Math.round((hrs / nextSvc) * 100)) : null;

            return (
              <div
                key={item.id}
                onClick={() => setSelected(item)}
                style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
                className={`eq-fade group relative overflow-hidden rounded-2xl border p-5 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:border-blue-500/40 cursor-pointer flex flex-col justify-between ${cardSurface}`}
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${st.bar}`} />

                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                        isRented
                          ? "bg-gradient-to-br from-cyan-500 to-blue-600 text-white"
                          : "bg-gradient-to-br from-indigo-600 to-violet-600 text-white"
                      }`}>
                        {isRented ? <Truck className="w-5 h-5" /> : <Building2 className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-extrabold text-blue-600 dark:text-cyan-400">
                            {item.code}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {isRented ? "Rented" : "Owned"}
                          </span>
                        </div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white truncate group-hover:text-blue-600 dark:group-hover:text-cyan-400 transition-colors">
                          {item.name}
                        </h3>
                      </div>
                    </div>

                    <span className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${st.cls}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                      {st.label}
                    </span>
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2 text-xs">
                    <div className={`rounded-xl p-2.5 border ${isDark ? "bg-[#091526]/70 border-slate-800" : "bg-slate-50 border-slate-200/70"}`}>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Project</span>
                      <span className="font-bold truncate block mt-0.5">
                        {item.projectName || "Yard / Unassigned"}
                      </span>
                    </div>
                    <div className={`rounded-xl p-2.5 border ${isDark ? "bg-[#091526]/70 border-slate-800" : "bg-slate-50 border-slate-200/70"}`}>
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        {isRented ? "Supplier" : "Fuel / Model"}
                      </span>
                      <span className="font-bold truncate block mt-0.5">
                        {isRented ? item.supplierName || "—" : item.model || "Company Fleet"}
                      </span>
                    </div>
                  </div>

                  {svcPct !== null && (
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-1">
                        <span className="inline-flex items-center gap-1"><Gauge className="w-3 h-3" /> Hour Meter</span>
                        <span className="font-mono">{hrs} / {nextSvc} hrs</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${svcPct >= 90 ? "bg-rose-500" : "bg-blue-500"}`}
                          style={{ width: `${svcPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">
                      {isRented ? "Daily Rental" : "Internal Cost"}
                    </span>
                    <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {rate > 0 ? `ETB ${rate.toLocaleString()}/d` : "—"}
                    </span>
                  </div>

                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => setSelected(item)} title="View" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button type="button" onClick={() => openEdit(item)} title="Edit" className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 cursor-pointer">
                      <Pencil className="w-4 h-4" />
                    </button>
                    {isRented && item.status !== "RETURNED" && (
                      <button type="button" onClick={() => openReturn(item)} title="Return / Off-Hire" className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 cursor-pointer">
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    )}
                    <button type="button" onClick={() => handleDelete(item)} title="Delete" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`eq-fade rounded-2xl border overflow-hidden ${cardSurface}`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead className={isDark ? "bg-[#091526]" : "bg-slate-50/90"}>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  <th className="py-3.5 px-4">Unit</th>
                  <th className="py-3.5 px-4">Ownership / Supplier</th>
                  <th className="py-3.5 px-4">Project</th>
                  <th className="py-3.5 px-4 text-right">Daily Rate</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {rows.map((item) => {
                  const st = STATUS_CONFIG[item.status] || STATUS_CONFIG.AVAILABLE;
                  const isRented = item.ownership === "RENTED";
                  const rate = isRented ? Number(item.rentalRateDailyETB || 0) : Number(item.internalCostPerDayETB || 0);
                  return (
                    <tr key={item.id} onClick={() => setSelected(item)} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer">
                      <td className="py-3 px-4">
                        <span className="font-mono text-xs font-bold text-blue-600 dark:text-cyan-400 mr-2">{item.code}</span>
                        <span className="font-bold text-slate-900 dark:text-white">{item.name}</span>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {isRented ? item.supplierName || "Rented" : "Company-Owned"}
                      </td>
                      <td className="py-3 px-4 text-xs">{item.projectName || "Yard"}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {rate > 0 ? `ETB ${rate.toLocaleString()}/d` : "—"}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.cls}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => setSelected(item)} className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 cursor-pointer"><Eye className="w-4 h-4" /></button>
                          <button type="button" onClick={() => openEdit(item)} className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 cursor-pointer"><Pencil className="w-4 h-4" /></button>
                          {isRented && item.status !== "RETURNED" && (
                            <button type="button" onClick={() => openReturn(item)} className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 cursor-pointer"><RotateCcw className="w-4 h-4" /></button>
                          )}
                          <button type="button" onClick={() => handleDelete(item)} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {processed.length > 0 && (
        <div className={`rounded-2xl border px-4 py-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 ${cardSurface}`}>
          <span>
            <strong>{(safePage - 1) * PER_PAGE + 1}</strong>–<strong>{Math.min(safePage * PER_PAGE, processed.length)}</strong> of <strong>{processed.length}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer">
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <span className="font-bold text-blue-600 dark:text-cyan-400 px-2">{safePage} / {totalPages}</span>
            <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer">
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ADD / EDIT EQUIPMENT MODAL */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200" onClick={() => setShowFormModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 text-white flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">{editId ? `Edit ${form.code}` : "Register Equipment"}</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Ownership, daily rate &amp; assignment</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowFormModal(false)} className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {errs.submit && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                  {errs.submit}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { val: "RENTED", label: "Rented / Hired", Icon: Truck },
                  { val: "COMPANY_OWNED", label: "Company-Owned", Icon: Building2 },
                ].map(({ val, label, Icon }) => {
                  const active = form.ownership === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => handleField("ownership", val)}
                      className={`flex items-center justify-center gap-2 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                          : isDark
                          ? "bg-[#091526] border-slate-700 text-slate-300"
                          : "bg-slate-50 border-slate-200 text-slate-700"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold mb-1">Code *</label>
                  <input value={form.code} onChange={(e) => handleField("code", e.target.value)} disabled={Boolean(editId)} className={`${inputCls} font-mono font-bold uppercase`} placeholder="EQ-001" />
                  {errs.code && <p className="text-[11px] text-rose-500 mt-1">{errs.code}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Category *</label>
                  <FleetSelect value={form.category} options={CATEGORIES} onChange={(v) => handleField("category", v)} isDark={isDark} icon={Wrench} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Equipment Name *</label>
                  <input value={form.name} onChange={(e) => handleField("name", e.target.value)} className={inputCls} placeholder="e.g. CAT 320D Excavator" />
                  {errs.name && <p className="text-[11px] text-rose-500 mt-1">{errs.name}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Model / Plate</label>
                  <input value={form.model} onChange={(e) => handleField("model", e.target.value)} className={inputCls} placeholder="e.g. 2022 / ET-4512" />
                </div>

                {form.ownership === "RENTED" ? (
                  <>
                    <div>
                      <label className="block text-xs font-bold mb-1">Rental Supplier *</label>
                      <FleetSelect
                        value={form.supplierId}
                        options={[
                          { value: "", label: "Select supplier" },
                          ...suppliers.map((s) => ({ value: s.id, label: s.name })),
                          { value: "__manual__", label: "Other (Enter name)" },
                        ]}
                        onChange={(v) => handleField("supplierId", v)}
                        isDark={isDark}
                      />
                      {errs.supplierName && <p className="text-[11px] text-rose-500 mt-1">{errs.supplierName}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Supplier Name *</label>
                      <input value={form.supplierName} onChange={(e) => handleField("supplierName", e.target.value)} className={inputCls} placeholder="Supplier company" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Daily Rental Rate (ETB) *</label>
                      <input type="number" min="0" step="any" value={form.rentalRateDailyETB} onChange={(e) => handleField("rentalRateDailyETB", e.target.value)} className={`${inputCls} font-mono font-bold`} placeholder="8500" />
                      {errs.rentalRateDailyETB && <p className="text-[11px] text-rose-500 mt-1">{errs.rentalRateDailyETB}</p>}
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Fuel Terms</label>
                      <FleetSelect
                        value={form.fuelRateType}
                        options={[
                          { value: "DRY_RATE", label: "Dry Rate (No fuel)" },
                          { value: "WET_RATE", label: "Wet Rate (Fuel incl.)" },
                        ]}
                        onChange={(v) => handleField("fuelRateType", v)}
                        isDark={isDark}
                        icon={Fuel}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Rental Start *</label>
                      <input type="date" value={form.rentalStartDate} onChange={(e) => handleField("rentalStartDate", e.target.value)} className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Rental End</label>
                      <input type="date" value={form.rentalEndDate} onChange={(e) => handleField("rentalEndDate", e.target.value)} className={inputCls} />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-bold mb-1">Internal Cost / Day (ETB)</label>
                      <input type="number" min="0" step="any" value={form.internalCostPerDayETB} onChange={(e) => handleField("internalCostPerDayETB", e.target.value)} className={`${inputCls} font-mono font-bold`} placeholder="2500" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">Fuel Terms</label>
                      <FleetSelect
                        value={form.fuelRateType}
                        options={[
                          { value: "DRY_RATE", label: "Dry Rate" },
                          { value: "WET_RATE", label: "Wet Rate" },
                        ]}
                        onChange={(v) => handleField("fuelRateType", v)}
                        isDark={isDark}
                        icon={Fuel}
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-bold mb-1">Assigned Project</label>
                  <FleetSelect
                    value={form.projectId}
                    options={[
                      { value: "", label: "Yard / Unassigned" },
                      ...projects.map((p) => ({ value: p.id, label: `${p.projectCode} — ${p.projectName}` })),
                    ]}
                    onChange={(v) => handleField("projectId", v)}
                    isDark={isDark}
                    icon={MapPin}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Status</label>
                  <FleetSelect
                    value={form.status}
                    options={Object.entries(STATUS_CONFIG).map(([k, v]) => ({ value: k, label: v.label }))}
                    onChange={(v) => handleField("status", v)}
                    isDark={isDark}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowFormModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer">
                  {saving ? "Saving..." : editId ? "Save Changes" : "Register Equipment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAILS MODAL */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200" onClick={() => setSelected(null)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-3xl border p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <span className="font-mono text-xs font-bold text-blue-500">{selected.code}</span>
                <h3 className="text-lg font-black">{selected.name}</h3>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block">Daily Rate</span>
                <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                  ETB {Number(selected.ownership === "RENTED" ? selected.rentalRateDailyETB || 0 : selected.internalCostPerDayETB || 0).toLocaleString()}/d
                </span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block">Ownership</span>
                <span className="font-bold">{selected.ownership === "RENTED" ? "Rented" : "Company-Owned"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block">Supplier</span>
                <span className="font-bold">{selected.supplierName || "Company Fleet"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block">Project</span>
                <span className="font-bold">{selected.projectName || "Yard / Unassigned"}</span>
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setSelected(null)} className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* RETURN / OFF-HIRE MODAL */}
      {showReturn && returnTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setShowReturn(false)}>
          <form onSubmit={handleReturn} onClick={(e) => e.stopPropagation()} className={`w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <h3 className="text-base font-black">Return Rented Equipment · {returnTarget.code}</h3>
            <div>
              <label className="block text-xs font-bold mb-1">Return Date *</label>
              <input type="date" required value={returnForm.returnDate} onChange={(e) => setReturnForm({ ...returnForm, returnDate: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Final Hour Meter</label>
              <input type="number" min="0" step="any" value={returnForm.finalHourMeter} onChange={(e) => setReturnForm({ ...returnForm, finalHourMeter: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Condition Notes</label>
              <textarea rows={2} value={returnForm.conditionNotes} onChange={(e) => setReturnForm({ ...returnForm, conditionNotes: e.target.value })} className={inputCls} />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setShowReturn(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={returningNow} className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer">
                {returningNow ? "Returning..." : "Confirm Return"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
