import { useState, useEffect, useMemo } from "react";
import {
  User,
  Mail,
  Phone,
  Camera,
  Trash2,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Save,
  Lock,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { authService } from "../../services/authService.js";
import { getRoleLabel } from "../../constants/roles.js";

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase())
    .join("") || "PO";

export default function ProcurementProfilePage() {
  const { user, updateUserData } = useAuth();
  const { isDark } = useTheme();

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [photoPreview, setPhotoPreview] = useState(user?.profilePhotoUrl || null);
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
    if (user) {
      setFullName(user.fullName || "");
      setPhone(user.phone || "");
      setPhotoPreview(user.profilePhotoUrl || null);
    }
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

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setProfileError("Photo size must be less than 5MB.");
      return;
    }
    if (!file.type.startsWith("image/")) {
      setProfileError("Please select an image file (PNG, JPG, WebP).");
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
          updateUserData({
            profilePhotoUrl: res.data?.profilePhotoUrl || base64Photo,
            fullName: res.data?.fullName,
            phone: res.data?.phone,
          });
          setProfileSuccess("Profile photo updated.");
          setTimeout(() => setProfileSuccess(""), 4000);
        } else {
          setProfileError(res.error || "Failed to update profile photo.");
        }
      } catch {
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
        updateUserData({
          profilePhotoUrl: null,
          fullName: res.data?.fullName,
          phone: res.data?.phone,
        });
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
    setProfileSaving(true);
    setProfileError("");
    setProfileSuccess("");

    if (!fullName.trim()) {
      setProfileError("Full name is required.");
      setProfileSaving(false);
      return;
    }

    try {
      const res = await authService.updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || null,
      });
      if (res.success) {
        updateUserData({
          fullName: res.data?.fullName || fullName.trim(),
          phone: res.data?.phone || phone.trim(),
          profilePhotoUrl: res.data?.profilePhotoUrl,
        });
        setProfileSuccess("Personal information updated.");
        setTimeout(() => setProfileSuccess(""), 4000);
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
    setPasswordSaving(true);
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      setPasswordSaving(false);
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("New password must be at least 6 characters.");
      setPasswordSaving(false);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      setPasswordSaving(false);
      return;
    }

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

  const cardSurface = isDark
    ? "bg-slate-900/75 border-slate-800/90 text-slate-100"
    : "bg-white border-slate-200/90 text-slate-900 shadow-sm";

  const inputClass = `w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs font-semibold transition-all focus:outline-none focus:border-[#2563eb] ${
    isDark
      ? "bg-slate-950/70 border-slate-800 text-white placeholder-slate-500"
      : "bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400"
  }`;

  return (
    <div className="space-y-7 pb-12 max-w-5xl mx-auto">
      <style>{`
        @keyframes gmFadeUp {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .gm-fade-up { animation: gmFadeUp 0.4s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>

      {/* Procurement Officer Identity Hero Card */}
      <div className={`relative overflow-hidden rounded-3xl border gm-fade-up ${cardSurface}`}>
        <div className="h-24 bg-gradient-to-r from-[#2563eb]/20 via-[#2daebf]/15 to-[#16a34a]/10 border-b border-slate-200/50 dark:border-slate-800/70" />
        <div className="px-6 sm:px-8 pb-7 -mt-12 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5">
            {/* Avatar + Upload Trigger */}
            <div className="relative group shrink-0">
              <div className="h-24 w-24 rounded-3xl bg-gradient-to-tr from-[#2563eb] to-[#2daebf] text-white font-black flex items-center justify-center text-3xl shadow-xl ring-4 ring-white dark:ring-slate-900 overflow-hidden">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt={user?.fullName || "Procurement Officer"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitials(user?.fullName)
                )}
              </div>

              <label
                className="absolute -bottom-1.5 -right-1.5 p-2 rounded-xl bg-[#2563eb] hover:bg-blue-500 text-white shadow-lg cursor-pointer transition-transform group-hover:scale-105"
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
                <h1 className="text-xl font-black tracking-tight">{user?.fullName || "Procurement Officer"}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#2563eb]/15 text-[#2563eb] border border-[#2563eb]/30">
                  {getRoleLabel(user?.role) || "Procurement Officer"}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 text-xs text-slate-400 font-medium">
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-[#2daebf]" />
                  {user?.email}
                </span>
                <span className="flex items-center gap-1 text-[#16a34a] font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Supply &amp; Fleet Control
                </span>
              </div>
            </div>
          </div>

          {photoPreview && (
            <button
              type="button"
              disabled={profileSaving}
              onClick={handleRemovePhoto}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white text-xs font-bold transition-all cursor-pointer self-center sm:self-end"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Photo</span>
            </button>
          )}
        </div>
      </div>

      {/* 2-Column Forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 gm-fade-up" style={{ animationDelay: "60ms" }}>
        {/* Personal Information */}
        <form
          onSubmit={handleProfileSubmit}
          className={`relative overflow-hidden rounded-3xl border p-6 sm:p-7 space-y-5 flex flex-col justify-between ${cardSurface}`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#2563eb] via-[#2daebf] to-transparent" />
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <span className="p-2.5 rounded-2xl bg-[#2563eb]/15 text-[#2563eb]">
                <User className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-base font-black">Personal Information</h2>
                <p className="text-xs text-slate-400">Update your display name and contact phone</p>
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
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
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
              </div>

              <div>
                <label className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+251 9XX XXX XXX"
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
                onClick={() => setShowPassword((p) => !p)}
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
                      {[1, 2, 3, 4].map((lvl) => (
                        <div
                          key={lvl}
                          className="h-1.5 rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              passwordStrength.score >= lvl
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
    </div>
  );
}
