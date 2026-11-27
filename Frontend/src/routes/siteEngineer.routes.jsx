// src/routes/siteEngineer.routes.jsx
import { Route, Navigate } from "react-router-dom";
import { RoleProtectedRoute } from "../components/ProtectedRoute.jsx";
import { USER_ROLES } from "../constants/roles.js";
import SiteEngineerLayout from "../layouts/site-engineer/SiteEngineerLayout.jsx";

import SEDashboardPage from "../pages/site-engineer/DashboardPage.jsx";
import SEMyProjectsPage from "../pages/site-engineer/MyProjectsPage.jsx";
import SEMyTasksPage from "../pages/site-engineer/MyTasksPage.jsx";
import SESiteReportsPage from "../pages/site-engineer/SiteReportsPage.jsx";
import SEMaterialRequestsPage from "../pages/site-engineer/MaterialRequestsPage.jsx";
import SEMaterialTrackingPage from "../pages/site-engineer/MaterialTrackingPage.jsx";
import SEEquipmentManagementPage from "../pages/site-engineer/EquipmentManagementPage.jsx";
import SEMaterialManagementPage from "../pages/site-engineer/MaterialManagementPage.jsx";
import SEQualitySafetyPage from "../pages/site-engineer/QualitySafetyPage.jsx";
import SEProjectHandoverPage from "../pages/site-engineer/ProjectHandoverPage.jsx";
import SENotificationsPage from "../pages/site-engineer/NotificationsPage.jsx";
import SEProfilePage from "../pages/site-engineer/ProfilePage.jsx";

export const siteEngineerRoutes = (
  <Route
    path="/site-engineer"
    element={
      <RoleProtectedRoute allowedRoles={[USER_ROLES.SITE_ENGINEER, USER_ROLES.GENERAL_MANAGER]}>
        <SiteEngineerLayout />
      </RoleProtectedRoute>
    }
  >
    <Route index element={<Navigate to="dashboard" replace />} />
    <Route path="dashboard" element={<SEDashboardPage />} />
    <Route path="projects" element={<SEMyProjectsPage />} />
    <Route path="activities" element={<SEMyTasksPage />} />
    <Route path="tasks" element={<Navigate to="/site-engineer/activities" replace />} />
    <Route path="reports" element={<SESiteReportsPage />} />
    <Route path="progress-reports" element={<Navigate to="/site-engineer/reports?tab=weekly" replace />} />
    <Route path="material-requests" element={<SEMaterialRequestsPage />} />
    <Route path="material-tracking" element={<SEMaterialTrackingPage />} />
    <Route path="equipment" element={<SEEquipmentManagementPage />} />
    <Route path="materials" element={<SEMaterialManagementPage />} />
    <Route path="quality-safety" element={<SEQualitySafetyPage />} />
    <Route path="handover" element={<SEProjectHandoverPage />} />
    <Route path="notifications" element={<SENotificationsPage />} />
    <Route path="profile" element={<SEProfilePage />} />
  </Route>
);