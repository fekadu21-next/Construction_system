// pages/site-engineer/dashboard/RecentUpdates.jsx
import React, { useState } from "react";
import { Eye } from "lucide-react";
import { Button, EmptyState, SectionCard, StatusBadge, Tabs } from "../../../components/common/index.js";
import { formatDate } from "../../../lib/format.js";

const MAX_ROWS = 4;

function FeedRow({ title, meta, status, viewLabel, onView }) {
  return (
    <li className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
      <div className="min-w-0">
        <p className="truncate text-xs font-bold text-slate-900 dark:text-white">{title}</p>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{meta}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <StatusBadge status={status} size="sm" />
        <Button variant="ghost" size="sm" icon={Eye} aria-label={viewLabel} onClick={onView} />
      </div>
    </li>
  );
}

export default function RecentUpdates({ activities, requests, onViewActivity, onViewRequest }) {
  const [tab, setTab] = useState("activities");
  const isActivities = tab === "activities";
  const list = isActivities ? activities : requests;

  return (
    <SectionCard
      title="Recent site updates"
      headerRight={
        <Tabs
          size="sm"
          label="Update type"
          activeTab={tab}
          onChange={setTab}
          tabs={[
            { id: "activities", label: "Daily logs" },
            { id: "materials", label: "Materials" },
          ]}
        />
      }
      footerLink={{
        to: isActivities ? "/site-engineer/daily-activities" : "/site-engineer/material-requests",
        label: isActivities ? "Open daily activities" : "Open material requests",
      }}
    >
      {list.length === 0 ? (
        <EmptyState
          tone="neutral"
          title={isActivities ? "No recent daily logs" : "No material requests yet"}
        />
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {isActivities
            ? activities.slice(0, MAX_ROWS).map((a) => (
                <FeedRow
                  key={a.id}
                  title={a.title}
                  meta={`${a.projectName} · ${a.date ? formatDate(a.date) : "Recent"}`}
                  status={a.status}
                  viewLabel={`View activity: ${a.title}`}
                  onView={() => onViewActivity(a)}
                />
              ))
            : requests.slice(0, MAX_ROWS).map((r) => (
                <FeedRow
                  key={r.id}
                  title={`#${r.number} · ${r.summary || "Materials"}`}
                  meta={`${r.projectName} · ${r.items.length} ${r.items.length === 1 ? "item" : "items"}`}
                  status={r.status}
                  viewLabel={`View requisition #${r.number}`}
                  onView={() => onViewRequest(r)}
                />
              ))}
        </ul>
      )}
    </SectionCard>
  );
}