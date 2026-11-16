import { createContext, useContext, useState, useEffect } from "react";

/* ═══════════════════════════════════════════════════════════════════
   ETHIOPIAN CALENDAR UTILITIES
   Based on the Ethiopic (Ge'ez) calendar used in Ethiopia & Eritrea.
   Ethiopian New Year (Enkutatash) = Sept 11 (or 12 on leap years) in
   the Gregorian calendar. The Ethiopian calendar has 13 months:
   12 months of 30 days + 1 intercalary month (Pagume) of 5-6 days.
═══════════════════════════════════════════════════════════════════ */

export const ETHIOPIAN_MONTHS = [
  "Meskerem", // 1  — Sept/Oct
  "Tikimt",   // 2  — Oct/Nov
  "Hidar",    // 3  — Nov/Dec
  "Tahsas",   // 4  — Dec/Jan
  "Tir",      // 5  — Jan/Feb
  "Yekatit",  // 6  — Feb/Mar
  "Megabit",  // 7  — Mar/Apr
  "Miazia",   // 8  — Apr/May
  "Ginbot",   // 9  — May/Jun
  "Sene",     // 10 — Jun/Jul
  "Hamle",    // 11 — Jul/Aug
  "Nehase",   // 12 — Aug/Sep
  "Pagume",   // 13 — Intercalary
];

/** Convert Gregorian year/month/day → Julian Day Number */
function gregorianToJDN(year, month, day) {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

/** Convert Julian Day Number → Ethiopian { year, month, day } */
function jdnToEthiopian(jdn) {
  const ERA = 1723856; // JDN of Ethiopian epoch
  const r = (jdn - ERA) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - ERA) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month: Math.min(month, 13), day };
}

/** Convert a JS Date → Ethiopian calendar object */
export function toEthiopianDate(jsDate) {
  const d = jsDate instanceof Date ? jsDate : new Date(jsDate);
  const jdn = gregorianToJDN(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const eth = jdnToEthiopian(jdn);
  return {
    year: eth.year,
    month: eth.month,
    day: eth.day,
    monthName: ETHIOPIAN_MONTHS[eth.month - 1] || "Pagume",
    formatted: `${ETHIOPIAN_MONTHS[eth.month - 1] || "Pagume"} ${eth.day}, ${eth.year} E.C.`,
  };
}

/** Convert Ethiopian year/month/day → JS Date (Gregorian) */
export function fromEthiopianDate(ethYear, ethMonth, ethDay) {
  const ERA = 1723856;
  const jdn =
    ERA +
    365 * (ethYear - 1) +
    Math.floor(ethYear / 4) +
    30 * (ethMonth - 1) +
    ethDay -
    1;
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const dd = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * dd) / 4);
  const mm = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * mm + 2) / 5) + 1;
  const month = mm + 3 - 12 * Math.floor(mm / 10);
  const year = 100 * b + dd - 4800 + Math.floor(mm / 10);
  return new Date(year, month - 1, day);
}

/**
 * Format a "YYYY-MM-DD" string for display based on calendar system.
 * calendarSystem: "gregorian" | "ethiopian"
 */
export function formatDateForDisplay(dateStr, calendarSystem = "gregorian") {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return dateStr;
  if (calendarSystem === "ethiopian") {
    const eth = toEthiopianDate(d);
    return eth.formatted;
  }
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/** Format a 24h "HH:MM" time string to 12h "08:00 AM" */
export function format24hTo12h(time24) {
  if (!time24) return "";
  const [hStr, mStr] = time24.split(":");
  const h = parseInt(hStr, 10);
  const m = mStr || "00";
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${m} ${ampm}`;
}

/* ═══════════════════════════════════════════════════════════════════
   DEFAULT SETTINGS
═══════════════════════════════════════════════════════════════════ */
export const DEFAULT_HR_SETTINGS = {
  shiftStartTime: "08:00",
  shiftEndTime: "17:00",
  standardWorkHours: 8,
  overtimeMultiplier: 1.5,
  overtimeAlertHours: 4,
  dailyAttendanceCutoff: "18:00",
  lockAttendanceAfterHours: 24,
  defaultCurrency: "ETB",
  calendarSystem: "gregorian",
  requireAttendanceRemarks: true,
  allowHalfDay: true,
  autoApproveLeaves: false,
  notifyPendingTemporaryWorkers: true,
  notifyMissingSubmissions: true,
  notifyExpiringContracts: true,
  notifyOnOvertimeThreshold: true,
  emailDailySummary: true,
};

const STORAGE_KEY = "hr_settings_v1";

const HRSettingsContext = createContext(null);

export function HRSettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) return { ...DEFAULT_HR_SETTINGS, ...JSON.parse(stored) };
    } catch { /* ignore */ }
    return { ...DEFAULT_HR_SETTINGS };
  });

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  }, [settings]);

  const updateSetting = (key, value) =>
    setSettings((prev) => ({ ...prev, [key]: value }));

  const updateSettings = (patch) =>
    setSettings((prev) => ({ ...prev, ...patch }));

  const resetSettings = () => setSettings({ ...DEFAULT_HR_SETTINGS });

  return (
    <HRSettingsContext.Provider value={{ settings, updateSetting, updateSettings, resetSettings }}>
      {children}
    </HRSettingsContext.Provider>
  );
}

export function useHRSettings() {
  const ctx = useContext(HRSettingsContext);
  if (!ctx) return { settings: { ...DEFAULT_HR_SETTINGS }, updateSetting: () => {}, updateSettings: () => {}, resetSettings: () => {} };
  return ctx;
}
