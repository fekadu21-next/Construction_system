/**
 * Helpers for tracking equipment / workforce quantities allocated to activities.
 * Activity requirement notes use the same readable summary format as materials:
 *   "Excavator 20t — 2 units; Crane 50t — 1 units"
 *   "MASON — 4 workers; CARPENTER — 3 workers"
 */

const escapeRegex = (value) => String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const formatResourceRequirement = (name, quantity, unit) =>
  `${name} — ${quantity} ${unit}`;

export const sumAllocatedFromNotes = (notes, field, name) => {
  const pattern = new RegExp(`${escapeRegex(name)}\\s*—\\s*([\\d.]+)`, "g");
  let total = 0;
  for (const entry of notes || []) {
    const text = String(entry?.[field] || "");
    for (const match of text.matchAll(pattern)) {
      total += Number(match[1]) || 0;
    }
  }
  return Math.round(total * 100) / 100;
};
