// src/routes/projectManager.routes.jsx
import { Route, Navigate } from "react-router-dom";
import { RoleProtectedRoute } from "../components/ProtectedRoute.jsx";
import { USER_ROLES } from "../constants/roles.js";
import ProjectManagerLayout from "../layouts/project-manager/ProjectManagerLayout.jsx";
import { lazyPage } from "./lazyPage.jsx";

const DashboardPage = lazyPage(() => import("../pages/project-manager/DashboardPage.jsx"));
const MyProjectsPage = lazyPage(() => import("../pages/project-manager/MyProjectsPage.jsx"));
const MaterialRequestsPage = lazyPage(() => import("../pages/project-manager/MaterialRequestsPage.jsx"));
const ScheduleMilestonesPage = lazyPage(() => import("../pages/project-manager/ScheduleMilestonesPage.jsx"));
const BudgetExpensesPage = lazyPage(() => import("../pages/project-manager/BudgetExpensesPage.jsx"));
const ReportsAnalyticsPage = lazyPage(() => import("../pages/project-manager/ReportsAnalyticsPage.jsx"));
const NotificationsPage = lazyPage(() => import("../pages/project-manager/NotificationsPage.jsx"));
const ProfilePage = lazyPage(() => import("../pages/project-manager/ProfilePage.jsx"));
const SettingsPage = lazyPage(() => import("../pages/project-manager/SettingsPage.jsx"));
const WorkforceOverviewPage = lazyPage(() => import("../pages/project-manager/WorkforceOverviewPage.jsx"));
const AiInsightsPage = lazyPage(() => import("../pages/project-manager/AiInsightsPage.jsx"));
const MaterialTrackingPage = lazyPage(() => import("../pages/project-manager/MaterialTrackingPage.jsx"));
const EquipmentManagementPage = lazyPage(() => import("../pages/project-manager/EquipmentManagementPage.jsx"));
const PlanningBudgetPage = lazyPage(() => import("../pages/project-manager/PlanningBudgetPage.jsx"));
const MaterialManagementPage = lazyPage(() => import("../pages/project-manager/MaterialManagementPage.jsx"));
const SiteMonitoringPage = lazyPage(() => import("../pages/project-manager/SiteMonitoringPage.jsx"));
const ProjectCloseoutPage = lazyPage(() => import("../pages/project-manager/ProjectCloseoutPage.jsx"));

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
    <Route path="dashboard" element={DashboardPage} />
    <Route path="notifications" element={NotificationsPage} />
    <Route path="projects" element={MyProjectsPage} />
    <Route path="tasks" element={<Navigate to="/project-manager/schedule?tab=activities" replace />} />
    <Route path="milestones-tasks" element={<Navigate to="/project-manager/schedule?tab=activities" replace />} />
    <Route path="workforce" element={WorkforceOverviewPage} />
    <Route path="ai-insights" element={AiInsightsPage} />
    <Route path="material-tracking" element={MaterialTrackingPage} />
    <Route path="equipment" element={EquipmentManagementPage} />
    <Route path="planning-budget" element={PlanningBudgetPage} />
    <Route path="materials" element={MaterialManagementPage} />
    <Route path="site-monitoring" element={SiteMonitoringPage} />
    <Route path="closeout" element={ProjectCloseoutPage} />
    <Route path="schedule" element={ScheduleMilestonesPage} />
    <Route path="progress-reports" element={<Navigate to="/project-manager/reports?tab=progress" replace />} />
    <Route path="material-requests" element={MaterialRequestsPage} />
    <Route path="budget-expenses" element={BudgetExpensesPage} />
    <Route path="reports" element={ReportsAnalyticsPage} />
    <Route path="profile" element={ProfilePage} />
    <Route path="settings" element={SettingsPage} />
  </Route>
);