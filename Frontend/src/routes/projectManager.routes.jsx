// src/routes/projectManager.routes.jsx
import { Route, Navigate } from "react-router-dom";
import { RoleProtectedRoute } from "../components/ProtectedRoute.jsx";
import { USER_ROLES } from "../constants/roles.js";
import ProjectManagerLayout from "../layouts/project-manager/ProjectManagerLayout.jsx";

import PMDashboardPage from "../pages/project-manager/DashboardPage.jsx";
import PMMyProjectsPage from "../pages/project-manager/MyProjectsPage.jsx";
import PMMaterialRequestsPage from "../pages/project-manager/MaterialRequestsPage.jsx";
import PMScheduleMilestonesPage from "../pages/project-manager/ScheduleMilestonesPage.jsx";
import PMBudgetExpensesPage from "../pages/project-manager/BudgetExpensesPage.jsx";
import PMReportsAnalyticsPage from "../pages/project-manager/ReportsAnalyticsPage.jsx";
import PMNotificationsPage from "../pages/project-manager/NotificationsPage.jsx";
import PMProfilePage from "../pages/project-manager/ProfilePage.jsx";
import PMSettingsPage from "../pages/project-manager/SettingsPage.jsx";
import PMWorkforceOverviewPage from "../pages/project-manager/WorkforceOverviewPage.jsx";
import PMAiInsightsPage from "../pages/project-manager/AiInsightsPage.jsx";
import PMMaterialTrackingPage from "../pages/project-manager/MaterialTrackingPage.jsx";
import PMEquipmentManagementPage from "../pages/project-manager/EquipmentManagementPage.jsx";
import PMPlanningBudgetPage from "../pages/project-manager/PlanningBudgetPage.jsx";
import PMMaterialManagementPage from "../pages/project-manager/MaterialManagementPage.jsx";
import PMSiteMonitoringPage from "../pages/project-manager/SiteMonitoringPage.jsx";
import PMProjectCloseoutPage from "../pages/project-manager/ProjectCloseoutPage.jsx";

export const projectManagerRoutes = (
  <Route
    path="/project-manager"
    element={
      <RoleProtectedRoute allowedRoles={[USER_ROLES.PROJECT_MANAGER, USER_ROLES.GENERAL_MANAGER]}>
        <ProjectManagerLayout />
      </RoleProtectedRoute>
    }
  >
    <Route index element={<Navigate to="dashboard" replace />} />
    <Route path="dashboard" element={<PMDashboardPage />} />
    <Route path="notifications" element={<PMNotificationsPage />} />
    <Route path="projects" element={<PMMyProjectsPage />} />
    <Route path="tasks" element={<Navigate to="/project-manager/schedule?tab=activities" replace />} />
    <Route path="milestones-tasks" element={<Navigate to="/project-manager/schedule?tab=activities" replace />} />
    <Route path="workforce" element={<PMWorkforceOverviewPage />} />
    <Route path="ai-insights" element={<PMAiInsightsPage />} />
    <Route path="material-tracking" element={<PMMaterialTrackingPage />} />
    <Route path="equipment" element={<PMEquipmentManagementPage />} />
    <Route path="planning-budget" element={<PMPlanningBudgetPage />} />
    <Route path="materials" element={<PMMaterialManagementPage />} />
    <Route path="site-monitoring" element={<PMSiteMonitoringPage />} />
    <Route path="closeout" element={<PMProjectCloseoutPage />} />
    <Route path="schedule" element={<PMScheduleMilestonesPage />} />
    <Route path="progress-reports" element={<Navigate to="/project-manager/reports?tab=progress" replace />} />
    <Route path="material-requests" element={<PMMaterialRequestsPage />} />
    <Route path="budget-expenses" element={<PMBudgetExpensesPage />} />
    <Route path="reports" element={<PMReportsAnalyticsPage />} />
    <Route path="profile" element={<PMProfilePage />} />
    <Route path="settings" element={<PMSettingsPage />} />
  </Route>
);