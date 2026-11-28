import { useState } from "react";
import { siteEngineerService } from "../../../services/site-engineer/siteEngineerService.js";
import { dateOnly, toDateInput, todayLocal } from "../../../lib/dates.js";

const INITIAL_DAILY = (projectId) => ({
  projectId,
  activityDate: todayLocal(),
  taskId: "",
  activityDescription: "",
  workCompleted: "",
  progressAchieved: 0,
  laborCount: "",
  equipmentUsed: "",
  materialsUsed: "",
  weatherConditions: "Clear, 24°C",
  safetyObservations: "Full PPE compliance observed, zero incidents",
  issues: "",
  delayReason: "",
  notes: "",
});

const EMPTY_GENERATED = {
  reportTitle: "",
  workCompleted: "",
  reportedProgress: "0%",
  issuesOrDelays: "",
  weatherConditions: "",
  laborCount: 0,
  equipmentActive: "",
  photosAttached: 0,
};

function periodRange(type) {
  const end = new Date();
  const start = new Date();
  if (type === "WEEKLY") start.setDate(end.getDate() - 7);
  else start.setDate(1);
  return { startDate: toDateInput(start), endDate: toDateInput(end) };
}

export function useSiteReportForms({
  selectedProjectId,
  eligibleActivities,
  loadEligibleActivities,
  saveDailyActivity,
  submitProgressReport,
}) {
  const [dailyOpen, setDailyOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [dailyForm, setDailyForm] = useState(() => INITIAL_DAILY(""));
  const [dailyError, setDailyError] = useState("");
  const [viewingActivity, setViewingActivity] = useState(null);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [generateType, setGenerateType] = useState("WEEKLY");
  const [dateRange, setDateRange] = useState({ startDate: "", endDate: "" });
  const [generatedForm, setGeneratedForm] = useState(EMPTY_GENERATED);
  const [generateError, setGenerateError] = useState("");
  const [aggregating, setAggregating] = useState(false);
  const [viewingReport, setViewingReport] = useState(null);

  const openNewDaily = () => {
    setEditingId(null);
    setDailyError("");
    setDailyForm(INITIAL_DAILY(selectedProjectId));
    setDailyOpen(true);
  };

  const openEditDaily = (activity) => {
    setEditingId(activity.id);
    setDailyError("");
    setDailyForm({
      projectId: activity.projectId || selectedProjectId,
      activityDate: dateOnly(activity.activityDate) || todayLocal(),
      taskId: activity.taskId || "",
      activityDescription: activity.activityDescription || "",
      workCompleted: activity.workCompleted || "",
      progressAchieved: activity.progressAchieved || 0,
      laborCount: activity.laborCount || "",
      equipmentUsed: activity.equipmentUsed || "",
      materialsUsed: activity.materialsUsed || "",
      weatherConditions: activity.weatherConditions || "Clear",
      safetyObservations: activity.safetyObservations || "PPE observed",
      issues: activity.issues || "",
      delayReason: activity.delayReason || "",
      notes: activity.notes || "",
    });
    setDailyOpen(true);
  };

  const changeProject = (projectId) => {
    setDailyForm((prev) => ({ ...prev, projectId, taskId: "" }));
    loadEligibleActivities(projectId);
  };

  const selectTask = (taskId) => {
    const task = eligibleActivities.find((item) => item.id === taskId);
    setDailyForm((prev) => ({
      ...prev,
      taskId,
      progressAchieved: task?.progressPercent ?? prev.progressAchieved,
    }));
  };

  const submitDaily = async () => {
    if (!dailyForm.workCompleted.trim()) {
      setDailyError("Work completed summary is required.");
      return;
    }
    const ok = await saveDailyActivity(
      editingId,
      {
        ...dailyForm,
        projectId: dailyForm.projectId || selectedProjectId,
        taskId: dailyForm.taskId || undefined,
        activityDescription:
          dailyForm.activityDescription.trim() ||
          (dailyForm.taskId ? "Execution of assigned activity" : "General site operation"),
        workCompleted: dailyForm.workCompleted.trim(),
        progressAchieved: Number(dailyForm.progressAchieved || 0),
        laborCount: dailyForm.laborCount ? Number(dailyForm.laborCount) : 0,
        status: "SUBMITTED",
      },
      false
    );
    if (ok) setDailyOpen(false);
  };

  const openGenerate = async (type) => {
    setGenerateType(type);
    setGenerateError("");
    const range = periodRange(type);
    setDateRange(range);
    setGenerateOpen(true);
    setAggregating(true);
    try {
      const res = await siteEngineerService.getProgressReportSummary({
        projectId: selectedProjectId,
        ...range,
        reportType: type,
      });
      if (res?.success && res.data) {
        const data = res.data;
        setGeneratedForm({
          reportTitle:
            type === "WEEKLY"
              ? `Weekly Progress Report (${range.startDate} to ${range.endDate})`
              : `Monthly Progress Report — ${new Date(range.startDate).toLocaleString("default", { month: "long", year: "numeric" })}`,
          workCompleted: data.workCompletedSummary || "",
          reportedProgress: data.reportedProgress || "0%",
          issuesOrDelays: data.issuesOrDelays || "No critical roadblocks or safety incidents encountered.",
          weatherConditions: data.weatherConditions || "Normal site conditions",
          laborCount: data.stats?.averageLaborCount || 0,
          equipmentActive: data.equipmentActive || "Site equipment operational",
          photosAttached: 1,
        });
      }
    } catch {
      setGenerateError("Could not aggregate summary records automatically.");
    } finally {
      setAggregating(false);
    }
  };

  const submitGenerated = async () => {
    if (!generatedForm.reportTitle.trim() || !generatedForm.workCompleted.trim()) {
      setGenerateError("Report title and work completed summary are required.");
      return;
    }
    const ok = await submitProgressReport(generateType, {
      projectId: selectedProjectId,
      reportTitle: generatedForm.reportTitle.trim(),
      workCompleted: generatedForm.workCompleted.trim(),
      reportedProgress: generatedForm.reportedProgress.trim(),
      issuesOrDelays: generatedForm.issuesOrDelays.trim() || undefined,
      weatherConditions: generatedForm.weatherConditions.trim() || undefined,
      laborCount: Number(generatedForm.laborCount || 0),
      equipmentActive: generatedForm.equipmentActive.trim() || undefined,
      photosAttached: Number(generatedForm.photosAttached || 0),
    });
    if (ok) setGenerateOpen(false);
  };

  return {
    dailyOpen,
    setDailyOpen,
    editingId,
    dailyForm,
    setDailyForm,
    dailyError,
    viewingActivity,
    setViewingActivity,
    openNewDaily,
    openEditDaily,
    changeProject,
    selectTask,
    submitDaily,
    generateOpen,
    setGenerateOpen,
    generateType,
    dateRange,
    generatedForm,
    setGeneratedForm,
    generateError,
    aggregating,
    viewingReport,
    setViewingReport,
    openGenerate,
    submitGenerated,
  };
}