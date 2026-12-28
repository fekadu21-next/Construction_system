import { useState, useEffect, useMemo } from "react";
import {
  Package,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Layers,
  Eye,
  History,
  Edit3,
  Power,
  X,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowUpDown,
  Wallet,
  FolderPlus,
} from "lucide-react";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { procurementService } from "../../services/procurement/procurementService.js";

const UNIT_OPTIONS = [
  "Bag",
  "Ton",
  "Piece",
  "kg",
  "m²",
  "m³",
  "Roll",
  "Litre",
  "Meter",
  "Box",
  "Bundle",
];

let _cachedInventory = null;

export default function InventoryPage() {
  const { isDark } = useTheme();

  const [materials, setMaterials] = useState(_cachedInventory?.materials || []);
  const [categories, setCategories] = useState(_cachedInventory?.categories || []);
  const [stats, setStats] = useState(
    _cachedInventory?.stats || {
      totalMaterials: 0,
      inStockCount: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      inactiveMaterials: 0,
    }
  );
  const [loading, setLoading] = useState(!_cachedInventory);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Filters & Pagination
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedUnit, setSelectedUnit] = useState("ALL");
  const [sortField, setSortField] = useState("code");
  const [sortAsc, setSortAsc] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [activeMaterial, setActiveMaterial] = useState(null);
  const [stockHistory, setStockHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const initialForm = {
    code: "",
    name: "",
    categoryId: "",
    unit: "Bag",
    unitPrice: "",
    reorderLevel: "50",
    openingQuantity: "",
    openingStockReference: "",
    openingStockNotes: "",
    description: "",
    isActive: true,
  };
  const [formData, setFormData] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});
  const [formSubmitting, setFormSubmitting] = useState(false);

  const [categoryFormData, setCategoryFormData] = useState({ name: "", description: "" });
  const [categorySubmitting, setCategorySubmitting] = useState(false);

  useEffect(() => {
    loadAllData(!_cachedInventory);
  }, []);

  const loadAllData = async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    setError("");
    try {
      const [matRes, catRes, statsRes] = await Promise.all([
        procurementService.getMaterials({ includeInactive: true }),
        procurementService.getCategories(),
        procurementService.getStockStats(),
      ]);

      const nextMats = matRes.success ? matRes.data || [] : materials;
      const nextCats = catRes.success ? catRes.data || [] : categories;
      const nextStats = statsRes.success ? statsRes.data || {} : stats;

      if (matRes.success) setMaterials(nextMats);
      else if (!_cachedInventory) setError(matRes.error || "Failed to load materials");

      if (catRes.success) setCategories(nextCats);
      if (statsRes.success) setStats(nextStats);

      _cachedInventory = { materials: nextMats, categories: nextCats, stats: nextStats };
    } catch {
      if (!_cachedInventory) setError("Network error while loading inventory.");
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 3500);
  };

  const getStockStatus = (material) => {
    const stock = Number(material.currentStock || 0);
    const reorder = Number(material.reorderLevel || 0);
    if (!material.isActive) return { key: "INACTIVE", label: "Inactive", tone: "slate" };
    if (stock <= 0) return { key: "OUT_OF_STOCK", label: "Out of Stock", tone: "rose" };
    if (stock <= reorder) return { key: "LOW_STOCK", label: "Low Stock", tone: "amber" };
    return { key: "IN_STOCK", label: "In Stock", tone: "emerald" };
  };

  const totalInventoryValue = useMemo(
    () =>
      materials.reduce(
        (sum, m) => sum + Number(m.currentStock || 0) * Number(m.unitPrice || 0),
        0
      ),
    [materials]
  );

  const filteredMaterials = useMemo(() => {
    return materials
      .filter((m) => {
        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase().trim();
          const match =
            m.code?.toLowerCase().includes(q) ||
            m.name?.toLowerCase().includes(q) ||
            m.category?.name?.toLowerCase().includes(q) ||
            m.description?.toLowerCase().includes(q);
          if (!match) return false;
        }
        const status = getStockStatus(m);
        if (statusFilter === "IN_STOCK" && status.key !== "IN_STOCK") return false;
        if (statusFilter === "LOW_STOCK" && status.key !== "LOW_STOCK") return false;
        if (statusFilter === "OUT_OF_STOCK" && status.key !== "OUT_OF_STOCK") return false;
        if (statusFilter === "INACTIVE" && m.isActive !== false) return false;
        if (selectedCategory !== "ALL" && m.categoryId !== selectedCategory) return false;
        if (selectedUnit !== "ALL" && m.unit !== selectedUnit) return false;
        return true;
      })
      .sort((a, b) => {
        let valA = a[sortField];
        let valB = b[sortField];
        if (sortField === "category") {
          valA = a.category?.name || "";
          valB = b.category?.name || "";
        } else if (["currentStock", "reorderLevel", "unitPrice"].includes(sortField)) {
          valA = Number(valA || 0);
          valB = Number(valB || 0);
        } else {
          valA = String(valA || "").toLowerCase();
          valB = String(valB || "").toLowerCase();
        }
        if (valA < valB) return sortAsc ? -1 : 1;
        if (valA > valB) return sortAsc ? 1 : -1;
        return 0;
      });
  }, [materials, searchTerm, statusFilter, selectedCategory, selectedUnit, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredMaterials.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedMaterials = useMemo(() => {
    const start = (safePage - 1) * rowsPerPage;
    return filteredMaterials.slice(start, start + rowsPerPage);
  }, [filteredMaterials, safePage]);

  const handleSort = (field) => {
    if (sortField === field) setSortAsc(!sortAsc);
    else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("ALL");
    setSelectedCategory("ALL");
    setSelectedUnit("ALL");
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchTerm.trim() !== "" ||
    statusFilter !== "ALL" ||
    selectedCategory !== "ALL" ||
    selectedUnit !== "ALL";

  const generateMaterialCode = () => {
    let nextNum = materials.length + 1;
    let code = `MAT-${String(nextNum).padStart(3, "0")}`;
    while (materials.some((m) => m.code?.toUpperCase() === code.toUpperCase())) {
      nextNum++;
      code = `MAT-${String(nextNum).padStart(3, "0")}`;
    }
    return code;
  };

  const handleOpenAddModal = () => {
    setFormData({
      ...initialForm,
      code: generateMaterialCode(),
      categoryId: categories[0]?.id || "",
    });
    setFormErrors({});
    setShowAddModal(true);
  };

  const handleOpenEditModal = (material) => {
    setActiveMaterial(material);
    setFormData({
      code: material.code,
      name: material.name,
      categoryId: material.categoryId || "",
      unit: material.unit,
      unitPrice: String(material.unitPrice ?? "0"),
      reorderLevel: String(material.reorderLevel || "0"),
      description: material.description || "",
      isActive: material.isActive,
    });
    setFormErrors({});
    setShowEditModal(true);
  };

  const handleOpenDetailsModal = async (material) => {
    setActiveMaterial(material);
    setShowDetailsModal(true);
    const res = await procurementService.getMaterialById(material.id);
    if (res.success && res.data) setActiveMaterial(res.data);
  };

  const handleOpenHistoryModal = async (material) => {
    setActiveMaterial(material);
    setShowHistoryModal(true);
    setHistoryLoading(true);
    const res = await procurementService.getStockHistory(material.id);
    setStockHistory(res.success ? res.data || [] : material.stockMovements || []);
    setHistoryLoading(false);
  };

  const handleToggleActive = async (material) => {
    const action = material.isActive ? "deactivate" : "reactivate";
    if (!confirm(`Are you sure you want to ${action} "${material.name}" (${material.code})?`)) return;
    const res = await procurementService.updateMaterial(material.id, { isActive: !material.isActive });
    if (res.success) {
      showToast(`${material.code} ${action}d`);
      loadAllData(false);
    } else {
      alert(res.error || `Failed to ${action} material.`);
    }
  };

  const validateForm = (isEdit = false) => {
    const errors = {};
    if (!formData.code?.trim()) errors.code = "Required";
    if (!formData.name?.trim()) errors.name = "Required";
    if (!formData.categoryId) errors.categoryId = "Select a category";
    if (!formData.unit?.trim()) errors.unit = "Required";
    if (formData.reorderLevel === "" || isNaN(Number(formData.reorderLevel)) || Number(formData.reorderLevel) < 0) {
      errors.reorderLevel = "Invalid level";
    }
    if (!isEdit && formData.openingQuantity !== "" && (isNaN(Number(formData.openingQuantity)) || Number(formData.openingQuantity) < 0)) {
      errors.openingQuantity = "Invalid quantity";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveCreate = async (e) => {
    e.preventDefault();
    if (!validateForm(false)) return;
    setFormSubmitting(true);
    try {
      const payload = {
        code: formData.code.trim().toUpperCase(),
        name: formData.name.trim(),
        categoryId: formData.categoryId,
        unit: formData.unit.trim(),
        unitPrice: formData.unitPrice !== "" ? Number(formData.unitPrice) : 0,
        reorderLevel: Number(formData.reorderLevel),
        openingQuantity: formData.openingQuantity ? Number(formData.openingQuantity) : 0,
        openingStockReference: formData.openingStockReference.trim() || "Initial Opening Stock",
        openingStockNotes: formData.openingStockNotes.trim() || undefined,
        description: formData.description.trim() || undefined,
        isActive: formData.isActive,
      };
      const res = await procurementService.createMaterial(payload);
      if (res.success) {
        setShowAddModal(false);
        showToast(`${payload.name} (${payload.code}) registered`);
        loadAllData(false);
      } else {
        setFormErrors({ submit: res.error || "Failed to create material" });
      }
    } catch (err) {
      setFormErrors({ submit: err.message || "Unexpected error" });
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!validateForm(true)) return;
    setFormSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        categoryId: formData.categoryId,
        unit: formData.unit.trim(),
        unitPrice: formData.unitPrice !== "" ? Number(formData.unitPrice) : 0,
        reorderLevel: Number(formData.reorderLevel),
        description: formData.description.trim() || null,
        isActive: formData.isActive,
      };
      const res = await procurementService.updateMaterial(activeMaterial.id, payload);
      if (res.success) {
        setShowEditModal(false);
        showToast(`${payload.name} updated`);
        loadAllData(false);
      } else {
        setFormErrors({ submit: res.error || "Failed to update material" });
      }
    } catch (err) {
      setFormErrors({ submit: err.message || "Unexpected error" });
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    if (!categoryFormData.name.trim()) return;
    setCategorySubmitting(true);
    const res = await procurementService.createCategory({
      name: categoryFormData.name.trim(),
      description: categoryFormData.description.trim() || undefined,
    });
    if (res.success) {
      setShowCategoryModal(false);
      setCategoryFormData({ name: "", description: "" });
      const catRes = await procurementService.getCategories();
      if (catRes.success) {
        setCategories(catRes.data || []);
        setFormData((prev) => ({ ...prev, categoryId: res.data.id }));
      }
      showToast(`Category "${res.data.name}" added`);
    } else {
      alert(res.error || "Failed to create category");
    }
    setCategorySubmitting(false);
  };

  const cardSurface = isDark
    ? "bg-[#0d1c33]/90 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-xs";

  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-sm outline-none focus:ring-2 focus:ring-emerald-500/40 transition-all ${
    isDark ? "bg-[#091526] border-slate-700 text-white placeholder-slate-500" : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:bg-white"
  }`;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-12">
      <style>{`
        @keyframes invFade {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .inv-fade { animation: invFade 0.3s cubic-bezier(0.22, 1, 0.36, 1) both; }
      `}</style>

      {/* Toast */}
      {successMessage && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white shadow-xl text-xs font-bold animate-in fade-in slide-in-from-top-3">
          <CheckCircle2 className="w-4 h-4" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Header */}
      <div className="inv-fade flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Materials &amp; Inventory
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Catalogue pricing, stock balances &amp; reorder thresholds
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className={`hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold ${cardSurface}`}>
            <Wallet className="w-4 h-4 text-emerald-500" />
            <span className="text-slate-500 dark:text-slate-400">Stock Value:</span>
            <span className="font-mono font-black text-emerald-600 dark:text-emerald-400">
              ETB {totalInventoryValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </span>
          </div>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white shadow-md shadow-emerald-600/20 transition-all cursor-pointer active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add Material</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Filter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            key: "ALL",
            label: "Total Materials",
            value: stats.totalMaterials ?? materials.length,
            sub: "Registered catalogue",
            icon: Layers,
            accent: "from-blue-500 to-cyan-500",
            iconCls: "bg-blue-500/10 text-blue-600 dark:text-cyan-400",
            ring: "ring-blue-500",
          },
          {
            key: "IN_STOCK",
            label: "In Stock",
            value: stats.inStockCount ?? 0,
            sub: "Above reorder level",
            icon: CheckCircle2,
            accent: "from-emerald-500 to-teal-500",
            iconCls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
            valCls: "text-emerald-600 dark:text-emerald-400",
            ring: "ring-emerald-500",
          },
          {
            key: "LOW_STOCK",
            label: "Low Stock",
            value: stats.lowStockCount ?? 0,
            sub: "Reorder needed",
            icon: AlertTriangle,
            accent: "from-amber-500 to-orange-500",
            iconCls: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
            valCls: "text-amber-600 dark:text-amber-400",
            ring: "ring-amber-500",
          },
          {
            key: "OUT_OF_STOCK",
            label: "Out of Stock",
            value: stats.outOfStockCount ?? 0,
            sub: "Zero balance",
            icon: XCircle,
            accent: "from-rose-500 to-pink-500",
            iconCls: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
            valCls: "text-rose-600 dark:text-rose-400",
            ring: "ring-rose-500",
          },
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          const active = statusFilter === kpi.key;
          return (
            <button
              key={kpi.key}
              type="button"
              onClick={() => {
                setStatusFilter(kpi.key);
                setCurrentPage(1);
              }}
              style={{ animationDelay: `${idx * 40}ms` }}
              className={`inv-fade group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg cursor-pointer ${cardSurface} ${
                active ? `ring-2 ${kpi.ring}` : ""
              }`}
            >
              <div className={`absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r ${kpi.accent}`} />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                <div className={`h-8 w-8 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110 ${kpi.iconCls}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className={`text-2xl font-black mt-1.5 font-mono ${kpi.valCls || ""}`}>{kpi.value}</p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">{kpi.sub}</p>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300 text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Filter & Table Card */}
      <div className={`inv-fade rounded-2xl border overflow-hidden ${cardSurface}`}>
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search code, material, category..."
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs sm:text-sm outline-none focus:ring-2 focus:ring-emerald-500/40 ${
                isDark ? "bg-[#091526] border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-900"
              }`}
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setCurrentPage(1);
            }}
            className={`px-3 py-2 rounded-xl border text-xs font-bold outline-none ${
              isDark ? "bg-[#091526] border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            value={selectedUnit}
            onChange={(e) => {
              setSelectedUnit(e.target.value);
              setCurrentPage(1);
            }}
            className={`px-3 py-2 rounded-xl border text-xs font-bold outline-none ${
              isDark ? "bg-[#091526] border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <option value="ALL">All Units</option>
            {UNIT_OPTIONS.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className={`px-3 py-2 rounded-xl border text-xs font-bold outline-none ${
              isDark ? "bg-[#091526] border-slate-700 text-white" : "bg-slate-50 border-slate-200 text-slate-700"
            }`}
          >
            <option value="ALL">All Status</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-emerald-600 cursor-pointer"
              title="Reset filters"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead className={isDark ? "bg-[#091526]" : "bg-slate-50/90"}>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <th className="py-3.5 px-4 cursor-pointer" onClick={() => handleSort("code")}>
                  <span className="inline-flex items-center gap-1">Code <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3.5 px-4 cursor-pointer" onClick={() => handleSort("name")}>
                  <span className="inline-flex items-center gap-1">Material <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4 text-right cursor-pointer" onClick={() => handleSort("unitPrice")}>
                  <span className="inline-flex items-center gap-1">Unit Price <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3.5 px-4 text-right cursor-pointer" onClick={() => handleSort("currentStock")}>
                  <span className="inline-flex items-center gap-1">Available Stock <ArrowUpDown className="w-3 h-3" /></span>
                </th>
                <th className="py-3.5 px-4 text-right">Reorder</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan="8" className="py-4 px-4">
                      <div className="h-5 rounded bg-slate-200/70 dark:bg-slate-800/70" />
                    </td>
                  </tr>
                ))
              ) : paginatedMaterials.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500 text-sm font-semibold">
                    No materials found.
                  </td>
                </tr>
              ) : (
                paginatedMaterials.map((mat) => {
                  const st = getStockStatus(mat);
                  const unitP = Number(mat.unitPrice || 0);
                  const stockQty = Number(mat.currentStock || 0);
                  const badgeCls =
                    st.tone === "emerald"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:border-emerald-500/30"
                      : st.tone === "amber"
                      ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30"
                      : st.tone === "rose"
                      ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-400 dark:border-rose-500/30"
                      : "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400";

                  return (
                    <tr key={mat.id} className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${!mat.isActive ? "opacity-60" : ""}`}>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-600 dark:text-cyan-400 whitespace-nowrap">
                        {mat.code}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white">{mat.name}</div>
                        {mat.description && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                            {mat.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {mat.category?.name || "Uncategorized"}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold whitespace-nowrap">
                        {unitP > 0 ? (
                          <span>ETB {unitP.toLocaleString(undefined, { maximumFractionDigits: 2 })}</span>
                        ) : (
                          <span className="text-xs font-normal text-slate-400">Not set</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-mono font-black text-slate-900 dark:text-white">
                          {stockQty.toLocaleString()} <span className="text-[11px] font-semibold text-slate-400">{mat.unit}</span>
                        </div>
                        {unitP > 0 && stockQty > 0 && (
                          <div className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                            ETB {(stockQty * unitP).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {Number(mat.reorderLevel).toLocaleString()} {mat.unit}
                      </td>
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeCls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => handleOpenDetailsModal(mat)} title="View Details" className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => handleOpenHistoryModal(mat)} title="Stock History" className="p-1.5 rounded-lg text-slate-500 hover:text-cyan-600 hover:bg-cyan-50 dark:hover:bg-slate-800 cursor-pointer">
                            <History className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => handleOpenEditModal(mat)} title="Edit Material" className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 cursor-pointer">
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => handleToggleActive(mat)} title={mat.isActive ? "Deactivate" : "Reactivate"} className={`p-1.5 rounded-lg cursor-pointer ${mat.isActive ? "text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800" : "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800"}`}>
                            <Power className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filteredMaterials.length > 0 && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              <strong>{(safePage - 1) * rowsPerPage + 1}</strong>–<strong>{Math.min(safePage * rowsPerPage, filteredMaterials.length)}</strong> of <strong>{filteredMaterials.length}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" disabled={safePage <= 1} onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer">
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <span className="font-bold text-emerald-600 dark:text-cyan-400 px-2">{safePage} / {totalPages}</span>
              <button type="button" disabled={safePage >= totalPages} onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold disabled:opacity-40 cursor-pointer">
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ADD MATERIAL MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200" onClick={() => setShowAddModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black">Register Material</h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Catalogue details, unit price &amp; initial stock</p>
                </div>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCreate} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {formErrors.submit && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                  {formErrors.submit}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold mb-1">Material Code *</label>
                  <input type="text" value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })} className={`${inputCls} font-mono font-bold uppercase`} placeholder="MAT-001" />
                  {formErrors.code && <p className="text-[11px] text-rose-500 mt-1">{formErrors.code}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Category *</label>
                  <div className="flex gap-1.5">
                    <select value={formData.categoryId} onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })} className={`${inputCls} flex-1 font-semibold`}>
                      <option value="">Select category</option>
                      {categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                    </select>
                    <button type="button" onClick={() => setShowCategoryModal(true)} className="px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="New Category">
                      <FolderPlus className="w-4 h-4 text-emerald-500" />
                    </button>
                  </div>
                  {formErrors.categoryId && <p className="text-[11px] text-rose-500 mt-1">{formErrors.categoryId}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Material Name *</label>
                  <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className={inputCls} placeholder="e.g. OPC Portland Cement 42.5R" />
                  {formErrors.name && <p className="text-[11px] text-rose-500 mt-1">{formErrors.name}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Unit *</label>
                  <select value={formData.unit} onChange={(e) => setFormData({ ...formData, unit: e.target.value })} className={`${inputCls} font-semibold`}>
                    {UNIT_OPTIONS.map((u) => (<option key={u} value={u}>{u}</option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Unit Price (ETB) *</label>
                  <input type="number" min="0" step="any" value={formData.unitPrice} onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })} className={`${inputCls} font-mono font-bold`} placeholder="850" />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Reorder Level *</label>
                  <input type="number" min="0" step="any" value={formData.reorderLevel} onChange={(e) => setFormData({ ...formData, reorderLevel: e.target.value })} className={`${inputCls} font-mono font-bold`} placeholder="50" />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Opening Stock (Optional)</label>
                  <input type="number" min="0" step="any" value={formData.openingQuantity} onChange={(e) => setFormData({ ...formData, openingQuantity: e.target.value })} className={`${inputCls} font-mono font-bold`} placeholder="0" />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Description (Optional)</label>
                  <input type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className={inputCls} placeholder="Grade, size, or specification..." />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={formSubmitting} className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer">
                  {formSubmitting ? "Saving..." : "Register Material"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT MATERIAL MODAL */}
      {showEditModal && activeMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200" onClick={() => setShowEditModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">Edit {activeMaterial.code}</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Update unit price, threshold &amp; details</p>
              </div>
              <button type="button" onClick={() => setShowEditModal(false)} className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-3.5">
              {formErrors.submit && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 text-xs font-bold">{formErrors.submit}</div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1">Material Name *</label>
                <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className={inputCls} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Category *</label>
                  <select value={formData.categoryId} onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })} className={`${inputCls} font-semibold`}>
                    {categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Unit *</label>
                  <select value={formData.unit} onChange={(e) => setFormData({ ...formData, unit: e.target.value })} className={`${inputCls} font-semibold`}>
                    {UNIT_OPTIONS.map((u) => (<option key={u} value={u}>{u}</option>))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Unit Price (ETB)</label>
                  <input type="number" min="0" step="any" value={formData.unitPrice} onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })} className={`${inputCls} font-mono font-bold`} />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Reorder Level *</label>
                  <input type="number" min="0" step="any" value={formData.reorderLevel} onChange={(e) => setFormData({ ...formData, reorderLevel: e.target.value })} className={`${inputCls} font-mono font-bold`} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Description</label>
                <input type="text" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className={inputCls} />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">Cancel</button>
                <button type="submit" disabled={formSubmitting} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer">
                  {formSubmitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAILS MODAL */}
      {showDetailsModal && activeMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setShowDetailsModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-lg rounded-3xl border p-6 shadow-2xl space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <span className="font-mono text-xs font-bold text-emerald-500">{activeMaterial.code}</span>
                <h3 className="text-lg font-black">{activeMaterial.name}</h3>
              </div>
              <button type="button" onClick={() => setShowDetailsModal(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className={`p-3 rounded-xl border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block">Unit Price</span>
                <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                  {Number(activeMaterial.unitPrice || 0) > 0 ? `ETB ${Number(activeMaterial.unitPrice).toLocaleString()}` : "Not set"}
                </span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block">Available Stock</span>
                <span className="text-sm font-black font-mono">{Number(activeMaterial.currentStock || 0).toLocaleString()} {activeMaterial.unit}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block">Category</span>
                <span className="font-bold">{activeMaterial.category?.name || "Uncategorized"}</span>
              </div>
              <div className={`p-3 rounded-xl border ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                <span className="text-slate-400 block">Reorder Level</span>
                <span className="font-mono font-bold">{Number(activeMaterial.reorderLevel || 0).toLocaleString()} {activeMaterial.unit}</span>
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setShowDetailsModal(false)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* HISTORY MODAL */}
      {showHistoryModal && activeMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setShowHistoryModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className={`w-full max-w-2xl rounded-3xl border p-6 shadow-2xl space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-black">Stock Movements · {activeMaterial.code}</h3>
              <button type="button" onClick={() => setShowHistoryModal(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {historyLoading ? (
                <p className="py-8 text-center text-xs text-slate-400">Loading history...</p>
              ) : stockHistory.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">No stock movements recorded.</p>
              ) : (
                stockHistory.map((mov) => (
                  <div key={mov.id} className={`p-3 rounded-xl border flex items-center justify-between text-xs ${isDark ? "bg-[#091526] border-slate-800" : "bg-slate-50 border-slate-200"}`}>
                    <div>
                      <span className="font-bold">{mov.movementType}</span>
                      <span className="text-slate-400 ml-2 font-mono">{mov.reference || mov.sivNumber || "—"}</span>
                      <div className="text-[11px] text-slate-500 mt-0.5">{mov.notes || "—"}</div>
                    </div>
                    <div className="text-right font-mono font-bold">
                      <span>{Number(mov.quantity).toLocaleString()} {activeMaterial.unit}</span>
                      <div className="text-[10px] text-slate-400">{new Date(mov.createdAt).toLocaleDateString()}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUICK CATEGORY MODAL */}
      {showCategoryModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs" onClick={() => setShowCategoryModal(false)}>
          <form onSubmit={handleSaveCategory} onClick={(e) => e.stopPropagation()} className={`w-full max-w-sm rounded-3xl border p-6 shadow-2xl space-y-4 ${isDark ? "bg-[#0d1c33] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900"}`}>
            <h3 className="text-base font-black">New Category</h3>
            <input type="text" required value={categoryFormData.name} onChange={(e) => setCategoryFormData({ ...categoryFormData, name: e.target.value })} placeholder="Category name (e.g. Cement)" className={inputCls} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCategoryModal(false)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={categorySubmitting} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer">{categorySubmitting ? "Adding..." : "Add"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
