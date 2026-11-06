import { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { authService } from "../../services/authService.js";
import { projectManagerService } from "../../services/projectManagerService.js";
import {
  User,
  ShieldCheck,
  KeyRound,
  Building2,
  Lock,
  Phone,
  MapPin,
  Mail,
  Briefcase,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Sparkles,
} from "lucide-react";

export default function ProfileSettingsView({ defaultTab = "PERSONAL" }) {
  const { user, changePassword, checkAuth, updateUserData } = useAuth();
  const { isDark } = useTheme();

  const [activeTab, setActiveTab] = useState(
    user?.mustChangePassword ? "PASSWORD" : defaultTab
  );

  // Profile Form state
  const [personalForm, setPersonalForm] = useState({
    fullName: user?.fullName || "",
    phone: user?.phone || "",
    address: user?.address || "",
    profilePhotoUrl: user?.profilePhotoUrl || "",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileError, setProfileError] = useState("");

  // Password Form state
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // PM Request Site Engineer Modal state
  const [showStaffRequestModal, setShowStaffRequestModal] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [numEngineers, setNumEngineers] = useState(1);
  const [requestReason, setRequestReason] = useState("");
  const [requestUrgency, setRequestUrgency] = useState("MEDIUM");
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  const [requestSuccess, setRequestSuccess] = useState("");
  const [requestError, setRequestError] = useState("");

  useEffect(() => {
    if (user) {
      setPersonalForm({
        fullName: user.fullName || "",
        phone: user.phone || "",
        address: user.address || "",
        profilePhotoUrl: user.profilePhotoUrl || "",
      });
      if (user.assignedProjects && user.assignedProjects.length > 0 && !selectedProjectId) {
        setSelectedProjectId(user.assignedProjects[0].id);
      }
    }
  }, [user]);

  // Handle Personal Info Update
  const handlePersonalSubmit = async (e) => {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");
    setProfileSaving(true);

    try {
      const payload = {
        fullName: personalForm.fullName.trim(),
        phone: personalForm.phone.trim() || undefined,
        address: personalForm.address.trim() || undefined,
        profilePhotoUrl: personalForm.profilePhotoUrl.trim() || undefined,
      };

      const res = await authService.updateProfile(payload);
      if (res.success) {
        setProfileSuccess("Personal profile updated successfully!");
        updateUserData(res.data);
        await checkAuth();
        setTimeout(() => setProfileSuccess(""), 4000);
      } else {
        setProfileError(res.error || "Failed to update profile details.");
      }
    } catch (err) {
      setProfileError(err.message || "An unexpected error occurred while saving profile.");
    } finally {
      setProfileSaving(false);
    }
  };

  // Handle Password Change
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!passwordForm.currentPassword) {
      setPasswordError("Please enter your current temporary or active password.");
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters long.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New password and confirm password do not match.");
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await changePassword(
        passwordForm.currentPassword,
        passwordForm.newPassword
      );

      if (res.success) {
        setPasswordSuccess("Password updated successfully! Your account is now secured.");
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        await checkAuth();
        setTimeout(() => setPasswordSuccess(""), 5000);
      } else {
        setPasswordError(res.error || "Password change failed. Check your current password.");
      }
    } catch (err) {
      setPasswordError(err.message || "An unexpected error occurred.");
    } finally {
      setPasswordSaving(false);
    }
  };

  // Handle PM Site Engineer Request
  const handleStaffRequestSubmit = async (e) => {
    e.preventDefault();
    setRequestError("");
    setRequestSuccess("");

    if (!selectedProjectId) {
      setRequestError("Please select a project.");
      return;
    }
    if (!requestReason.trim()) {
      setRequestError("Please provide a reason/justification for the request.");
      return;
    }

    setRequestSubmitting(true);
    try {
      const res = await projectManagerService.requestSiteEngineer(selectedProjectId, {
        numberOfEngineers: parseInt(numEngineers, 10) || 1,
        reason: requestReason.trim(),
        urgency: requestUrgency,
      });

      if (res.success) {
        setRequestSuccess("Request submitted to General Manager successfully!");
        setRequestReason("");
        setNumEngineers(1);
        setTimeout(() => {
          setShowStaffRequestModal(false);
          setRequestSuccess("");
        }, 2000);
      } else {
        setRequestError(res.error || "Failed to submit request.");
      }
    } catch (err) {
      setRequestError("An unexpected error occurred while submitting request.");
    } finally {
      setRequestSubmitting(false);
    }
  };

  const isPM = user?.role?.name === "PROJECT_MANAGER";
  const isSE = user?.role?.name === "SITE_ENGINEER";
  const assignedProjects = user?.assignedProjects || [];

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16">
      {/* Temporary Password Warning Banner */}
      {user?.mustChangePassword && (
        <div className="p-4 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md shadow-amber-500/10 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black">Temporary Password Active</p>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                Your account was created with a temporary password. Please change it to your own personal password to protect your account.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab("PASSWORD")}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm transition-all shrink-0"
          >
            Update Password Now →
          </button>
        </div>
      )}

      {/* Main Profile Header Card */}
      <div
        className={`p-6 sm:p-8 rounded-3xl border ${
          isDark ? "bg-[#0c1830] border-slate-800" : "bg-white border-slate-200/90 shadow-sm"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-5">
            <div className="h-20 w-20 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-500 text-white font-black text-2xl flex items-center justify-center shadow-lg shadow-blue-500/25 ring-4 ring-blue-500/10 shrink-0 overflow-hidden">
              {user?.profilePhotoUrl ? (
                <img
                  src={user.profilePhotoUrl}
                  alt={user?.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                user?.fullName?.charAt(0).toUpperCase() || "U"
              )}
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-black text-slate-900 dark:text-white">
                  {user?.fullName || "Employee Profile"}
                </h1>
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                  {user?.employeeId || "EMP-OFFICIAL"}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-2 flex-wrap text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-bold border ${
                    isPM
                      ? "bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                      : isSE
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                      : "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {user?.role?.name?.replace(/_/g, " ") || "STAFF"}
                </span>

                <span className="text-slate-500 dark:text-slate-400">
                  {user?.jobPosition || (isPM ? "Project Manager" : isSE ? "Site Engineer" : "Employee")}
                </span>

                {user?.department && (
                  <span className="text-slate-400">
                    • {user.department}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Action for PM to request Site Engineers */}
          {isPM && (
            <button
              onClick={() => setShowStaffRequestModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-bold border border-blue-200 dark:border-blue-800 shadow-xs transition-all active:scale-95 shrink-0"
            >
              <span>👷‍♂️</span>
              <span>Request Site Engineer</span>
            </button>
          )}
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 pt-6 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab("PERSONAL")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === "PERSONAL"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <User className="w-4 h-4" />
            <span>Personal Information</span>
          </button>

          <button
            onClick={() => setActiveTab("PROFESSIONAL")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === "PROFESSIONAL"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Professional & Role Info</span>
          </button>

          <button
            onClick={() => setActiveTab("PROJECTS")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === "PROJECTS"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Assigned Projects ({assignedProjects.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("PASSWORD")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === "PASSWORD"
                ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Password & Security</span>
          </button>
        </div>
      </div>

      {/* ======================================================================= */}
      {/* TAB 1: PERSONAL INFORMATION                                             */}
      {/* ======================================================================= */}
      {activeTab === "PERSONAL" && (
        <div
          className={`p-6 sm:p-8 rounded-3xl border ${
            isDark ? "bg-[#0c1830] border-slate-800" : "bg-white border-slate-200/90 shadow-sm"
          }`}
        >
          <div className="mb-6">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Personal Information
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Update your permitted contact information and profile details.
            </p>
          </div>

          {profileSuccess && (
            <div className="p-4 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 mb-6">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{profileSuccess}</span>
            </div>
          )}

          {profileError && (
            <div className="p-4 rounded-xl text-xs font-bold bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center gap-2 mb-6">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{profileError}</span>
            </div>
          )}

          <form onSubmit={handlePersonalSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    required
                    value={personalForm.fullName}
                    onChange={(e) =>
                      setPersonalForm({ ...personalForm, fullName: e.target.value })
                    }
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Email (Read-Only) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Email Address (Official & Read-Only)
                  </label>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    type="email"
                    disabled
                    value={user?.email || ""}
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/40 text-slate-500 cursor-not-allowed"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Email serves as your official login username and cannot be altered without GM approval.
                </p>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Phone className="w-4 h-4" />
                  </span>
                  <input
                    type="tel"
                    placeholder="+251 911 000000"
                    value={personalForm.phone}
                    onChange={(e) =>
                      setPersonalForm({ ...personalForm, phone: e.target.value })
                    }
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Address */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Residential / Office Address
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    placeholder="e.g. Bole Subcity, Addis Ababa"
                    value={personalForm.address}
                    onChange={(e) =>
                      setPersonalForm({ ...personalForm, address: e.target.value })
                    }
                    className="w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              {/* Profile Photo URL */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Profile Photo URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://example.com/photo.jpg"
                  value={personalForm.profilePhotoUrl}
                  onChange={(e) =>
                    setPersonalForm({ ...personalForm, profilePhotoUrl: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                disabled={profileSaving}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] disabled:opacity-50"
              >
                {profileSaving ? "Saving Changes..." : "Save Personal Info"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ======================================================================= */}
      {/* TAB 2: PROFESSIONAL INFORMATION (READ-ONLY)                             */}
      {/* ======================================================================= */}
      {activeTab === "PROFESSIONAL" && (
        <div
          className={`p-6 sm:p-8 rounded-3xl border ${
            isDark ? "bg-[#0c1830] border-slate-800" : "bg-white border-slate-200/90 shadow-sm"
          }`}
        >
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Professional Credentials & Corporate Data
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Official employee identification, job designation, and organizational records.
              </p>
            </div>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Read-Only
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {/* Employee ID */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Official Employee ID
              </span>
              <span className="font-mono text-base font-black text-blue-600 dark:text-cyan-400 mt-1 block">
                {user?.employeeId || "EMP-OFFICIAL"}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Corporate identification code
              </span>
            </div>

            {/* Job Position */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Job Position / Title
              </span>
              <span className="font-bold text-slate-900 dark:text-white text-sm mt-1 block">
                {user?.jobPosition || (isPM ? "Project Manager" : isSE ? "Site Engineer" : "Technical Staff")}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Designated corporate role
              </span>
            </div>

            {/* Department */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Department
              </span>
              <span className="font-bold text-slate-900 dark:text-white text-sm mt-1 block">
                {user?.department || "Operations & Construction Delivery"}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Functional operating unit
              </span>
            </div>

            {/* System Access Role */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                System Role & Permissions
              </span>
              <span className="font-bold text-slate-900 dark:text-white text-sm mt-1 block">
                {user?.role?.name?.replace(/_/g, " ") || "USER"}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Role-based access boundaries enforced
              </span>
            </div>

            {/* Account Status */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Corporate Employment Status
              </span>
              <span className="inline-flex items-center gap-1.5 font-bold text-xs mt-1 text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Active Personnel
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Authorized for construction assignment
              </span>
            </div>

            {/* Member Since */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Registration Date
              </span>
              <span className="font-bold text-slate-900 dark:text-white text-sm mt-1 block">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "Active Member"}
              </span>
              <span className="text-[11px] text-slate-400 mt-1 block">
                System onboarding timestamp
              </span>
            </div>
          </div>

          <div className="mt-6 p-4 rounded-2xl border border-blue-100 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 text-xs text-blue-900 dark:text-blue-300 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-cyan-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Administrative Governance Notice</p>
              <p className="mt-0.5 text-blue-800/80 dark:text-blue-300/80">
                In adherence to system compliance, employees cannot modify their own Employee ID, Corporate Role, or Department. Any alterations must be formally processed and updated by the General Manager.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================= */}
      {/* TAB 3: ASSIGNED PROJECTS (READ-ONLY)                                    */}
      {/* ======================================================================= */}
      {activeTab === "PROJECTS" && (
        <div
          className={`p-6 sm:p-8 rounded-3xl border ${
            isDark ? "bg-[#0c1830] border-slate-800" : "bg-white border-slate-200/90 shadow-sm"
          }`}
        >
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">
                Active Project Assignments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Construction projects officially assigned to you by the General Manager.
              </p>
            </div>

            {isPM && (
              <button
                onClick={() => setShowStaffRequestModal(true)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-2"
              >
                <span>➕</span> Request Additional Site Engineers
              </button>
            )}
          </div>

          {assignedProjects.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
              <Building2 className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                No active projects assigned
              </p>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                The General Manager has not assigned you to any active construction projects yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {assignedProjects.map((project) => (
                <div
                  key={project.id}
                  className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-3 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                        {project.projectCode}
                      </span>
                      <h3 className="text-base font-black text-slate-900 dark:text-white mt-1.5">
                        {project.projectName}
                      </h3>
                      <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-rose-500" />
                        <span>{project.location}</span>
                      </p>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                        project.status === "IN_PROGRESS"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                      }`}
                    >
                      {project.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">Your Assignment</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {isPM ? "Primary Project Manager" : "Site Operations Engineer"}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] text-slate-400 block">Approved Budget</span>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {project.currency || "ETB"} {parseFloat(project.budget || 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================================= */}
      {/* TAB 4: PASSWORD MANAGEMENT                                              */}
      {/* ======================================================================= */}
      {activeTab === "PASSWORD" && (
        <div
          className={`p-6 sm:p-8 rounded-3xl border ${
            isDark ? "bg-[#0c1830] border-slate-800" : "bg-white border-slate-200/90 shadow-sm"
          }`}
        >
          <div className="mb-6">
            <h2 className="text-lg font-black text-slate-900 dark:text-white">
              Password & Account Security
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Change your temporary password to a secure personal password.
            </p>
          </div>

          {passwordSuccess && (
            <div className="p-4 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 mb-6">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          {passwordError && (
            <div className="p-4 rounded-xl text-xs font-bold bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center gap-2 mb-6">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-lg">
            {/* Current Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Current / Temporary Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  placeholder="Enter your current or temporary password"
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                />
              </div>
            </div>

            {/* New Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                New Personal Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  placeholder="Minimum 6 characters"
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                />
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Confirm New Password <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPasswords ? "text" : "password"}
                  required
                  placeholder="Re-enter new password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(e) => setShowPasswords(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <span>Show passwords</span>
              </label>
            </div>

            <div className="pt-3">
              <button
                type="submit"
                disabled={passwordSaving}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/20 transition-all hover:scale-[1.02] disabled:opacity-50"
              >
                {passwordSaving ? "Updating Password..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ======================================================================= */}
      {/* MODAL: PROJECT MANAGER REQUEST SITE ENGINEER                            */}
      {/* ======================================================================= */}
      {showStaffRequestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1830] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800/80 bg-gradient-to-r from-blue-600/10 via-indigo-600/5 to-cyan-500/10 flex items-center justify-between">
              <div>
                <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>👷‍♂️</span> Request Site Engineers
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Submit a formal request to the General Manager for additional site engineers.
                </p>
              </div>
              <button
                onClick={() => setShowStaffRequestModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleStaffRequestSubmit} className="p-6 space-y-4 overflow-y-auto">
              {requestSuccess && (
                <div className="p-3.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200">
                  {requestSuccess}
                </div>
              )}
              {requestError && (
                <div className="p-3.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200">
                  {requestError}
                </div>
              )}

              {/* Project Selection */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Select Project <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Choose Project --</option>
                  {assignedProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.projectName} ({p.projectCode})
                    </option>
                  ))}
                </select>
              </div>

              {/* Number of Engineers & Urgency */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Number of Engineers
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={numEngineers}
                    onChange={(e) => setNumEngineers(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Urgency Level
                  </label>
                  <select
                    value={requestUrgency}
                    onChange={(e) => setRequestUrgency(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical (Immediate)</option>
                  </select>
                </div>
              </div>

              {/* Reason / Scope */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Scope & Justification <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Explain why additional site engineers are needed (e.g. concurrent foundation pouring, structural QA requirements)..."
                  value={requestReason}
                  onChange={(e) => setRequestReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowStaffRequestModal(false)}
                  className="px-4 py-2 rounded-xl border text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={requestSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/30 disabled:opacity-50"
                >
                  {requestSubmitting ? "Submitting..." : "Submit to GM"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
