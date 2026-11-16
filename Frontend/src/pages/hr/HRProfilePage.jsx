import { useState, useRef, useMemo } from "react";
import {
  User, Mail, Phone, MapPin, Briefcase, Building,
  Camera, Upload, Trash2, Eye, EyeOff, Check,
  ShieldCheck, Lock, Sparkles, AlertCircle, CheckCircle2,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext.jsx";
import { authService } from "../../services/authService.js";
import { useTheme } from "../../contexts/ThemeContext.jsx";

const GREEN = "#16a34a";

const inputBase =
  "w-full rounded-xl border py-3 pl-10 pr-3 text-sm outline-none transition-all duration-200 focus:ring-4 focus:ring-emerald-500/15 focus:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-60";

function getInputClass(isDark) {
  return `${inputBase} ${isDark
      ? "bg-[#142640] border-slate-700 text-slate-100 placeholder:text-slate-500"
      : "bg-slate-50 border-slate-200 text-slate-800 placeholder:text-slate-400"
    }`;
}

function Panel({ children, isDark, className = "" }) {
  return (
    <section
      className={`rounded-2xl border p-5 sm:p-6 transition-colors duration-200 ${isDark
          ? "bg-[#10203a] border-slate-700/80"
          : "bg-white border-slate-200 shadow-sm"
        } ${className}`}
    >
      {children}
    </section>
  );
}

function SectionHeading({ icon: Icon, title, subtitle, color = "blue", isDark }) {
  const colors = {
    blue: "bg-blue-500/10 text-blue-500",
    green: "bg-emerald-500/10 text-emerald-500",
    purple: "bg-purple-500/10 text-purple-500",
  };

  return (
    <div className="flex items-center gap-3 mb-5">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors[color]}`}>
        <Icon className="w-5 h-5" />
      </div>

      <div>
        <h3 className={`font-bold text-base ${isDark ? "text-white" : "text-slate-900"}`}>
          {title}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {subtitle}
        </p>
      </div>
    </div>
  );
}

function Field({ label, icon: Icon, isDark, hint, ...props }) {
  return (
    <div className="min-w-0">
      <label className={`block text-xs font-bold mb-2 ${isDark ? "text-slate-300" : "text-slate-600"}`}>
        {label}
      </label>

      <div className="relative">
        <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />

        <input
          {...props}
          className={getInputClass(isDark)}
        />
      </div>

      {hint && (
        <p className="text-xs text-slate-500 mt-1.5">{hint}</p>
      )}
    </div>
  );
}

function Notice({ message, type, onClose, isDark }) {
  if (!message) return null;

  const styles = {
    success: isDark
      ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
      : "bg-emerald-50 border-emerald-200 text-emerald-800",
    error: isDark
      ? "bg-rose-500/10 border-rose-500/25 text-rose-300"
      : "bg-rose-50 border-rose-200 text-rose-800",
    info: isDark
      ? "bg-blue-500/10 border-blue-500/25 text-blue-300"
      : "bg-blue-50 border-blue-200 text-blue-800",
  };

  const Icon = type === "success"
    ? CheckCircle2
    : type === "error"
      ? AlertCircle
      : Sparkles;

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${styles[type] || styles.info}`}
    >
      <Icon className="w-5 h-5 shrink-0 mt-0.5" />

      <p className="flex-1 leading-relaxed">{message}</p>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="shrink-0 rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

function PasswordField({ label, value, onChange, visible, onToggle, isDark, autoComplete }) {
  return (
    <div>
      <label className={`block text-xs font-bold mb-2 ${isDark ? "text-slate-300" : "text-slate-600"}`}>
        {label}
      </label>

      <div className="relative">
        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />

        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required
          className={`${getInputClass(isDark)} pr-11`}
        />

        <button
          type="button"
          onClick={onToggle}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-emerald-500 transition-colors"
        >
          {visible
            ? <EyeOff className="w-4 h-4" />
            : <Eye className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}

export default function HRProfilePage() {
  const { user, updateUserData } = useAuth();
  const { isDark } = useTheme();
  const fileInputRef = useRef(null);

  const [profileData, setProfileData] = useState({
    fullName: user?.fullName || "",
    phone: user?.phone || "",
    jobPosition: user?.jobPosition || "HR Manager",
    department: user?.department || "Human Resources & Workforce",
    address: user?.address || "",
    profilePhotoUrl: user?.profilePhotoUrl || "",
  });

  const [photoPreview, setPhotoPreview] = useState(
    user?.profilePhotoUrl || ""
  );

  const [showUrlInput, setShowUrlInput] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ text: "", type: "" });

  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState({ text: "", type: "" });

  const updateField = (key, value) => {
    setProfileData((prev) => ({ ...prev, [key]: value }));
  };

  const updatePasswordField = (key, value) => {
    setPasswordData((prev) => ({ ...prev, [key]: value }));
  };

  // Compress the selected photo before saving it.
  const handlePhotoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setProfileMsg({
        text: "Please select a valid image file.",
        type: "error",
      });
      e.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setProfileMsg({
        text: "Please choose an image smaller than 10 MB.",
        type: "error",
      });
      e.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onerror = () => {
      setProfileMsg({
        text: "Unable to read this image. Please try another file.",
        type: "error",
      });
    };

    reader.onload = (event) => {
      const img = new Image();

      img.onerror = () => {
        setProfileMsg({
          text: "This image could not be opened. Please try another file.",
          type: "error",
        });
      };

      img.onload = () => {
        const maxDim = 400;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");

        if (!ctx) {
          setProfileMsg({
            text: "Image processing is unavailable in this browser.",
            type: "error",
          });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        try {
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

          setPhotoPreview(dataUrl);
          updateField("profilePhotoUrl", dataUrl);
          setProfileMsg({
            text: "Photo preview updated. Save your profile to apply it.",
            type: "info",
          });
        } catch {
          setProfileMsg({
            text: "Unable to process this image. Please try another file.",
            type: "error",
          });
        }
      };

      img.src = event.target.result;
    };

    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhotoPreview("");
    updateField("profilePhotoUrl", "");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    setProfileMsg({
      text: "Photo removed from preview. Save your profile to apply the change.",
      type: "info",
    });
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg({ text: "", type: "" });

    try {
      const res = await authService.updateProfile({
        fullName: profileData.fullName.trim(),
        phone: profileData.phone.trim(),
        jobPosition: profileData.jobPosition?.trim() || null,
        department: profileData.department?.trim() || null,
        address: profileData.address?.trim() || null,
        profilePhotoUrl: profileData.profilePhotoUrl
          ? profileData.profilePhotoUrl.trim()
          : null,
      });

      if (res.success) {
        setProfileMsg({
          text: "Profile details and photo updated successfully!",
          type: "success",
        });

        if (updateUserData && res.data) {
          updateUserData(res.data);
        }
      } else {
        setProfileMsg({
          text: res.error || "Failed to update profile.",
          type: "error",
        });
      }
    } catch (err) {
      setProfileMsg({
        text: err.message || "Failed to update profile.",
        type: "error",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const passwordStrength = useMemo(() => {
    const password = passwordData.newPassword;

    if (!password) {
      return { score: 0, label: "Not entered", color: "bg-slate-300" };
    }

    let score = 0;
    if (password.length >= 6) score++;
    if (password.length >= 8) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (score <= 2) {
      return { score: 33, label: "Weak", color: "bg-rose-500" };
    }

    if (score <= 3) {
      return { score: 66, label: "Medium", color: "bg-amber-500" };
    }

    return { score: 100, label: "Strong", color: "bg-emerald-500" };
  }, [passwordData.newPassword]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordMsg({ text: "", type: "" });

    if (passwordData.newPassword.length < 6) {
      setPasswordMsg({
        text: "New password must contain at least 6 characters.",
        type: "error",
      });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordMsg({
        text: "New password and confirmation do not match.",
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
          text: "Your account password has been updated securely!",
          type: "success",
        });

        setPasswordData({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      } else {
        setPasswordMsg({
          text: res.error || "Failed to update password.",
          type: "error",
        });
      }
    } catch (err) {
      setPasswordMsg({
        text: err.message || "Failed to change password.",
        type: "error",
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const privileges = [
    {
      title: "Workforce Roster",
      description: "Manage permanent and daily laborers",
      color: "blue",
    },
    {
      title: "Temporary Approvals",
      description: "Review supervisor-submitted workers",
      color: "amber",
    },
    {
      title: "Site Deployments",
      description: "Manage project allocations and transfers",
      color: "purple",
    },
  ];

  const privilegeColors = {
    blue: "text-blue-600 dark:text-blue-300",
    amber: "text-amber-600 dark:text-amber-300",
    purple: "text-purple-600 dark:text-purple-300",
  };

  const headingColor = isDark ? "text-white" : "text-slate-900";
  const mutedColor = "text-slate-500 dark:text-slate-400";

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-8">
      {/* Profile overview */}

      <Panel isDark={isDark} className="overflow-hidden !p-0">
        <div className="h-2 bg-gradient-to-r from-emerald-600 via-green-500 to-blue-500" />

        <div className="p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-start gap-5">
              <div className="relative group shrink-0">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt={profileData.fullName || "Profile photo"}
                    className="h-24 w-24 rounded-2xl object-cover ring-4 ring-emerald-500/15"
                  />
                ) : (
                  <div className="h-24 w-24 rounded-2xl bg-gradient-to-br from-emerald-600 to-blue-600 text-white text-3xl font-bold flex items-center justify-center">
                    {(profileData.fullName || user?.fullName || "H")
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Change profile photo"
                  className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-xl bg-[#16a34a] text-white shadow-lg transition hover:bg-[#15803d] focus:outline-none focus:ring-4 focus:ring-emerald-500/25"
                >
                  <Camera className="h-4 w-4" />
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoFileChange}
                  className="hidden"
                />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className={`text-2xl font-extrabold tracking-tight ${headingColor}`}>
                    {profileData.fullName || "HR Manager"}
                  </h1>

                  <span className="rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                    HR Manager
                  </span>
                </div>

                <p className={`mt-2 flex items-center gap-2 text-sm ${mutedColor}`}>
                  <Mail className="h-4 w-4 shrink-0" />
                  <span className="break-all">{user?.email || "No email available"}</span>
                </p>

                <p className={`mt-1 text-sm ${mutedColor}`}>
                  {profileData.jobPosition || "Human Resources Manager"}
                  {" · "}
                  {profileData.department || "Operations"}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition hover:border-emerald-500 hover:text-emerald-600 ${isDark
                        ? "border-slate-700 text-slate-300"
                        : "border-slate-200 text-slate-600"
                      }`}
                  >
                    <Upload className="h-4 w-4" />
                    Upload photo
                  </button>

                  {photoPreview && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                      Remove photo
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowUrlInput((prev) => !prev)}
                    className={`rounded-xl px-3 py-2 text-xs font-bold transition hover:bg-blue-500/10 ${isDark ? "text-blue-300" : "text-blue-600"
                      }`}
                  >
                    {showUrlInput ? "Hide photo link" : "Use photo URL"}
                  </button>
                </div>

                {showUrlInput && (
                  <div className="mt-3 w-full max-w-md">
                    <label className={`mb-2 block text-xs font-bold ${headingColor}`}>
                      Profile photo URL
                    </label>

                    <input
                      type="url"
                      value={profileData.profilePhotoUrl}
                      placeholder="https://example.com/avatar.jpg"
                      onChange={(e) => {
                        updateField("profilePhotoUrl", e.target.value);
                        setPhotoPreview(e.target.value);
                      }}
                      className={`${getInputClass(isDark)} !pl-3`}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className={`rounded-2xl border p-4 sm:min-w-48 ${isDark
                ? "border-emerald-500/20 bg-emerald-500/5"
                : "border-emerald-100 bg-emerald-50/70"
              }`}>
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-300">
                <ShieldCheck className="h-5 w-5" />
                <span className="text-sm font-bold">Account security</span>
              </div>

              <p className={`mt-2 text-xs leading-relaxed ${mutedColor}`}>
                Manage your personal information and keep your account credentials secure.
              </p>
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {privileges.map((item) => (
              <div
                key={item.title}
                className={`rounded-xl border p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-sm ${isDark
                    ? "border-slate-700/80 bg-[#142640]"
                    : "border-slate-200 bg-slate-50/80"
                  }`}
              >
                <p className={`text-sm font-bold ${privilegeColors[item.color]}`}>
                  {item.title}
                </p>
                <p className={`mt-1.5 text-xs leading-relaxed ${mutedColor}`}>
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      {/* Profile and security forms */}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Personal information */}

        <Panel isDark={isDark}>
          <SectionHeading
            icon={User}
            title="Personal information"
            subtitle="Update your official profile details."
            color="blue"
            isDark={isDark}
          />

          <form
            id="profileForm"
            onSubmit={handleProfileUpdate}
            className="space-y-4"
          >
            <Notice
              message={profileMsg.text}
              type={profileMsg.type}
              onClose={() => setProfileMsg({ text: "", type: "" })}
              isDark={isDark}
            />

            <Field
              label="Full legal name"
              icon={User}
              isDark={isDark}
              type="text"
              autoComplete="name"
              required
              value={profileData.fullName}
              onChange={(e) => updateField("fullName", e.target.value)}
            />

            <Field
              label="Contact phone"
              icon={Phone}
              isDark={isDark}
              type="tel"
              autoComplete="tel"
              placeholder="+251 911 000 000"
              value={profileData.phone}
              onChange={(e) => updateField("phone", e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Job position"
                icon={Briefcase}
                isDark={isDark}
                type="text"
                value={profileData.jobPosition}
                onChange={(e) => updateField("jobPosition", e.target.value)}
              />

              <Field
                label="Department"
                icon={Building}
                isDark={isDark}
                type="text"
                value={profileData.department}
                onChange={(e) => updateField("department", e.target.value)}
              />
            </div>

            <Field
              label="Office / site location"
              icon={MapPin}
              isDark={isDark}
              type="text"
              placeholder="Addis Ababa HQ"
              value={profileData.address}
              onChange={(e) => updateField("address", e.target.value)}
            />

            <Field
              label="System email address"
              icon={Mail}
              isDark={isDark}
              type="email"
              value={user?.email || ""}
              disabled
              hint="Your account email cannot be changed here."
            />

            <div className={`pt-4 border-t ${isDark ? "border-slate-700" : "border-slate-100"}`}>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#16a34a] px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#15803d] hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-emerald-500/25 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {savingProfile ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    Saving profile...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Save profile
                  </>
                )}
              </button>
            </div>
          </form>
        </Panel>

        {/* Password security */}

        <Panel isDark={isDark}>
          <SectionHeading
            icon={ShieldCheck}
            title="Password & security"
            subtitle="Change your password to protect your account."
            color="green"
            isDark={isDark}
          />

          <div className={`mb-5 rounded-xl border p-4 ${isDark
              ? "border-blue-500/20 bg-blue-500/5"
              : "border-blue-100 bg-blue-50/70"
            }`}>
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-blue-500" />

              <div>
                <p className={`text-sm font-bold ${headingColor}`}>
                  Keep your account secure
                </p>
                <p className={`mt-1 text-xs leading-relaxed ${mutedColor}`}>
                  Choose a password that is difficult to guess and avoid reusing passwords.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <Notice
              message={passwordMsg.text}
              type={passwordMsg.type}
              onClose={() => setPasswordMsg({ text: "", type: "" })}
              isDark={isDark}
            />

            <PasswordField
              label="Current password"
              value={passwordData.currentPassword}
              onChange={(e) => updatePasswordField("currentPassword", e.target.value)}
              visible={showCurrentPass}
              onToggle={() => setShowCurrentPass((prev) => !prev)}
              autoComplete="current-password"
              isDark={isDark}
            />

            <PasswordField
              label="New password"
              value={passwordData.newPassword}
              onChange={(e) => updatePasswordField("newPassword", e.target.value)}
              visible={showNewPass}
              onToggle={() => setShowNewPass((prev) => !prev)}
              autoComplete="new-password"
              isDark={isDark}
            />

            {passwordData.newPassword && (
              <div className="space-y-2">
                <div className="flex justify-between gap-3 text-xs">
                  <span className={mutedColor}>Password strength</span>
                  <span className={`font-bold ${passwordStrength.score === 100
                      ? "text-emerald-500"
                      : passwordStrength.score === 66
                        ? "text-amber-500"
                        : "text-rose-500"
                    }`}>
                    {passwordStrength.label}
                  </span>
                </div>

                <div className={`h-2 rounded-full overflow-hidden ${isDark ? "bg-slate-700" : "bg-slate-100"
                  }`}>
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${passwordStrength.color}`}
                    style={{ width: `${passwordStrength.score}%` }}
                  />
                </div>

                <p className={`text-xs ${mutedColor}`}>
                  Use at least 8 characters, including uppercase letters, numbers, and symbols, for a stronger password.
                </p>
              </div>
            )}

            <PasswordField
              label="Confirm new password"
              value={passwordData.confirmPassword}
              onChange={(e) => updatePasswordField("confirmPassword", e.target.value)}
              visible={showConfirmPass}
              onToggle={() => setShowConfirmPass((prev) => !prev)}
              autoComplete="new-password"
              isDark={isDark}
            />

            {passwordData.confirmPassword && (
              <p className={`text-xs font-medium ${passwordData.newPassword === passwordData.confirmPassword
                  ? "text-emerald-500"
                  : "text-rose-500"
                }`}>
                {passwordData.newPassword === passwordData.confirmPassword
                  ? "✓ Passwords match"
                  : "Passwords do not match"}
              </p>
            )}

            <div className={`pt-4 border-t ${isDark ? "border-slate-700" : "border-slate-100"}`}>
              <button
                type="submit"
                disabled={changingPassword}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#16a34a] px-5 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#15803d] hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-emerald-500/25 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {changingPassword ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                    Updating password...
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Update password
                  </>
                )}
              </button>
            </div>
          </form>
        </Panel>
      </div>

      {/* Security footer */}

      <div className={`flex items-start gap-3 rounded-2xl border p-4 ${isDark
          ? "border-emerald-500/20 bg-emerald-500/5"
          : "border-emerald-100 bg-emerald-50/70"
        }`}>
        <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />

        <div>
          <p className={`text-sm font-bold ${headingColor}`}>
            Your account, your control
          </p>
          <p className={`mt-1 text-xs leading-relaxed ${mutedColor}`}>
            Review your profile details regularly and keep your login credentials private.
          </p>
        </div>
      </div>
    </div>
  );
}