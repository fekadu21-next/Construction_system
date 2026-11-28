// src/routes/siteEngineer.routes.jsx
import { Route, Navigate } from "react-router-dom";
import { RoleProtectedRoute } from "../components/ProtectedRoute.jsx";
import { USER_ROLES } from "../constants/roles.js";
import SiteEngineerLayout from "../layouts/site-engineer/SiteEngineerLayout.jsx";
import { lazyPage } from "./lazyPage.jsx";

const DashboardPage = lazyPage(() => import("../pages/site-engineer/DashboardPage.jsx"));
const MyProjectsPage = lazyPage(() => import("../pages/site-engineer/MyProjectsPage.jsx"));
const MyTasksPage = lazyPage(() => import("../pages/site-engineer/MyTasksPage.jsx"));
const SiteReportsPage = lazyPage(() => import("../pages/site-engineer/SiteReportsPage.jsx"));
const MaterialRequestsPage = lazyPage(() => import("../pages/site-engineer/MaterialRequestsPage.jsx"));
const MaterialTrackingPage = lazyPage(() => import("../pages/site-engineer/MaterialTrackingPage.jsx"));
const EquipmentManagementPage = lazyPage(() => import("../pages/site-engineer/EquipmentManagementPage.jsx"));
const MaterialManagementPage = lazyPage(() => import("../pages/site-engineer/MaterialManagementPage.jsx"));
const QualitySafetyPage = lazyPage(() => import("../pages/site-engineer/QualitySafetyPage.jsx"));
const ProjectHandoverPage = lazyPage(() => import("../pages/site-engineer/ProjectHandoverPage.jsx"));
const NotificationsPage = lazyPage(() => import("../pages/site-engineer/NotificationsPage.jsx"));
const ProfilePage = lazyPage(() => import("../pages/site-engineer/ProfilePage.jsx"));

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
    <Route path="dashboard" element={DashboardPage} />
    <Route path="projects" element={MyProjectsPage} />
    <Route path="activities" element={MyTasksPage} />
    <Route path="tasks" element={<Navigate to="/site-engineer/activities" replace />} />
    <Route path="reports" element={SiteReportsPage} />
    <Route path="progress-reports" element={<Navigate to="/site-engineer/reports?tab=weekly" replace />} />
    <Route path="material-requests" element={MaterialRequestsPage} />
    <Route path="material-tracking" element={MaterialTrackingPage} />
    <Route path="equipment" element={EquipmentManagementPage} />
    <Route path="materials" element={MaterialManagementPage} />
    <Route path="quality-safety" element={QualitySafetyPage} />
    <Route path="handover" element={ProjectHandoverPage} />
    <Route path="notifications" element={NotificationsPage} />
    <Route path="profile" element={ProfilePage} />
  </Route>
);