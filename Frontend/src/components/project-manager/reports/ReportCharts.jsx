import { BarChart3, PieChart, TrendingUp } from "lucide-react";
import { formatCompactCurrency } from "../budget/budgetUtils.js";
import {
  formatChartValue,
  formatDateShort,
  formatReportNumber,
} from "../../../utils/projectReportFormat.js";

function Panel({ isDark, className = "", children }) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        isDark
          ? "bg-[#0d1c33] border-slate-800"
          : "bg-white border-slate-200/80 shadow-xs"
      } ${className}`}
    >
      {children}
    </div>
  );
}

function EmptyChart({ text }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
      <BarChart3 className="w-6 h-6 text-slate-400 mb-2" />
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 max-w-xs">
        {text || "No data found for the selected filters."}
      </p>
    </div>
  );
}

function ChartHeader({ icon: Icon, title, iconClass = "text-teal-500", children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
      <div className="flex items-center gap-2 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 ${iconClass}`} />
        <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

function Legend({ items }) {
  return (
    <div className="flex items-center gap-3 text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex-wrap justify-end">
      {items.map((item) => (
        <span key={item.name} className="flex items-center gap-1.5">
          <span
            className="w-2.5 h-2.5 rounded-sm"
            style={{ backgroundColor: item.color }}
          />
          {item.name}
        </span>
      ))}
    </div>
  );
}

function formatBucketLabel(label, dense) {
  if (!label) return "";
  if (!dense) return formatDateShort(label);
  try {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(label))
      ? new Date(`${label}T00:00:00`)
      : new Date(label);
    if (Number.isNaN(date.getTime())) return String(label);
    return date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
  } catch {
    return String(label);
  }
}

function shortValue(value, unit, currency) {
  const numeric = Number(value) || 0;
  switch (unit) {
    case "currency":
      return formatCompactCurrency(numeric, currency);
    case "percent":
      return `${formatReportNumber(numeric, 0)}%`;
    case "days":
      return `${formatReportNumber(numeric, 0)}d`;
    case "hours":
      return `${formatReportNumber(numeric, 0)}h`;
    default:
      return formatReportNumber(
        numeric,
        !Number.isInteger(numeric) && Math.abs(numeric) < 100 ? 1 : 0
      );
  }
}

function LineChart({ chart, currency }) {
  const points = chart.points || [];
  if (!chart.hasData || points.length === 0) {
    return <EmptyChart text={chart.emptyText} />;
  }
  const series = chart.series || [
    { key: "planned", name: "Planned Progress", color: "#64748b" },
    { key: "actual", name: "Actual Progress", color: "#f97316" },
  ];
  const width = 640;
  const height = 250;
  const padding = { left: 40, right: 18, top: 20, bottom: 36 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const count = points.length;
  const xAt = (index) =>
    padding.left + (count > 1 ? (index / (count - 1)) * plotWidth : plotWidth / 2);
  const yAt = (value) =>
    padding.top + (1 - Math.min(100, Math.max(0, Number(value) || 0)) / 100) * plotHeight;

  const tickStep = Math.max(1, Math.ceil(count / 6));
  const dense = count > 16;
  const actualItem = series.find((s) => s.key === "actual") || series[series.length - 1];
  const areaPoints = points
    .map((point, index) => {
      const value = point[actualItem?.key];
      if (value === null || value === undefined) return null;
      return { x: xAt(index), y: yAt(value) };
    })
    .filter(Boolean);
  const areaPath =
    areaPoints.length > 1
      ? `M ${areaPoints[0].x.toFixed(1)} ${(padding.top + plotHeight).toFixed(1)} ` +
        areaPoints.map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(" ") +
        ` L ${areaPoints[areaPoints.length - 1].x.toFixed(1)} ${(padding.top + plotHeight).toFixed(1)} Z`
      : "";

  return (
    <div>
      <ChartHeader icon={TrendingUp} title={chart.title} iconClass="text-orange-500">
        <Legend items={series} />
      </ChartHeader>
      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-60"
          role="img"
          aria-label={chart.title}
        >
          <defs>
            <linearGradient id="reportActualAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={actualItem?.color || "#f97316"} stopOpacity="0.28" />
              <stop offset="100%" stopColor={actualItem?.color || "#f97316"} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {areaPath ? <path d={areaPath} fill="url(#reportActualAreaGrad)" /> : null}
          {[0, 25, 50, 75, 100].map((tick) => {
            const y = yAt(tick);
            return (
              <g key={tick}>
                <line
                  x1={padding.left}
                  x2={width - padding.right}
                  y1={y}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeDasharray={tick === 0 ? undefined : "4 4"}
                />
                <text
                  x={padding.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[9px] font-semibold"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {points.map((point, index) => {
            if (
              index !== 0 &&
              index !== count - 1 &&
              index % tickStep !== 0
            ) {
              return null;
            }
            if (index !== count - 1 && count - 1 - index < tickStep / 2) return null;
            return (
              <text
                key={`x-${point.label}-${index}`}
                x={xAt(index)}
                y={height - 12}
                textAnchor="middle"
                className="fill-slate-400 text-[9px] font-semibold"
              >
                {formatBucketLabel(point.label, dense)}
              </text>
            );
          })}

          {series.map((item) => {
            const path = points
              .map((point, index) => {
                const value = point[item.key];
                if (value === null || value === undefined) return null;
                return `${index === 0 ? "M" : "L"} ${xAt(index).toFixed(1)} ${yAt(
                  value
                ).toFixed(1)}`;
              })
              .filter(Boolean)
              .join(" ");
            if (!path) return null;
            return (
              <g key={item.key}>
                <path
                  d={path}
                  fill="none"
                  stroke={item.color}
                  strokeWidth="2.5"
                  strokeDasharray={item.key === "planned" ? "5 4" : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
                {points.map((point, index) => {
                  const value = point[item.key];
                  if (value === null || value === undefined) return null;
                  if (count > 20 && index !== count - 1) return null;
                  return (
                    <circle
                      key={`${item.key}-${index}`}
                      cx={xAt(index)}
                      cy={yAt(value)}
                      r={count > 12 ? 2.2 : 3}
                      fill={item.color}
                      className="stroke-white dark:stroke-[#0d1c33]"
                      strokeWidth="1.5"
                    >
                      <title>{`${formatBucketLabel(point.label, false)} Ã¢â‚¬â€ ${
                        item.name
                      }: ${formatChartValue(value, chart.unit, currency)}`}</title>
                    </circle>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function GroupedBarsChart({ chart, currency }) {
  const points = chart.points || [];
  if (!chart.hasData || points.length === 0) {
    return <EmptyChart text={chart.emptyText} />;
  }
  const plannedSeries = (chart.series || []).find((item) => item.key === "planned") || {
    key: "planned",
    name: "Allocated / Planned",
    color: "#3b82f6",
  };
  const actualSeries = (chart.series || []).find((item) => item.key === "actual") || {
    key: "actual",
    name: "Actual",
    color: "#10b981",
  };
  const remainingSeries = {
    key: "remaining",
    name: "Remaining",
    color: "#f59e0b",
  };
  const normalizedPoints = points.map((pt) => {
    const p = Number(pt.planned) || 0;
    const a = Number(pt.actual) || 0;
    return {
      ...pt,
      remaining: pt.remaining !== undefined ? pt.remaining : Math.max(0, p - a),
    };
  });
  const maxValue = Math.max(
    1,
    ...normalizedPoints.flatMap((point) => [
      Number(point.planned) || 0,
      Number(point.actual) || 0,
      Number(point.remaining) || 0,
    ])
  );

  const renderBar = (point, key, seriesItem) => {
    const raw = point[key];
    const hasValue = raw !== null && raw !== undefined;
    const numeric = Number(raw) || 0;
    const heightPct = hasValue && numeric > 0 ? Math.max((numeric / maxValue) * 100, 3) : 0;
    return (
      <div
        className="flex flex-col items-center justify-end w-1/2 max-w-[34px]"
        style={{ height: "calc(100% - 16px)" }}
      >
        {hasValue && numeric > 0 ? (
          <span
            className="text-[9px] font-bold mb-0.5 tabular-nums whitespace-nowrap"
            style={{ color: seriesItem.color }}
          >
            {shortValue(
              numeric,
              chart.unit,
              currency,
              chart.perPointUnit ? point.unit : ""
            )}
          </span>
        ) : null}
        {heightPct > 0 ? (
          <div
            className="w-full rounded-t-md transition-all duration-300"
            style={{
              height: `${heightPct}%`,
              backgroundColor: seriesItem.color,
            }}
            title={`${point.label} Ã¢â‚¬â€ ${seriesItem.name}: ${formatChartValue(
              numeric,
              chart.unit,
              currency,
              chart.perPointUnit ? point.unit : ""
            )}`}
          />
        ) : (
          <div className="w-full" />
        )}
      </div>
    );
  };

  return (
    <div>
      <ChartHeader icon={BarChart3} title={chart.title}>
        <Legend items={[plannedSeries, actualSeries, remainingSeries]} />
      </ChartHeader>
      <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
        <div
          className="flex items-end gap-3 sm:gap-5 h-64 px-1"
          style={{
            minWidth: `${Math.max(100, normalizedPoints.length * 98)}px`,
          }}
        >
          {normalizedPoints.map((point, index) => (
            <div
              key={`${point.label}-${index}`}
              className="flex-1 min-w-[84px] flex flex-col items-center justify-end h-full"
            >
              <div className="flex items-end justify-center gap-1 w-full h-48">
                {renderBar(point, "planned", plannedSeries)}
                {renderBar(point, "actual", actualSeries)}
                {renderBar(point, "remaining", remainingSeries)}
              </div>
              <span
                className="mt-2 text-[10px] font-semibold text-slate-600 dark:text-slate-300 text-center leading-tight w-full"
                style={{
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
                title={point.label}
              >
                {point.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BarsChart({ chart, currency }) {
  const points = chart.points || [];
  if (!chart.hasData || points.length === 0) {
    return <EmptyChart text={chart.emptyText} />;
  }
  const maxValue = Math.max(1, ...points.map((point) => Number(point.value) || 0));
  const dense = points.length > 16;
  const barColor = chart.color || "#3b82f6";

  return (
    <div>
      <ChartHeader icon={BarChart3} title={chart.title}>
        <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
          ({currency})
        </span>
      </ChartHeader>
      <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
        <div
          className="flex items-end gap-2 h-64 px-1"
          style={{ minWidth: `${Math.max(100, points.length * 46)}px` }}
        >
          {points.map((point, index) => {
            const numeric = Number(point.value) || 0;
            const heightPct =
              numeric > 0 ? Math.max((numeric / maxValue) * 100, 3) : 0;
            return (
              <div
                key={`${point.label}-${index}`}
                className="flex-1 min-w-[32px] flex flex-col items-center justify-end h-full"
              >
                <div className="flex items-end justify-center w-full h-48">
                  {numeric > 0 ? (
                    <div
                      className="w-full max-w-[34px] rounded-t-md transition-all duration-300"
                      style={{
                        height: `${heightPct}%`,
                        backgroundColor: barColor,
                      }}
                      title={`${formatBucketLabel(
                        point.label,
                        dense
                      )} Ã¢â‚¬â€ ${formatChartValue(numeric, chart.unit, currency)}`}
                    />
                  ) : null}
                </div>
                <span className="mt-2 text-[9px] font-semibold text-slate-500 dark:text-slate-400 text-center whitespace-nowrap">
                  {formatBucketLabel(point.label, dense)}
                </span>
                {numeric > 0 ? (
                  <span className="text-[9px] font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {shortValue(numeric, chart.unit, currency)}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DonutChart({ chart, currency }) {
  const items = (chart.items || []).filter((item) => Number(item.value) > 0);
  if (!chart.hasData || items.length === 0) {
    return <EmptyChart text={chart.emptyText} />;
  }
  const total = items.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  const radius = 58;
  const strokeWidth = 19;
  const circumference = 2 * Math.PI * radius;
  const segments = items.reduce((acc, item) => {
    const prevCumulative = acc.length ? acc[acc.length - 1].cumulativeAfter : 0;
    const fraction = total > 0 ? Number(item.value) / total : 0;
    const dash = fraction * circumference;
    const offset = prevCumulative * circumference;
    acc.push({
      ...item,
      dash,
      offset,
      percent: fraction * 100,
      cumulativeAfter: prevCumulative + fraction,
    });
    return acc;
  }, []);
  const centerValue =
    chart.unit === "currency"
      ? formatCompactCurrency(total, currency)
      : formatReportNumber(total, 1);

  const itemValueText = (item) => {
    if (chart.unit === "currency") {
      return formatCompactCurrency(item.value, currency);
    }
    return formatReportNumber(item.value, 1);
  };

  return (
    <div>
      <ChartHeader icon={PieChart} title={chart.title} iconClass="text-teal-500" />
      <div className="flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="relative w-36 h-36 shrink-0 mx-auto sm:mx-0">
          <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90">
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              strokeWidth={strokeWidth}
              className="text-slate-100 dark:text-slate-800"
              stroke="currentColor"
            />
            {segments.map((segment) => (
              <circle
                key={segment.label}
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke={segment.color || "#3b82f6"}
                strokeWidth={strokeWidth}
                strokeDasharray={`${segment.dash} ${circumference - segment.dash}`}
                strokeDashoffset={-segment.offset}
              >
                <title>{`${segment.label}: ${itemValueText(segment)} (${segment.percent.toFixed(
                  1
                )}%)`}</title>
              </circle>
            ))}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Total
            </span>
            <span className="text-sm font-black text-slate-900 dark:text-white tabular-nums text-center px-2">
              {centerValue}
            </span>
          </div>
        </div>

        <ul className="flex-1 min-w-0 space-y-2.5">
          {items.map((item) => (
            <li key={item.key || item.label} className="flex items-center gap-2.5">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color || "#3b82f6" }}
              />
              <span className="flex-1 min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                {item.label}
                {item.key && item.key !== item.label ? (
                  <span className="ml-1.5 text-[10px] font-mono uppercase text-slate-400">
                    ({item.key})
                  </span>
                ) : null}
              </span>
              <span className="text-[11px] font-bold tabular-nums text-slate-400 w-12 text-right">
                {((Number(item.value) / total) * 100).toFixed(1)}%
              </span>
              <span className="text-xs font-bold tabular-nums text-slate-900 dark:text-white w-24 text-right truncate">
                {itemValueText(item)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PercentBarsChart({ chart }) {
  const items = chart.items || [];
  if (!chart.hasData || items.length === 0) {
    return <EmptyChart text={chart.emptyText} />;
  }
  const visible = items.slice(0, 8);
  const hiddenCount = Math.max(0, items.length - visible.length);

  return (
    <div>
      <ChartHeader
        icon={BarChart3}
        title={chart.title}
        iconClass="text-emerald-500"
      />
      <div className="space-y-3.5">
        {visible.map((item, index) => {
          const value = item.value;
          const hasValue = value !== null && value !== undefined;
          const widthPct = hasValue ? Math.min(100, Math.max(0, Number(value) || 0)) : 0;
          return (
            <div key={`${item.label}-${index}`}>
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate"
                  title={item.label}
                >
                  {item.label}
                </span>
                <span className="text-[11px] font-bold tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                  {hasValue ? `${formatReportNumber(value, 1)}%` : "Ã¢â‚¬â€"}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${widthPct}%`,
                    minWidth: widthPct > 0 ? "4px" : "0px",
                    backgroundColor: item.color || "#3b82f6",
                  }}
                />
              </div>
              {item.display ? (
                <p className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate" title={item.display}>
                  {item.display}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
      {hiddenCount > 0 ? (
        <p className="mt-3 text-[10px] font-semibold text-slate-400 dark:text-slate-500">
          +{hiddenCount} more in the details table below.
        </p>
      ) : null}
    </div>
  );
}

function ChartBody({ chart, currency }) {
  if (!chart) return <EmptyChart />;
  switch (chart.chartType) {
    case "line":
      return <LineChart chart={chart} currency={currency} />;
    case "groupedBars":
      return <GroupedBarsChart chart={chart} currency={currency} />;
    case "bars":
      return <BarsChart chart={chart} currency={currency} />;
    case "donut":
      return <DonutChart chart={chart} currency={currency} />;
    case "percentBars":
      return <PercentBarsChart chart={chart} />;
    default:
      return <EmptyChart text={chart.emptyText} />;
  }
}

export default function ReportCharts({ charts, currency = "ETB", isDark }) {
  if (!charts) return null;
  return (
    <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
      <Panel isDark={isDark} className="xl:col-span-3">
        <ChartBody chart={charts.primary} currency={currency} />
      </Panel>
      <Panel isDark={isDark} className="xl:col-span-2">
        <ChartBody chart={charts.secondary} currency={currency} />
      </Panel>
    </div>
  );
}
