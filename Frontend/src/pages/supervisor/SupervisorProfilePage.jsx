import { useState } from "react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { authService } from "../../services/authService.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

export default function SupervisorProfilePage() {
  const { user, updateUserData } = useAuth();
  const { isDark } = useTheme();

  // Profile Edit State
  const [profileData, setProfileData] = useState({
    fullName: user?.fullName || "",
    phone: user?.phone || "",
    profilePhotoUrl: user?.profilePhotoUrl || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ text: "", type: "" });

  // Password Change State
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState({ text: "", type: "" });

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ text: "", type: "" });

    try {
      const res = await authService.updateProfile({
        fullName: profileData.fullName.trim(),
        phone: profileData.phone.trim(),
        profilePhotoUrl: profileData.profilePhotoUrl.trim() || null,
      });

      if (res.success) {
        setProfileMsg({ text: "✓ Profile details updated successfully!", type: "success" });
        if (updateUserData && res.data) {
          updateUserData(res.data);
        }
      } else {
        setProfileMsg({ text: res.error || "Failed to update profile", type: "error" });
      }
    } catch (err) {
      setProfileMsg({ text: err.message || "Failed to update profile", type: "error" });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordMsg({ text: "", type: "" });

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordMsg({ text: "New password and confirmation do not match.", type: "error" });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordMsg({ text: "New password must be at least 6 characters long.", type: "error" });
      return;
    }

    setChangingPassword(true);
    try {
      const res = await authService.changePassword(
        passwordData.currentPassword,
        passwordData.newPassword
      );

      if (res.success) {
        setPasswordMsg({ text: "✓ Password updated successfully!", type: "success" });
        setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      } else {
        setPasswordMsg({ text: res.error || "Failed to update password", type: "error" });
      }
    } catch (err) {
      setPasswordMsg({ text: err.message || "Failed to change password", type: "error" });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20">
            Account Management
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          Supervisor Profile & Credentials
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          View your supervisor role authority, manage personal profile details, and update security credentials.
        </p>
      </div>

      {/* Profile Overview Card */}
      <div
        className={`p-6 sm:p-7 rounded-2xl border transition-all ${
          isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
        }`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="relative">
              {profileData.profilePhotoUrl ? (
                <img
                  src={profileData.profilePhotoUrl}
                  alt={user?.fullName || "Supervisor"}
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-blue-500/30"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-blue-600 text-white font-black text-2xl flex items-center justify-center shadow-md">
                  {user?.fullName?.charAt(0) || "S"}
                </div>
              )}
              <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                  {user?.fullName || "Site Supervisor"}
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 uppercase">
                  Supervisor
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 font-medium">{user?.email || "supervisor@buildmanage.com"}</p>
              <p className="text-[11px] text-blue-500 dark:text-cyan-400 font-semibold mt-1">
                Field Operations & Site Attendance Authority
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              Account Status
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Active & Authorized</span>
            </span>
          </div>
        </div>

        {/* Operational Scope Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-5">
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Assigned Authority
            </span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Site Workforce & Attendance Recording
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Temporary Labor Workflow
            </span>
            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
              Direct Site Registration (Awaiting HR)
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Data Scope
            </span>
            <span className="text-xs font-bold text-blue-600 dark:text-cyan-400">
              Assigned Site Projects Only
            </span>
          </div>
        </div>
      </div>

      {/* Form Grid: Edit Profile & Change Password */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 1: Edit Profile Details */}
        <div
          className={`p-6 rounded-2xl border ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">👤</span>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Edit Profile Details
            </h3>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Update your official contact phone and profile picture
          </p>

          {profileMsg.text && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold mb-4 ${
                profileMsg.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-500"
              }`}
            >
              {profileMsg.text}
            </div>
          )}

          <form onSubmit={handleProfileUpdate} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={profileData.fullName}
                onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Contact Phone
              </label>
              <input
                type="tel"
                value={profileData.phone}
                onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                placeholder="e.g. +251 911 000 000"
                className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Profile Photo URL
              </label>
              <input
                type="url"
                value={profileData.profilePhotoUrl}
                onChange={(e) => setProfileData({ ...profileData, profilePhotoUrl: e.target.value })}
                placeholder="https://example.com/photo.jpg"
                className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Email Address (Read-only)
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className={`w-full px-3.5 py-2 rounded-xl border font-medium opacity-60 cursor-not-allowed ${
                  isDark ? "bg-slate-800/40 border-slate-700 text-slate-400" : "bg-slate-100 border-slate-300 text-slate-500"
                }`}
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-blue-500/25 transition-all disabled:opacity-50"
              >
                {savingProfile ? "Saving Details..." : "Save Profile Details"}
              </button>
            </div>
          </form>
        </div>

        {/* Section 2: Change Password */}
        <div
          className={`p-6 rounded-2xl border ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">🔒</span>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              Change Account Password
            </h3>
          </div>
          <p className="text-xs text-slate-400 mb-4">
            Protect your supervisor site account with a secure passphrase
          </p>

          {passwordMsg.text && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold mb-4 ${
                passwordMsg.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-500"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-500"
              }`}
            >
              {passwordMsg.text}
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                placeholder="••••••••"
                className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                New Password (Min 6 Characters)
              </label>
              <input
                type="password"
                required
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                placeholder="••••••••"
                className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block font-bold uppercase tracking-wider text-slate-400 mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                placeholder="••••••••"
                className={`w-full px-3.5 py-2 rounded-xl border font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={changingPassword}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-md shadow-amber-500/20 transition-all disabled:opacity-50"
              >
                {changingPassword ? "Updating Password..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
