import {
  formatChartValue,
  formatDateLabel,
  formatReportValue,
} from "./projectReportFormat.js";

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function reportMetaRows(report) {
  const meta = report?.meta || {};
  const project = meta.project || {};
  const filters = meta.appliedFilters || {};
  const rows = [
    ["Project", project.name || project.projectName || "—"],
    ["Project Code", project.code || project.projectCode || "—"],
    ["Report Type", meta.reportTypeLabel || meta.reportType || "—"],
    ["Reporting Period", meta.period?.label || "—"],
    ["Generated Date", meta.generatedAt ? new Date(meta.generatedAt).toLocaleString() : "—"],
    ["Activity Filter", filters.activityName || "All Activities"],
  ];
  if (filters.resourceTypeLabel) {
    rows.push(["Resource Filter", filters.resourceTypeLabel]);
  }
  return rows;
}

function buildChartRows(chart, currency = "ETB") {
  if (!chart || !chart.hasData) return [];
  if (chart.chartType === "line" || chart.chartType === "groupedBars") {
    const series = chart.series || [];
    return (chart.points || []).map((point) => {
      const row = { Period: point.label };
      for (const item of series) {
        row[item.name] = formatChartValue(
          point[item.key],
          chart.unit,
          currency,
          point.unit
        );
      }
      return row;
    });
  }
  if (chart.chartType === "bars") {
    return (chart.points || []).map((point) => ({
      Period: point.label,
      Value: formatChartValue(point.value, chart.unit, currency),
    }));
  }
  if (chart.chartType === "donut") {
    return (chart.items || []).map((item) => ({
      Label: item.label,
      Value: formatChartValue(item.value, chart.unit, currency),
    }));
  }
  if (chart.chartType === "percentBars") {
    return (chart.items || []).map((item) => ({
      Label: item.label,
      Utilization:
        item.value === null || item.value === undefined ? "—" : `${item.value}%`,
      Detail: item.display || "",
    }));
  }
  return [];
}

function buildExportModel(report) {
  const meta = report?.meta || {};
  const currency = meta.currency || meta.project?.currency || "ETB";
  return {
    title: `${
      meta.project?.name || meta.project?.projectName || "Project"
    } — ${meta.reportTypeLabel || "Report"}`,
    metaRows: reportMetaRows(report),
    kpis: (report?.kpis || []).map((kpi) => ({
      label: kpi.label,
      value: kpi.value,
      hint: kpi.hint || "",
    })),
    charts: [
      {
        title: report?.charts?.primary?.title,
        rows: buildChartRows(report?.charts?.primary, currency),
      },
      {
        title: report?.charts?.secondary?.title,
        rows: buildChartRows(report?.charts?.secondary, currency),
      },
    ].filter((chart) => chart.rows.length > 0),
    tables: (report?.tables || []).map((table) => ({
      title: table.title,
      headers: (table.columns || []).map((column) => column.label),
      rows: (table.rows || []).map((row) =>
        (table.columns || []).map((column) => {
          const value = formatReportValue(column, row[column.key], row, currency);
          return column.type === "status" ? row.statusLabel || value : value;
        })
      ),
    })),
    notes: report?.notes || [],
    currency,
  };
}

function sanitizeFilenamePart(value) {
  return String(value || "")
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 60);
}

export function projectReportFilename(report, extension) {
  const meta = report?.meta || {};
  const project = sanitizeFilenamePart(
    meta.project?.name || meta.project?.projectName || "Project"
  );
  const type = sanitizeFilenamePart(meta.reportTypeLabel || meta.reportType || "Report");
  const start = sanitizeFilenamePart(meta.period?.startDate || "");
  const end = sanitizeFilenamePart(meta.period?.endDate || "");
  return `${project}_${type}_${start}_${end}.${extension}`;
}

export function exportProjectReportToExcel(report) {
  if (!report) return;
  const model = buildExportModel(report);
  const { meta } = report;

  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head><meta charset="utf-8" /></head>
    <body>
      <h1>${escapeHtml(model.title)}</h1>
      <table border="1" cellspacing="0" cellpadding="4">
        ${model.metaRows
          .map(
            ([label, value]) =>
              `<tr><td><strong>${escapeHtml(label)}</strong></td><td>${escapeHtml(value)}</td></tr>`
          )
          .join("")}
      </table>
      <h2>Key Performance Indicators</h2>
      <table border="1" cellspacing="0" cellpadding="4">
        <tr><th>Metric</th><th>Value</th><th>Note</th></tr>
        ${model.kpis
          .map(
            (kpi) =>
              `<tr><td>${escapeHtml(kpi.label)}</td><td>${escapeHtml(
                kpi.value
              )}</td><td>${escapeHtml(kpi.hint)}</td></tr>`
          )
          .join("")}
      </table>
  `;

  model.charts.forEach((chart) => {
    const headers = Object.keys(chart.rows[0]);
    html += `
      <h2>${escapeHtml(chart.title)}</h2>
      <table border="1" cellspacing="0" cellpadding="4">
        <tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>
        ${chart.rows
          .map(
            (row) =>
              `<tr>${headers
                .map((header) => `<td>${escapeHtml(row[header])}</td>`)
                .join("")}</tr>`
          )
          .join("")}
      </table>
    `;
  });

  model.tables.forEach((table) => {
    html += `
      <h2>${escapeHtml(table.title)}</h2>
      <table border="1" cellspacing="0" cellpadding="4">
        <tr>${table.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>
        ${
          table.rows.length
            ? table.rows
                .map(
                  (row) =>
                    `<tr>${row
                      .map((cell) => `<td>${escapeHtml(cell)}</td>`)
                      .join("")}</tr>`
                )
                .join("")
            : `<tr><td colspan="${Math.max(1, table.headers.length)}">No data found for the selected filters.</td></tr>`
        }
      </table>
    `;
  });

  if (model.notes.length) {
    html += `<h2>Report Notes</h2><ul>${model.notes
      .map((note) => `<li>${escapeHtml(note)}</li>`)
      .join("")}</ul>`;
  }

  html += `</body></html>`;

  const blob = new Blob([html], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = projectReportFilename(report, "xls");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportProjectReportToPDF(report) {
  if (!report) return;
  const model = buildExportModel(report);

  const win = window.open("", "_blank", "width=1000,height=760");
  if (!win) {
    window.print();
    return;
  }

  let body = `
    <style>
      * { box-sizing: border-box; }
      body { font-family: Arial, Helvetica, sans-serif; padding: 28px; color: #0f172a; }
      h1 { font-size: 20px; margin: 0 0 6px; }
      h2 { font-size: 14px; margin: 22px 0 8px; padding-bottom: 4px; border-bottom: 1px solid #cbd5e1; }
      .meta { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 18px; font-size: 11px; color: #334155; margin: 10px 0 5px; }
      .meta span strong { color: #0f172a; }
      .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }
      .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 9px 10px; page-break-inside: avoid; }
      .kpi .label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.04em; color: #64748b; font-weight: 700; }
      .kpi .value { font-size: 15px; font-weight: 800; margin-top: 3px; }
      .kpi .hint { font-size: 9px; color: #64748b; margin-top: 3px; }
      table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 10.5px; }
      th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: top; }
      th { background: #f1f5f9; font-weight: 700; }
      tr { page-break-inside: avoid; }
      .notes { font-size: 10.5px; color: #475569; padding-left: 18px; }
      .footer { margin-top: 24px; font-size: 9px; color: #94a3b8; }
      @media print { body { padding: 10mm; } }
    </style>
    <h1>${escapeHtml(model.title)}</h1>
    <div class="meta">
      ${model.metaRows
        .map(
          ([label, value]) =>
            `<span><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</span>`
        )
        .join("")}
    </div>
    <h2>Key Performance Indicators</h2>
    <div class="kpi-grid">
      ${model.kpis
        .map(
          (kpi) => `
            <div class="kpi">
              <div class="label">${escapeHtml(kpi.label)}</div>
              <div class="value">${escapeHtml(kpi.value)}</div>
              <div class="hint">${escapeHtml(kpi.hint)}</div>
            </div>`
        )
        .join("")}
    </div>
  `;

  model.charts.forEach((chart) => {
    const headers = Object.keys(chart.rows[0]);
    body += `
      <h2>${escapeHtml(chart.title)}</h2>
      <table>
        <tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>
        ${chart.rows
          .map(
            (row) =>
              `<tr>${headers
                .map((header) => `<td>${escapeHtml(row[header])}</td>`)
                .join("")}</tr>`
          )
          .join("")}
      </table>
    `;
  });

  model.tables.forEach((table) => {
    body += `
      <h2>${escapeHtml(table.title)}</h2>
      <table>
        <tr>${table.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>
        ${
          table.rows.length
            ? table.rows
                .map(
                  (row) =>
                    `<tr>${row
                      .map((cell) => `<td>${escapeHtml(cell)}</td>`)
                      .join("")}</tr>`
                )
                .join("")
            : `<tr><td colspan="${Math.max(1, table.headers.length)}">No data found for the selected filters.</td></tr>`
        }
      </table>
    `;
  });

  if (model.notes.length) {
    body += `<h2>Report Notes</h2><ul class="notes">${model.notes
      .map((note) => `<li>${escapeHtml(note)}</li>`)
      .join("")}</ul>`;
  }

  body += `<div class="footer">Generated ${escapeHtml(
    formatDateLabel(report.meta?.generatedAt)
  )} — ${escapeHtml(report.meta?.project?.name || "")}</div>`;

  win.document.write(`
    <html>
      <head>
        <title>${escapeHtml(model.title)}</title>
      </head>
      <body>${body}</body>
    </html>
  `);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);
}
