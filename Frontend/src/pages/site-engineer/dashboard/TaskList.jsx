// pages/site-engineer/dashboard/TaskList.jsx
import React, { useMemo } from "react";
import { Eye } from "lucide-react";
import { Button, CountPill, EmptyState, SectionCard, Tabs } from "../../../components/common/index.js";
import TaskCard from "../../../features/tasks/components/TaskCard.jsx";
import { TASK_FILTERS } from "./selectors.js";

const FILTERS = [
  { id: "ALL", label: "All" },
  { id: "PRIORITY", label: "High priority" },
  { id: "ATTENTION", label: "Overdue / blocked" },
];
const MAX_ROWS = 6;

export default function TaskList({ tasks, filter, onFilter, onView, onEdit, onSignoff, className = "" }) {
  const tabs = useMemo(
    () => FILTERS.map((f) => ({ ...f, count: tasks.filter(TASK_FILTERS[f.id]).length })),
    [tasks]
  );
  const visible = useMemo(() => tasks.filter(TASK_FILTERS[filter]), [tasks, filter]);

  return (
    <SectionCard
      className={className}
      title="Assigned field tasks"
      badge={<CountPill tone="blue">{tasks.length}</CountPill>}
      headerRight={<Tabs size="sm" label="Task filter" tabs={tabs} activeTab={filter} onChange={onFilter} />}
      footerLink={{
        to: "/site-engineer/tasks",
        label: visible.length > MAX_ROWS ? `View all ${visible.length} tasks` : "Open task manager",
      }}
    >
      {visible.length === 0 ? (
        <EmptyState
          title="No matching tasks"
          description={
            filter === "ATTENTION"
              ? "Nothing is overdue or blocked."
              : "No active tasks in this category. Check the task manager for all assignments."
          }
        />
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {visible.slice(0, MAX_ROWS).map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              actions={
                <>
                  <Button variant="ghost" size="sm" icon={Eye} onClick={() => onView(task)}>
                    Details
                  </Button>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => onEdit(task)}>
                      Update progress
                    </Button>
                    {task.status === "IN_PROGRESS" && (
                      <Button size="sm" onClick={() => onSignoff(task)}>
                        Ready for sign-off
                      </Button>
                    )}
                  </div>
                </>
              }
            />
          ))}
        </ul>
      )}
    </SectionCard>
  );
}