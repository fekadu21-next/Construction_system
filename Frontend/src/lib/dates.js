const DAY = 86_400_000;
const pad = (n) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD. (toISOString() is UTC and is wrong 00:00-03:00 in Ethiopia.) */
export const toDateInput = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const todayLocal = () => toDateInput();

export const dateOnly = (value) => (value ? String(value).split("T")[0] : null);
export const toUtcMs = (value) => {
  const d = dateOnly(value);
  return d ? Date.parse(`${d}T00:00:00Z`) : null;
};

/** True only once the whole due day has passed. */
export const isBeforeToday = (value) => {
  const d = dateOnly(value);
  return Boolean(d) && d < todayLocal();
};

/** Whole days from `from` to `to`; null when either date is missing. */
export const daysBetween = (from, to) => {
  const a = toUtcMs(from);
  const b = toUtcMs(to);
  return a == null || b == null ? null : Math.round((b - a) / DAY);
};

export const daysLate = (due) => (isBeforeToday(due) ? daysBetween(due, todayLocal()) : 0);