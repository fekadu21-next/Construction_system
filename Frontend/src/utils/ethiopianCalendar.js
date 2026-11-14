/**
 * Ethiopian Calendar Converter & Formatter Utility
 * Accurately converts between Gregorian and Ethiopian (Ge'ez) Calendar dates.
 */

// Gregorian to Julian Day Number (JDN)
export function gregorianToJDN(year, month, day) {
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

// Julian Day Number to Gregorian Date { year, month, day }
export function jdnToGregorian(jdn) {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

// Julian Day Number to Ethiopian Date { year, month, day }
export function jdnToEthiopian(jdn) {
  const r = (jdn - 1723856) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year =
    4 * Math.floor((jdn - 1723856) / 1461) +
    Math.floor(r / 365) -
    Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month, day };
}

// Ethiopian Date to Julian Day Number (JDN)
export function ethiopianToJDN(year, month, day) {
  return 1724221 + 365 * (year - 1) + Math.floor(year / 4) + 30 * (month - 1) + day - 1;
}

// Convert Ethiopian Date to Gregorian Date object
export function ethiopianToGregorianDate(ethYear, ethMonth, ethDay) {
  const jdn = ethiopianToJDN(Number(ethYear), Number(ethMonth), Number(ethDay));
  const g = jdnToGregorian(jdn);
  const pad = (n) => String(n).padStart(2, "0");
  const isoStr = `${g.year}-${pad(g.month)}-${pad(g.day)}`;
  return { ...g, iso: isoStr, date: new Date(g.year, g.month - 1, g.day) };
}

// Convert a JS Date or date string to Ethiopian { year, month, day }
export function toEthiopianDate(inputDate) {
  const date = inputDate instanceof Date ? inputDate : new Date(inputDate || Date.now());
  if (isNaN(date.getTime())) {
    return { year: 2019, month: 3, day: 5 };
  }
  const jdn = gregorianToJDN(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return jdnToEthiopian(jdn);
}

// Ethiopian Month Names
export const ETHIOPIAN_MONTHS = {
  en: [
    "Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yakatit",
    "Megabit", "Miazia", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume"
  ],
  am: [
    "መስከረም", "ጥቅምት", "ኅዳር", "ታኅሣሥ", "ጥር", "የካቲት",
    "መጋቢት", "ሚያዝያ", "ግንቦት", "ሰኔ", "ሐምሌ", "ነሐሴ", "ጷጉሜን"
  ]
};

// Day names
export const DAY_NAMES = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  am: ["እሑድ", "ሰኞ", "ማክሰኞ", "ረቡዕ", "ሐሙስ", "ዓርብ", "ቅዳሜ"]
};

/**
 * Formats a date string or Date object based on user calendar preference and language.
 */
export function formatSiteDate(dateInput, calendarType = "gregorian", lang = "en") {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput || Date.now());
  const valid = !isNaN(d.getTime());
  const safeDate = valid ? d : new Date();

  const isEthiopian = calendarType === "ethiopian";
  const language = lang === "am" ? "am" : "en";

  if (isEthiopian) {
    const eth = toEthiopianDate(safeDate);
    const dayName = DAY_NAMES[language][safeDate.getDay()];
    const monthName = ETHIOPIAN_MONTHS[language][eth.month - 1] || `Month ${eth.month}`;

    if (language === "am") {
      return `${dayName}፣ ${monthName} ${eth.day} ቀን ${eth.year} ዓ.ም`;
    }
    return `${dayName}, ${monthName} ${eth.day}, ${eth.year} E.C.`;
  }

  // Gregorian
  const dayName = DAY_NAMES[language][safeDate.getDay()];
  const gMonthEn = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const gMonthAm = [
    "ጃንዋሪ", "ፌብሩዋሪ", "ማርች", "ኤፕሪል", "ሜይ", "ጁን",
    "ጁላይ", "ኦገስት", "ሴፕቴምበር", "ኦክቶበር", "ኖቬምበር", "ዲሴምበር"
  ];

  const mName = language === "am" ? gMonthAm[safeDate.getMonth()] : gMonthEn[safeDate.getMonth()];
  return `${dayName}, ${mName} ${safeDate.getDate()}, ${safeDate.getFullYear()}`;
}

/**
 * Short formatted date representation (e.g. "ኅዳር 05, 2019" or "14 Nov 2026")
 */
export function formatSiteShortDate(dateInput, calendarType = "gregorian", lang = "en") {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput || Date.now());
  if (isNaN(d.getTime())) return "—";

  const isEthiopian = calendarType === "ethiopian";
  const language = lang === "am" ? "am" : "en";

  if (isEthiopian) {
    const eth = toEthiopianDate(d);
    const monthName = ETHIOPIAN_MONTHS[language][eth.month - 1] || `M${eth.month}`;
    const dayPad = String(eth.day).padStart(2, "0");
    if (language === "am") {
      return `${monthName} ${dayPad}፣ ${eth.year} ዓ.ም`;
    }
    return `${monthName} ${dayPad}, ${eth.year} E.C.`;
  }

  return d.toLocaleDateString(language === "am" ? "am-ET" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

/**
 * Get active calendar preference from localStorage
 */
export function getActiveCalendarType() {
  return localStorage.getItem("supervisor_calendar_type") || "gregorian";
}

/**
 * Set active calendar preference in localStorage
 */
export function setActiveCalendarType(type) {
  const safeType = type === "ethiopian" ? "ethiopian" : "gregorian";
  localStorage.setItem("supervisor_calendar_type", safeType);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("supervisor_calendar_change"));
  }
}
