// features/material-requests/utils.js
/** "100 Bags" for one item, "3 items" / "2 of 3 items" for several. null when nothing to show. */
export function quantitySummary(items, field) {
  if (items.length === 0) return null;
  if (items.length === 1) {
    const [item] = items;
    return item[field] == null ? null : `${item[field]} ${item.unit}`;
  }
  const count = items.filter((i) => i[field] != null).length;
  if (count === 0) return null;
  return field === "quantity" ? `${count} items` : `${count} of ${items.length} items`;
}