export function formatMetricLabel(key) {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function formatMetricValue(key, value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") {
    const k = key.toLowerCase();
    if (k.includes("percent") || k.includes("utilization")) return `${value}%`;
    if (k.includes("count") || k.includes("workers") || k.includes("days") || k.includes("hours")) {
      return value.toLocaleString();
    }
    return `ETB ${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
  }
  return String(value);
}

export function downloadReportAsExcel(report) {
  if (!report) return;
  const metrics = report.summaryData?.metrics || {};
  const tables = report.summaryData?.tables || {};
  const projectLabel = report.project?.projectName || report.projectName || "Project";

  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head><meta charset="utf-8" /></head>
    <body>
      <h2>${report.title}</h2>
      <p><strong>Report #:</strong> ${report.reportNumber} | <strong>Type:</strong> ${report.reportType} | <strong>Project:</strong> ${projectLabel} | <strong>Period:</strong> ${report.reportingPeriod || ""}</p>
      <h3>Summary Metrics</h3>
      <table border="1" cellspacing="0" cellpadding="4">
        <tr><th>Metric</th><th>Value</th></tr>
        ${Object.entries(metrics)
          .map(([k, v]) => `<tr><td>${formatMetricLabel(k)}</td><td>${formatMetricValue(k, v)}</td></tr>`)
          .join("")}
      </table>
  `;

  Object.entries(tables).forEach(([tName, rows]) => {
    if (!Array.isArray(rows) || rows.length === 0) return;
    const cols = Object.keys(rows[0]);
    html += `
      <h3>${formatMetricLabel(tName)}</h3>
      <table border="1" cellspacing="0" cellpadding="4">
        <tr>${cols.map((c) => `<th>${formatMetricLabel(c)}</th>`).join("")}</tr>
        ${rows.map((r) => `<tr>${cols.map((c) => `<td>${r[c] ?? "—"}</td>`).join("")}</tr>`).join("")}
      </table>
    `;
  });

  html += `</body></html>`;

  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(report.reportNumber || "report").toLowerCase()}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadReportAsPDF(report) {
  if (!report) return;
  const metrics = report.summaryData?.metrics || {};
  const tables = report.summaryData?.tables || {};
  const projectLabel = report.project?.projectName || report.projectName || "Project";

  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    window.print();
    return;
  }

  let bodyHtml = `
    <html>
    <head>
      <title>${report.title}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 28px; color: #0f172a; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        .meta { font-size: 12px; color: #475569; margin-bottom: 18px; }
        h2 { font-size: 14px; margin-top: 20px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background: #f1f5f9; font-weight: bold; }
      </style>
    </head>
    <body>
      <h1>${report.title}</h1>
      <div class="meta">
        Report #: <strong>${report.reportNumber}</strong> &bull;
        Project: <strong>${projectLabel}</strong> &bull;
        Period: <strong>${report.reportingPeriod || "Custom"}</strong> &bull;
        Generated: <strong>${new Date(report.createdAt || Date.now()).toLocaleDateString()}</strong>
      </div>
      ${report.description ? `<p style="font-size:12px;color:#334155;">${report.description}</p>` : ""}
      <h2>Financial Summary</h2>
      <table>
        <tr><th>Metric</th><th>Value</th></tr>
        ${Object.entries(metrics)
          .map(([k, v]) => `<tr><td>${formatMetricLabel(k)}</td><td><strong>${formatMetricValue(k, v)}</strong></td></tr>`)
          .join("")}
      </table>
  `;

  Object.entries(tables).forEach(([tName, rows]) => {
    if (!Array.isArray(rows) || rows.length === 0) return;
    const cols = Object.keys(rows[0]);
    bodyHtml += `
      <h2>${formatMetricLabel(tName)}</h2>
      <table>
        <tr>${cols.map((c) => `<th>${formatMetricLabel(c)}</th>`).join("")}</tr>
        ${rows.map((r) => `<tr>${cols.map((c) => `<td>${r[c] ?? "—"}</td>`).join("")}</tr>`).join("")}
      </table>
    `;
  });

  bodyHtml += `</body></html>`;
  win.document.write(bodyHtml);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 300);
}
