import React from "react";
import { BrainCircuit } from "lucide-react";
import { EmptyState, PageShell, ProjectFilter, RefreshButton } from "../../components/common/index.js";
import AiInsightsSummary from "./ai-insights/AiInsightsSummary.jsx";
import InsightCard from "./ai-insights/InsightCard.jsx";
import { useAiInsights } from "./ai-insights/useAiInsights.js";

export default function PMAiInsightsPage() {
  const ai = useAiInsights();

  const selector = (
    <ProjectFilter
      projects={ai.projects}
      value={ai.projectFilter}
      onChange={ai.setProjectFilter}
      allLabel={`All projects (${ai.projects.length})`}
      className="font-bold"
    />
  );

  return (
    <PageShell
      title="AI Insights"
      subtitle="Delay and cost forecasts derived from actual field data — never invented when data is thin."
      badge={<span className="rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-xs font-bold text-purple-700 dark:border-purple-900/60 dark:bg-purple-950/50 dark:text-purple-300">Predictive</span>}
      actions={
        <>
          {selector}
          <RefreshButton onClick={ai.query.reload} loading={ai.query.loading} label="Re-analyze" />
        </>
      }
      query={ai.query}
    >
      <AiInsightsSummary summary={ai.summary} />

      {ai.activeInsights.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <EmptyState
            tone="neutral"
            icon={BrainCircuit}
            title="No insights available yet"
            description="There are no active projects to analyze for this filter. Select another project or check back once field activity is recorded."
          />
        </div>
      ) : (
        <div className="space-y-6">
          {ai.activeInsights.map((insight) => (
            <InsightCard key={insight.projectId} insight={insight} />
          ))}
        </div>
      )}
    </PageShell>
  );
}