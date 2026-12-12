export const formatDate = (d) => (d ? String(d).split("T")[0] : "—");
export const formatETB = (n) => `ETB ${Number(n || 0).toLocaleString()}`;
export const formatETBk = (n) => `ETB ${(Number(n || 0) / 1000).toFixed(0)}k`;
export const shortId = (id) => (id ? String(id).substring(0, 8).toUpperCase() : "");
export const roundPct = (n) => Math.round(Number(n) || 0);