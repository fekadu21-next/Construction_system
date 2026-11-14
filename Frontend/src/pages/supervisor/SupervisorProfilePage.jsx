import { useState, useRef } from "react";
import { useAuth } from "../../contexts/AuthContext.jsx";
import { authService } from "../../services/authService.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";
import { useLanguage } from "../../contexts/LanguageContext.jsx";

export default function SupervisorProfilePage() {
  const { user, updateUserData } = useAuth();
  const { isDark } = useTheme();
  const { language } = useLanguage();

  const fileInputRef = useRef(null);

  // Profile Form State
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [photoPreview, setPhotoPreview] = useState(user?.profilePhotoUrl || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ text: "", type: "" });

  // Password Form State
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState({ text: "", type: "" });

  // Handle Photo File Selection
  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setProfileMsg({
        text: language === "am" ? "እባክዎ ትክክለኛ የምስል ፋይል ይምረጡ (JPG, PNG, WEBP)" : "Please select a valid image file (JPG, PNG, WEBP)",
        type: "error",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProfileMsg({
        text: language === "am" ? "የምስሉ መጠን ከ 5MB መብለጥ የለበትም" : "Image size must be less than 5MB",
        type: "error",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64Url = reader.result;
      setPhotoPreview(base64Url);
      setProfileMsg({
        text: language === "am" ? "ምስሉ ተመርጧል። 'ለውጦችን አስቀምጥ' የሚለውን ይጫኑ።" : "Photo selected. Click 'Save Profile' to apply changes.",
        type: "success",
      });
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoPreview("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ text: "", type: "" });

    try {
      const res = await authService.updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        profilePhotoUrl: photoPreview || null,
      });

      if (res.success) {
        setProfileMsg({
          text: language === "am" ? "✓ መረጃዎ በተሳካ ሁኔታ ተሻሽሏል!" : "✓ Profile details updated successfully!",
          type: "success",
        });
        if (updateUserData && res.data) {
          updateUserData(res.data);
        }
      } else {
        setProfileMsg({
          text: res.error || (language === "am" ? "ማሻሻል አልተሳካም" : "Failed to update profile"),
          type: "error",
        });
      }
    } catch (err) {
      setProfileMsg({ text: err.message || "Failed to update profile", type: "error" });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordMsg({ text: "", type: "" });

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordMsg({
        text: language === "am" ? "አዲሱ የይለፍ ቃል እና ማረጋገጫው አይመሳሰሉም" : "New password and confirmation do not match.",
        type: "error",
      });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordMsg({
        text: language === "am" ? "የይለፍ ቃል ቢያንስ 6 ፊደላት ሊኖሩት ይገባል" : "Password must be at least 6 characters.",
        type: "error",
      });
      return;
    }

    setChangingPassword(true);
    try {
      const res = await authService.changePassword(
        passwordData.currentPassword,
        passwordData.newPassword
      );

      if (res.success) {
        setPasswordMsg({
          text: language === "am" ? "✓ የይለፍ ቃል በተሳካ ሁኔታ ተለውጧል!" : "✓ Password changed successfully!",
          type: "success",
        });
        setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
      } else {
        setPasswordMsg({
          text: res.error || (language === "am" ? "የይለፍ ቃል መቀየር አልተሳካም" : "Failed to change password"),
          type: "error",
        });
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
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20">
            {language === "am" ? "የግል መለያ" : "Supervisor Profile"}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          {language === "am" ? "የግል ማህደር እና ምስክርነቶች" : "My Profile & Account"}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          {language === "am"
            ? "የግል መረጃዎን፣ የመገለጫ ፎቶዎን እና የመለያ ደህንነትዎን ያስተዳድሩ።"
            : "Manage your supervisor profile details, avatar photo, and security credentials."}
        </p>
      </div>

      {/* Profile Overview Card with Photo Upload */}
      <div
        className={`p-6 rounded-2xl border transition-all ${
          isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
        }`}
      >
        <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-5 text-center sm:text-left">
            {/* Avatar & Upload Trigger */}
            <div className="relative group shrink-0">
              {photoPreview ? (
                <img
                  src={photoPreview}
                  alt={fullName || "Supervisor"}
                  className="w-24 h-24 rounded-2xl object-cover ring-4 ring-blue-500/20 shadow-md"
                />
              ) : (
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-blue-600 via-cyan-600 to-indigo-600 text-white font-black text-3xl flex items-center justify-center shadow-md ring-4 ring-blue-500/20">
                  {fullName?.charAt(0).toUpperCase() || "S"}
                </div>
              )}

              {/* Online Dot */}
              <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
            </div>

            {/* User Meta & Actions */}
            <div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {fullName || "Site Supervisor"}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-cyan-400 border border-blue-500/20 uppercase">
                  Supervisor
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 font-medium">{user?.email || "supervisor@buildmanage.com"}</p>
              
              {/* Photo Upload Buttons */}
              <div className="flex items-center gap-2 mt-3 justify-center sm:justify-start">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handlePhotoSelect}
                  accept="image/png, image/jpeg, image/webp"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <span>📷</span>
                  <span>{language === "am" ? "ፎቶ ጫን" : "Upload Photo"}</span>
                </button>
                {photoPreview && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-500 hover:bg-rose-500/10 border border-rose-500/20 transition-colors"
                  >
                    {language === "am" ? "አስወግድ" : "Remove"}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="text-center sm:text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
              {language === "am" ? "የስራ ድርሻ" : "Operational Role"}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Active Site Authority</span>
            </span>
          </div>
        </div>
      </div>

      {/* Forms Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal Details Form */}
        <div
          className={`p-6 rounded-2xl border ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">👤</span>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {language === "am" ? "የግል መረጃ" : "Personal Information"}
              </h3>
              <p className="text-xs text-slate-400">
                {language === "am" ? "ስም እና የስልክ ቁጥር ማስተካከያ" : "Update your official name and direct phone number"}
              </p>
            </div>
          </div>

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

          <form onSubmit={handleProfileSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "ሙሉ ስም" : "Full Name"}
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "ስልክ ቁጥር" : "Phone Number"}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+251 911 000 000"
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "ኢሜይል (ሊቀየር አይችልም)" : "Email Address (Read-only)"}
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-medium border opacity-70 cursor-not-allowed ${
                  isDark ? "bg-slate-900 border-slate-800 text-slate-400" : "bg-slate-100 border-slate-200 text-slate-500"
                }`}
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
              >
                <span>💾</span>
                <span>{savingProfile ? (language === "am" ? "በማስቀመጥ ላይ..." : "Saving...") : (language === "am" ? "ለውጦችን አስቀምጥ" : "Save Profile Details")}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Change Password Form */}
        <div
          className={`p-6 rounded-2xl border ${
            isDark ? "bg-[#0b172d]/90 border-slate-800" : "bg-white border-slate-200 shadow-xs"
          }`}
        >
          <div className="flex items-center gap-2 mb-4">
            <span className="text-lg">🔒</span>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {language === "am" ? "የይለፍ ቃል ቀይር" : "Change Password"}
              </h3>
              <p className="text-xs text-slate-400">
                {language === "am" ? "መለያዎን ደህንነቱ የተጠበቀ ለማድረግ አዲስ የይለፍ ቃል ያስገቡ" : "Ensure your account is protected with a secure password"}
              </p>
            </div>
          </div>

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

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "የአሁኑ የይለፍ ቃል" : "Current Password"}
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                required
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "አዲስ የይለፍ ቃል" : "New Password"}
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                required
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                {language === "am" ? "አዲሱን የይለፍ ቃል አረጋግጥ" : "Confirm New Password"}
              </label>
              <input
                type={showPasswords ? "text" : "password"}
                required
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:ring-2 focus:ring-blue-500 focus:outline-none ${
                  isDark ? "bg-slate-800 border-slate-700 text-white" : "bg-slate-50 border-slate-300 text-slate-900"
                }`}
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-slate-500 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={showPasswords}
                  onChange={(e) => setShowPasswords(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500"
                />
                <span>{language === "am" ? "የይለፍ ቃሎችን አሳይ" : "Show passwords"}</span>
              </label>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={changingPassword}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 disabled:opacity-50 text-white text-xs font-bold transition-all flex items-center justify-center gap-2"
              >
                <span>🔑</span>
                <span>{changingPassword ? (language === "am" ? "በመቀየር ላይ..." : "Updating...") : (language === "am" ? "የይለፍ ቃል ቀይር" : "Update Password")}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
