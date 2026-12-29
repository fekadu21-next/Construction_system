import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  Briefcase,
  Building2,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext.jsx";
import { useTheme } from "../contexts/ThemeContext.jsx";
import { authService } from "../services/authService.js";
import { getRoleLabel } from "../constants/roles.js";

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "BM";

const ROLE_PROFILE_CONFIG = {
  "project-manager": {
    roleLabel: "Project Manager",
    scopeLabel: "Project Delivery & Team Control",
    subtitle: "Manage your personal profile, profile photo, contact credentials, and account security.",
    accent: "#2563eb",
    accentTo: "#2daebf",
    settingsPath: "/project-manager/settings",
    notificationsPath: "/project-manager/notifications",
    defaultJobPosition: "Project Manager",
    authorized: [
      "Plan projects, schedules, milestones, and site activities",
      "Approve or partially approve material and equipment requests",
      "Allocate materials and equipment to activities and release unused assignments",
      "Review site reports, progress updates, and budget utilization",
      "Coordinate project teams and monitor assigned project performance",
      "Receive real-time alerts for requests, deliveries, usage, and budget updates",
    ],
    restricted: [
      "Cannot create or archive organization projects (GM only)",
      "Cannot directly receive stock or issue warehouse materials (Procurement/Store only)",
      "Cannot post financial ledger entries or process payroll (Accountant/HR only)",
      "Cannot approve own budget revisions or organization-level changes (GM only)",
      "Cannot access projects outside your managed or assigned portfolio",
      "Cannot modify system roles or user permissions",
    ],
  },
  "site-engineer": {
    roleLabel: "Site Engineer",
    scopeLabel: "Field Operations & Site Control",
    subtitle: "Manage your personal profile, profile photo, contact credentials, and account security.",
    accent: "#0ea5e9",
    accentTo: "#2563eb",
    settingsPath: "/site-engineer/settings",
    notificationsPath: "/site-engineer/notifications",
    defaultJobPosition: "Site Engineer",
    authorized: [
      "View assigned projects, schedules, milestones, and site activities",
      "Execute and update assigned task progress (0–100%)",
      "Log daily site activities, site diary entries, and field observations",
      "Request materials and equipment for assigned activities",
      "Record equipment usage, confirm deliveries, and report site conditions",
      "Submit progress reports and respond to clarifications from the Project Manager",
    ],
    restricted: [
      "Cannot create or archive organization projects (GM only)",
      "Cannot approve own material or equipment requests (PM only)",
      "Cannot directly adjust warehouse stock levels (Procurement only)",
      "Cannot register workers or change pay rates (HR only)",
      "Cannot view financial ledgers or accounts (Accountant only)",
      "Cannot access unassigned projects or other engineers' records",
    ],
  },
};

export default function MyProfilePanel({ roleKey }) {
  const config = ROLE_PROFILE_CONFIG[roleKey] || ROLE_PROFILE_CONFIG["site-engineer"];
  const { user, updateUserData, checkAuth } = useAuth();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const emptyForm = {
    fullName: "",
    phone: "",
    jobPosition: "",
    department: "",
    address: "",
  };

  const [profileForm, setProfileForm] = useState(emptyForm);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    if (!user) return;
    setProfileForm({
      fullName: user.fullName || "",
      phone: user.phone || "",
      jobPosition: user.jobPosition || "",
      department: user.department || "",
      address: user.address || "",
    });
    setPhotoPreview(user.profilePhotoUrl || null);
  }, [user]);

  const passwordStrength = useMemo(() => {
    if (!newPassword) return { score: 0, label: "", color: "#64748b" };
    let score = 0;
    if (newPassword.length >= 6) score += 1;
    if (newPassword.length >= 10) score += 1;
    if (/[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword)) score += 1;
    if (/[^A-Za-z0-9]/.test(newPassword)) score += 1;
    if (score <= 1) return { score: 1, label: "Weak", color: "#ff5c00" };
    if (score === 2) return { score: 2, label: "Fair", color: "#f59e0b" };
    if (score === 3) return { score: 3, label: "Good", color: "#2563eb" };
    return { score: 4, label: "Strong", color: "#16a34a" };
  }, [newPassword]);

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  const inputClass = `w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:outline-none focus:border-[#2563eb] ${
    isDark
      ? "bg-slate-950/70 border-slate-800 text-white placeholder-slate-500"
      : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
  }`;

  const applyUpdatedUser = (data, fallback = {}) => {
    updateUserData({
      fullName: data?.fullName ?? fallback.fullName,
      phone: data?.phone ?? fallback.phone,
      jobPosition: data?.jobPosition ?? fallback.jobPosition,
      department: data?.department ?? fallback.department,
      address: data?.address ?? fallback.address,
      profilePhotoUrl:
        data?.profilePhotoUrl !== undefined ? data.profilePhotoUrl : fallback.profilePhotoUrl,
    });
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (file.size > 5 * 1024 * 1024) {
      setProfileError("Photo size must be less than 5MB.");
      setProfileSuccess("");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setProfileError("Please select an image file (PNG, JPG, WebP).");
      setProfileSuccess("");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64Photo = reader.result;
      setPhotoPreview(base64Photo);
      setProfileSaving(true);
      setProfileError("");
      setProfileSuccess("");
      try {
        const res = await authService.updateProfile({ profilePhotoUrl: base64Photo });
        if (res.success) {
          applyUpdatedUser(res.data, { profilePhotoUrl: base64Photo });
          setProfileSuccess("Profile photo updated.");
          setTimeout(() => setProfileSuccess(""), 4000);
        } else {
          setPhotoPreview(user?.profilePhotoUrl || null);
          setProfileError(res.error || "Failed to update profile photo.");
        }
      } catch {
        setPhotoPreview(user?.profilePhotoUrl || null);
        setProfileError("Error saving photo.");
      } finally {
        setProfileSaving(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async () => {
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess("");
    try {
      const res = await authService.updateProfile({ profilePhotoUrl: null });
      if (res.success) {
        setPhotoPreview(null);
        applyUpdatedUser(res.data, { profilePhotoUrl: null });
        setProfileSuccess("Profile photo removed.");
        setTimeout(() => setProfileSuccess(""), 4000);
      } else {
        setProfileError(res.error || "Failed to remove photo.");
      }
    } catch {
      setProfileError("Error removing photo.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    if (!profileForm.fullName.trim()) {
      setProfileError("Full name is required.");
      return;
    }

    setProfileSaving(true);
    try {
      const res = await authService.updateProfile({
        fullName: profileForm.fullName.trim(),
        phone: profileForm.phone.trim() || null,
        jobPosition: profileForm.jobPosition.trim() || null,
        department: profileForm.department.trim() || null,
        address: profileForm.address.trim() || null,
      });
      if (res.success) {
        applyUpdatedUser(res.data, profileForm);
        setProfileSuccess("Profile details updated successfully.");
        setTimeout(() => setProfileSuccess(""), 4000);
        if (checkAuth) await checkAuth();
      } else {
        setProfileError(res.error || "Failed to update profile.");
      }
    } catch {
      setProfileError("Error saving profile changes.");
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await authService.changePassword(currentPassword, newPassword);
      if (res.success) {
        setPasswordSuccess("Password updated successfully.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => setPasswordSuccess(""), 4000);
      } else {
        setPasswordError(res.error || "Failed to change password.");
      }
    } catch {
      setPasswordError("Error updating password.");
    } finally {
      setPasswordSaving(false);
    }
  };

  const displayName = user?.fullName || config.roleLabel;

  return (
    <div className="space-y-7 pb-12 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border font-mono"
              style={{
                color: config.accent,
                borderColor: `${config.accent}40`,
                backgroundColor: `${config.accent}15`,
              }}
            >
              {config.roleLabel} Account
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
            <User className="w-6 h-6" style={{ color: config.accent }} />
            <span>My Profile</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            {config.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(config.notificationsPath)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              isDark
                ? "border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200"
                : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-xs"
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notifications</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(config.settingsPath)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
              isDark
                ? "border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200"
                : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-xs"
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>
      </div>

      {/* Identity Hero Card */}
      <div className={`relative overflow-hidden rounded-3xl border ${cardSurface}`}>
        <div
          className="h-24 border-b border-slate-200/50 dark:border-slate-800/70"
          style={{
            background: `linear-gradient(90deg, ${config.accent}33, ${config.accentTo}22, transparent)`,
          }}
        />
        <div className="px-6 sm:px-8 pb-7 -mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5">
            <div className="relative group shrink-0">
              <div
                className="h-24 w-24 rounded-3xl text-white font-black flex items-center justify-center text-3xl shadow-xl ring-4 ring-white dark:ring-slate-900 overflow-hidden"
                style={{
                  background: `linear-gradient(135deg, ${config.accent}, ${config.accentTo})`,
                }}
              >
                {photoPreview ? (
                  <img src={photoPreview} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  getInitials(displayName)
                )}
              </div>

              <label
                className="absolute -bottom-1.5 -right-1.5 p-2 rounded-xl text-white shadow-lg cursor-pointer transition-transform group-hover:scale-105"
                style={{ backgroundColor: config.accent }}
                title="Upload Profile Photo"
              >
                <Camera className="w-3.5 h-3.5" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="text-center sm:text-left space-y-1.5 pb-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h2 className="text-xl font-black tracking-tight">{displayName}</h2>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-black border"
                  style={{
                    color: config.accent,
                    borderColor: `${config.accent}50`,
                    backgroundColor: `${config.accent}15`,
                  }}
                >
                  {getRoleLabel(user?.role) || config.roleLabel}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-slate-400 font-medium">
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" style={{ color: config.accentTo }} />
                  {user?.email}
                </span>
                <span className="flex items-center gap-1 text-[#16a34a] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {config.scopeLabel}
                </span>
              </div>
            </div>
          </div>

          {photoPreview && (
            <button
              type="button"
              disabled={profileSaving}
              onClick={handleRemovePhoto}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white text-xs font-bold transition-all cursor-pointer self-center sm:self-end disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Photo</span>
            </button>
          )}
        </div>
      </div>

      {/* Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Information */}
        <form
          onSubmit={handleProfileSubmit}
          className={`relative overflow-hidden rounded-3xl border p-6 sm:p-7 space-y-5 flex flex-col justify-between ${cardSurface}`}
        >
          <div
            className="absolute top-0 left-0 right-0 h-1"
            style={{ background: `linear-gradient(90deg, ${config.accent}, ${config.accentTo}, transparent)` }}
          />
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <span
                className="p-2.5 rounded-2xl"
                style={{ backgroundColor: `${config.accent}20`, color: config.accent }}
              >
                <User className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-black">Personal Information</h2>
                <p className="text-xs text-slate-400">Update your display name, contact, and role details</p>
              </div>
            </div>

            {profileSuccess && (
              <div className="p-3 rounded-xl border border-[#16a34a]/30 bg-[#16a34a]/10 text-[#16a34a] text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{profileSuccess}</span>
              </div>
            )}
            {profileError && (
              <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{profileError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })}
                    placeholder="Enter full name"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Official Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={user?.email || ""}
                    disabled
                    className={`${inputClass} opacity-65 cursor-not-allowed`}
                  />
                  <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Account email is managed by the system administrator.
                </span>
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                    placeholder="+251 9XX XXX XXX"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Job Position
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={profileForm.jobPosition}
                    onChange={(e) => setProfileForm({ ...profileForm, jobPosition: e.target.value })}
                    placeholder={config.defaultJobPosition}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Department
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={profileForm.department}
                    onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                    placeholder="e.g. Project Delivery / Site Operations"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Address
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={profileForm.address}
                    onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                    placeholder="City / Office location"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={profileSaving}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#16a34a] hover:bg-emerald-600 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{profileSaving ? "Saving..." : "Save Profile"}</span>
          </button>
        </form>

        {/* Security & Password */}
        <form
          onSubmit={handlePasswordSubmit}
          className={`relative overflow-hidden rounded-3xl border p-6 sm:p-7 space-y-5 flex flex-col justify-between ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff5c00] via-[#2563eb] to-transparent" />
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-[#ff5c00]/15 text-[#ff5c00]">
                  <KeyRound className="w-4 h-4" />
                </span>
                <div>
                  <h2 className="text-base font-black">Security &amp; Password</h2>
                  <p className="text-xs text-slate-400">Rotate your credentials regularly</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-400 hover:text-[#2563eb] cursor-pointer"
                title={showPassword ? "Hide Passwords" : "Show Passwords"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {passwordSuccess && (
              <div className="p-3 rounded-xl border border-[#16a34a]/30 bg-[#16a34a]/10 text-[#16a34a] text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{passwordSuccess}</span>
              </div>
            )}
            {passwordError && (
              <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Current Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className={inputClass}
                  />
                </div>

                {newPassword && (
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((level) => (
                        <div
                          key={level}
                          className="h-1.5 rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              passwordStrength.score >= level
                                ? passwordStrength.color
                                : isDark
                                ? "#1e293b"
                                : "#e2e8f0",
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-[10px] font-black" style={{ color: passwordStrength.color }}>
                      Strength: {passwordStrength.label}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Confirm New Password
                </label>
                <div className="relative">
                  <Sparkles className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={passwordSaving}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white text-xs font-bold shadow-md shadow-blue-600/20 transition-all cursor-pointer disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{passwordSaving ? "Updating..." : "Update Password"}</span>
          </button>
        </form>
      </div>

      {/* Role Authority & Permissions Guide */}
      <div className={`relative overflow-hidden rounded-3xl border p-6 sm:p-7 ${cardSurface}`}>
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-blue-500 to-transparent" />
        <div className="flex items-center gap-3 mb-5">
          <span className="p-2.5 rounded-2xl bg-emerald-500/15 text-emerald-500">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-base font-black">Role Permissions &amp; System Boundaries</h2>
            <p className="text-xs text-slate-400">
              Your account is configured with the following {config.roleLabel.toLowerCase()} responsibilities and safeguards
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/5">
            <p className="font-extrabold text-emerald-600 dark:text-emerald-400 mb-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>Authorized Responsibilities</span>
            </p>
            <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
              {config.authorized.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-emerald-500 mt-0.5">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/5">
            <p className="font-extrabold text-rose-600 dark:text-rose-400 mb-2 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              <span>System Restrictions &amp; Safeguards</span>
            </p>
            <ul className="space-y-1.5 text-slate-600 dark:text-slate-300">
              {config.restricted.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-rose-500 mt-0.5">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
