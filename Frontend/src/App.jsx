import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext.jsx";
import { NotificationProvider } from "./contexts/NotificationContext.jsx";
import { ThemeProvider } from "./contexts/ThemeContext.jsx";
import { LanguageProvider } from "./contexts/LanguageContext.jsx";
import { ProjectProvider } from "./contexts/ProjectContext.jsx";
import { ProtectedRoute, RoleProtectedRoute } from "./components/ProtectedRoute.jsx";
import { USER_ROLES, getDashboardRoute } from "./constants/roles.js";
import { HRSettingsProvider } from "./contexts/HRSettingsContext.jsx";

import LoginPage from "./pages/auth/LoginPage.jsx";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage.jsx";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage.jsx";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage.jsx";

// Layouts (lazy-loaded per role)
const GeneralManagerLayout = lazy(() => import("./layouts/general-manager/GeneralManagerLayout.jsx"));
const ProcurementLayout = lazy(() => import("./layouts/procurement/ProcurementLayout.jsx"));
const HRManagerLayout = lazy(() => import("./layouts/hr/HRManagerLayout.jsx"));
const SupervisorLayout = lazy(() => import("./layouts/supervisor/SupervisorLayout.jsx"));
const AccountantLayout = lazy(() => import("./layouts/accountant/AccountantLayout.jsx"));
const ProjectManagerLayout = lazy(() => import("./layouts/ProjectManagerLayout.jsx"));
const SiteEngineerLayout = lazy(() => import("./layouts/SiteEngineerLayout.jsx"));

// General Manager (code-split)
const DashboardPage = lazy(() => import("./pages/general-manager/DashboardPage.jsx"));
const UsersPage = lazy(() => import("./pages/general-manager/UsersPage.jsx"));
const ProjectsPage = lazy(() => import("./pages/general-manager/ProjectsPage.jsx"));
const CreateProjectPage = lazy(() => import("./pages/general-manager/CreateProjectPage.jsx"));
const SettingsPage = lazy(() => import("./pages/general-manager/SettingsPage.jsx"));
const PlaceholderPage = lazy(() => import("./pages/general-manager/PlaceholderPage.jsx"));
const ProfilePage = lazy(() => import("./pages/general-manager/ProfilePage.jsx"));
const GMWorkforcePage = lazy(() => import("./pages/general-manager/WorkforcePage.jsx"));
const GMInventoryPage = lazy(() => import("./pages/general-manager/InventoryPage.jsx"));
const GMEquipmentPage = lazy(() => import("./pages/general-manager/EquipmentPage.jsx"));
const GMProcurementPage = lazy(() => import("./pages/general-manager/ProcurementPage.jsx"));
const GMTasksPage = lazy(() => import("./pages/general-manager/TasksPage.jsx"));
const GMFinancePage = lazy(() => import("./pages/general-manager/FinancePage.jsx"));
const GMReportsPage = lazy(() => import("./pages/general-manager/ReportsPage.jsx"));
const GMAiInsightsPage = lazy(() => import("./pages/general-manager/AiInsightsPage.jsx"));
const GMAuditLogsPage = lazy(() => import("./pages/general-manager/AuditLogsPage.jsx"));
const GMNotificationsPage = lazy(() => import("./pages/general-manager/NotificationsPage.jsx"));

// Procurement Module
const ProcurementDashboardPage = lazy(() => import("./pages/procurement/DashboardPage.jsx"));
const ProcurementInventoryPage = lazy(() => import("./pages/procurement/InventoryPage.jsx"));
const ProcurementEquipmentPage = lazy(() => import("./pages/procurement/EquipmentPage.jsx"));
const ProcurementSuppliersPage = lazy(() => import("./pages/procurement/SuppliersPage.jsx"));
const ProcurementProfilePage = lazy(() => import("./pages/procurement/ProfilePage.jsx"));
const ProcurementSettingsPage = lazy(() => import("./pages/procurement/SettingsPage.jsx"));
const ProcurementNotificationsPage = lazy(() => import("./pages/procurement/NotificationsPage.jsx"));
const ProcurementMaterialIssuancePage = lazy(() => import("./pages/procurement/MaterialIssuancePage.jsx"));
const ProcurementMaterialRequestsPage = lazy(() => import("./pages/procurement/MaterialRequestsPage.jsx"));
const ProcurementPurchaseOrdersPage = lazy(() => import("./pages/procurement/PurchaseOrdersPage.jsx"));
const ProcurementGoodsReceivingPage = lazy(() => import("./pages/procurement/GoodsReceivingPage.jsx"));
const ProcurementReportsPage = lazy(() => import("./pages/procurement/ReportsPage.jsx"));

// HR Manager Module
const HRDashboardPage = lazy(() => import("./pages/hr/HRDashboardPage.jsx"));
const HRWorkersPage = lazy(() => import("./pages/hr/HRWorkersPage.jsx"));
const EmployeesPage = lazy(() => import("./pages/hr/EmployeesPage.jsx"));
const TemporaryApprovalsPage = lazy(() => import("./pages/hr/TemporaryApprovalsPage.jsx"));
const AssignmentsPage = lazy(() => import("./pages/hr/AssignmentsPage.jsx"));
const AttendancePage = lazy(() => import("./pages/hr/AttendancePage.jsx"));
const WorkforceAvailabilityPage = lazy(() => import("./pages/hr/WorkforceAvailabilityPage.jsx"));
const LeaveRequestsPage = lazy(() => import("./pages/hr/LeaveRequestsPage.jsx"));
const PayrollPage = lazy(() => import("./pages/hr/PayrollPage.jsx"));
const HRProfilePage = lazy(() => import("./pages/hr/HRProfilePage.jsx"));
const HRNotificationsPage = lazy(() => import("./pages/hr/HRNotificationsPage.jsx"));
const HRSettingsPage = lazy(() => import("./pages/hr/HRSettingsPage.jsx"));

// Site Supervisor Module
const SupervisorDashboardPage = lazy(() => import("./pages/supervisor/SupervisorDashboardPage.jsx"));
const SupervisorWorkersPage = lazy(() => import("./pages/supervisor/SupervisorWorkersPage.jsx"));
const SupervisorAttendancePage = lazy(() => import("./pages/supervisor/SupervisorAttendancePage.jsx"));
const SupervisorTasksPage = lazy(() => import("./pages/supervisor/SupervisorTasksPage.jsx"));
const SupervisorMaterialsPage = lazy(() => import("./pages/supervisor/SupervisorMaterialsPage.jsx"));
const SupervisorIncidentsPage = lazy(() => import("./pages/supervisor/SupervisorIncidentsPage.jsx"));
const SupervisorProfilePage = lazy(() => import("./pages/supervisor/SupervisorProfilePage.jsx"));
const SupervisorSettingsPage = lazy(() => import("./pages/supervisor/SupervisorSettingsPage.jsx"));
const SupervisorNotificationsPage = lazy(() => import("./pages/supervisor/SupervisorNotificationsPage.jsx"));

// Accountant Module
const AccountantDashboardPage = lazy(() => import("./pages/accountant/AccountantDashboardPage.jsx"));
const AccountantBudgetsPage = lazy(() => import("./pages/accountant/AccountantBudgetsPage.jsx"));
const AccountantExpensesPage = lazy(() => import("./pages/accountant/AccountantExpensesPage.jsx"));
const AccountantLaborCostsPage = lazy(() => import("./pages/accountant/AccountantLaborCostsPage.jsx"));
const AccountantProcurementCostsPage = lazy(() => import("./pages/accountant/AccountantProcurementCostsPage.jsx"));
const AccountantMaterialCostsPage = lazy(() => import("./pages/accountant/AccountantMaterialCostsPage.jsx"));
const AccountantEquipmentOtherCostsPage = lazy(() => import("./pages/accountant/AccountantEquipmentOtherCostsPage.jsx"));
const AccountantAnalysisPage = lazy(() => import("./pages/accountant/AccountantAnalysisPage.jsx"));
const AccountantReportsPage = lazy(() => import("./pages/accountant/AccountantReportsPage.jsx"));
const AccountantNotificationsPage = lazy(() => import("./pages/accountant/AccountantNotificationsPage.jsx"));
const AccountantProfilePage = lazy(() => import("./pages/accountant/AccountantProfilePage.jsx"));
const AccountantSettingsPage = lazy(() => import("./pages/accountant/AccountantSettingsPage.jsx"));

// Project Manager (lazy-loaded for faster initial bundle load)
const PMDashboardPage = lazy(() => import("./pages/project-manager/DashboardPage.jsx"));
const PMMyProjectsPage = lazy(() => import("./pages/project-manager/MyProjectsPage.jsx"));
const PMManageMaterialsPage = lazy(() => import("./pages/project-manager/ManageMaterialsPage.jsx"));
const PMManageEquipmentPage = lazy(() => import("./pages/project-manager/ManageEquipmentPage.jsx"));
const PMScheduleMilestonesPage = lazy(() => import("./pages/project-manager/ScheduleMilestonesPage.jsx"));
const PMActivitiesPage = lazy(() => import("./pages/project-manager/ActivitiesPage.jsx"));
const PMSiteReportsPage = lazy(() => import("./pages/project-manager/SiteReportsPage.jsx"));
const PMBudgetPage = lazy(() => import("./pages/project-manager/BudgetPage.jsx"));
const PMReportsAnalyticsPage = lazy(() => import("./pages/project-manager/ReportsAnalyticsPage.jsx"));
const PMProfilePage = lazy(() => import("./pages/project-manager/ProfilePage.jsx"));
const PMSettingsPage = lazy(() => import("./pages/project-manager/SettingsPage.jsx"));
const PMNotificationsPage = lazy(() => import("./pages/project-manager/NotificationsPage.jsx"));
const PMWorkforceOverviewPage = lazy(() => import("./pages/project-manager/ManageWorkforcePage.jsx"));
const PMAiInsightsPage = lazy(() => import("./pages/project-manager/AiInsightsPage.jsx"));
const PMResourceRequestsPage = lazy(() => import("./pages/project-manager/ResourceRequestsPage.jsx"));

// Site Engineer (lazy-loaded for faster initial bundle load)
const SEDashboardPage = lazy(() => import("./pages/site-engineer/DashboardPage.jsx"));
const SEMyProjectsPage = lazy(() => import("./pages/site-engineer/MyProjectsPage.jsx"));
const SEMyActivitiesPage = lazy(() => import("./pages/site-engineer/MyActivitiesPage.jsx"));
const SESiteDiaryPage = lazy(() => import("./pages/site-engineer/SiteDiaryPage.jsx"));
const SEMaterialManagementPage = lazy(() => import("./pages/site-engineer/MaterialManagementPage.jsx"));
const SEWorkforcePage = lazy(() => import("./pages/site-engineer/SEManageWorkforcePage.jsx"));
const SEResourceRequestsPage = lazy(() => import("./pages/site-engineer/ResourceRequestsPage.jsx"));
const SEEquipmentPage = lazy(() => import("./pages/site-engineer/EquipmentPage.jsx"));
const SEProfilePage = lazy(() => import("./pages/site-engineer/ProfilePage.jsx"));
const SENotificationsPage = lazy(() => import("./pages/site-engineer/NotificationsPage.jsx"));
const SESettingsPage = lazy(() => import("./pages/site-engineer/SettingsPage.jsx"));

const ROLE_LANDING_PAGES = {
  GENERAL_MANAGER: [
    "/general-manager/dashboard",
    "/general-manager/notifications",
    "/general-manager/projects",
    "/general-manager/tasks",
    "/general-manager/users",
    "/general-manager/workforce",
    "/general-manager/inventory",
    "/general-manager/equipment",
    "/general-manager/procurement",
    "/general-manager/finance",
    "/general-manager/reports",
    "/general-manager/audit-logs",
    "/general-manager/settings",
    "/general-manager/profile",
  ],
  PROJECT_MANAGER: [
    "/project-manager/dashboard",
    "/project-manager/projects",
    "/project-manager/schedule",
    "/project-manager/activities",
    "/project-manager/site-reports",
    "/project-manager/materials",
    "/project-manager/workforce",
    "/project-manager/equipment",
    "/project-manager/budget",
    "/project-manager/reports",
    "/project-manager/ai-insights",
    "/project-manager/notifications",
    "/project-manager/settings",
    "/project-manager/profile",
  ],
  SITE_ENGINEER: [
    "/site-engineer/dashboard",
    "/site-engineer/projects",
    "/site-engineer/activities",
    "/site-engineer/site-diary",
    "/site-engineer/material-tracking",
    "/site-engineer/equipment",
    "/site-engineer/workforce",
    "/site-engineer/notifications",
    "/site-engineer/settings",
    "/site-engineer/profile",
  ],
};

function resolveLandingRoute(user) {
  if (!user) return "/login";
  const allowed = ROLE_LANDING_PAGES[user.role];
  const preferred = user.preferences?.defaultPage;
  if (preferred && allowed?.includes(preferred)) return preferred;
  return getDashboardRoute(user.role) || "/login";
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-sm font-semibold text-slate-500">Loading workspace...</div>
        </div>
      }
    >
    <Routes>
      <Route path="/login" element={user ? <Navigate to={resolveLandingRoute(user)} replace /> : <LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />

      {/* General Manager Routes */}
      <Route
        path="/general-manager"
        element={
          <RoleProtectedRoute allowedRoles={[USER_ROLES.GENERAL_MANAGER]}>
            <GeneralManagerLayout />
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/create" element={<CreateProjectPage />} />
        <Route path="notifications" element={<GMNotificationsPage />} />
        <Route path="tasks" element={<GMTasksPage />} />
        <Route path="workforce" element={<GMWorkforcePage />} />
        <Route path="inventory" element={<GMInventoryPage />} />
        <Route path="equipment" element={<GMEquipmentPage />} />
        <Route path="procurement" element={<GMProcurementPage />} />
        <Route path="finance" element={<GMFinancePage />} />
        <Route path="ai-insights" element={<GMAiInsightsPage />} />
        <Route path="reports" element={<GMReportsPage />} />
        <Route path="audit-logs" element={<GMAuditLogsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      {/* HR Manager Suite */}
      <Route
        path="/hr"
        element={
          <RoleProtectedRoute allowedRoles={[USER_ROLES.HR_MANAGER, USER_ROLES.GENERAL_MANAGER]}>
            <HRSettingsProvider>
              <HRManagerLayout />
            </HRSettingsProvider>
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<HRDashboardPage />} />
        <Route path="workers" element={<HRWorkersPage />} />
        <Route path="employees" element={<HRWorkersPage />} />
        <Route path="approvals" element={<TemporaryApprovalsPage />} />
        <Route path="temporary-requests" element={<TemporaryApprovalsPage />} />
        <Route path="assignments" element={<AssignmentsPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="availability" element={<WorkforceAvailabilityPage />} />
        <Route path="leaves" element={<LeaveRequestsPage />} />
        <Route path="payroll" element={<PayrollPage />} />
        <Route path="notifications" element={<HRNotificationsPage />} />
        <Route path="settings" element={<HRSettingsPage />} />
        <Route path="profile" element={<HRProfilePage />} />
      </Route>

      {/* Site Supervisor Suite */}
      <Route
        path="/supervisor"
        element={
          <RoleProtectedRoute allowedRoles={[USER_ROLES.SUPERVISOR, "SUPERVISER", USER_ROLES.GENERAL_MANAGER]}>
            <SupervisorLayout />
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<SupervisorDashboardPage />} />
        <Route path="workers" element={<SupervisorWorkersPage />} />
        <Route path="register-workers" element={<SupervisorWorkersPage />} />
        <Route path="attendance" element={<SupervisorAttendancePage />} />
        <Route path="tasks" element={<SupervisorTasksPage />} />
        <Route path="materials" element={<SupervisorMaterialsPage />} />
        <Route path="incidents" element={<SupervisorIncidentsPage />} />
        <Route path="notifications" element={<SupervisorNotificationsPage />} />
        <Route path="settings" element={<SupervisorSettingsPage />} />
        <Route path="profile" element={<SupervisorProfilePage />} />
      </Route>

      {/* Accountant Suite */}
      <Route
        path="/accountant"
        element={
          <RoleProtectedRoute allowedRoles={[USER_ROLES.ACCOUNTANT, USER_ROLES.GENERAL_MANAGER]}>
            <AccountantLayout />
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<AccountantDashboardPage />} />
        <Route path="budgets" element={<AccountantBudgetsPage />} />
        <Route path="expenses" element={<AccountantExpensesPage />} />
        <Route path="attendance" element={<AccountantLaborCostsPage />} />
        <Route path="labor-costs" element={<AccountantLaborCostsPage />} />
        <Route path="payroll" element={<AccountantLaborCostsPage />} />
        <Route path="procurement-costs" element={<AccountantProcurementCostsPage />} />
        <Route path="material-costs" element={<AccountantMaterialCostsPage />} />
        <Route path="equipment-other-costs" element={<AccountantEquipmentOtherCostsPage />} />
        <Route path="analysis" element={<AccountantAnalysisPage />} />
        <Route path="reports" element={<AccountantReportsPage />} />
        <Route path="notifications" element={<AccountantNotificationsPage />} />
        <Route path="profile" element={<AccountantProfilePage />} />
        <Route path="settings" element={<AccountantSettingsPage />} />
      </Route>

 {/* Project Manager Suite */}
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
        <Route path="schedule" element={<PMScheduleMilestonesPage />} />
        <Route path="activities" element={<PMActivitiesPage />} />
        <Route path="site-reports" element={<PMSiteReportsPage />} />
        <Route path="workforce" element={<PMWorkforceOverviewPage />} />
        <Route path="ai-insights" element={<PMAiInsightsPage />} />
        <Route path="materials" element={<PMManageMaterialsPage />} />
        <Route path="equipment" element={<PMManageEquipmentPage />} />
        <Route path="resource-requests" element={<Navigate to="materials" replace />} />
        <Route path="material-tracking" element={<Navigate to="materials" replace />} />
        <Route path="progress-reports" element={<Navigate to="dashboard" replace />} />
        <Route path="material-requests" element={<Navigate to="materials" replace />} />
        <Route path="budget" element={<PMBudgetPage />} />
        <Route path="budget-expenses" element={<Navigate to="budget" replace />} />
        <Route path="reports" element={<PMReportsAnalyticsPage />} />
        <Route path="profile" element={<PMProfilePage />} />
        <Route path="settings" element={<PMSettingsPage />} />
      </Route>

      {/* Site Engineer Suite */}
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
        <Route path="tasks" element={<Navigate to="activities" replace />} />
        <Route path="activities" element={<SEMyActivitiesPage />} />
        <Route path="site-diary" element={<SESiteDiaryPage />} />
        <Route path="attendance" element={<Navigate to="dashboard" replace />} />
        <Route path="equipment" element={<SEEquipmentPage />} />
        <Route path="progress-reports" element={<Navigate to="activities" replace />} />
<Route path="material-tracking" element={<SEMaterialManagementPage />} />
        <Route path="materials" element={<SEMaterialManagementPage />} />
        <Route path="workforce" element={<SEWorkforcePage />} />
        <Route path="material-requests" element={<Navigate to="../material-tracking" replace />} />
        <Route path="resource-requests" element={<Navigate to="../material-tracking" replace />} />
        <Route path="notifications" element={<SENotificationsPage />} />
        <Route path="settings" element={<SESettingsPage />} />
        <Route path="profile" element={<SEProfilePage />} />
      </Route>


      {/* Procurement Officer & Storekeeper Routes */}
      <Route
        path="/procurement"
        element={
          <RoleProtectedRoute allowedRoles={[USER_ROLES.PROCUREMENT_OFFICER, USER_ROLES.GENERAL_MANAGER]}>
            <ProcurementLayout />
          </RoleProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<ProcurementDashboardPage />} />
        <Route path="inventory" element={<ProcurementInventoryPage />} />
        <Route path="equipment" element={<ProcurementEquipmentPage />} />
        <Route path="equipment-rentals" element={<Navigate to="/procurement/equipment" replace />} />
        <Route path="machinery" element={<Navigate to="/procurement/equipment" replace />} />
        <Route path="suppliers" element={<ProcurementSuppliersPage />} />
        <Route path="material-issuance" element={<ProcurementMaterialIssuancePage />} />
        <Route path="material-requests" element={<ProcurementMaterialRequestsPage />} />
        <Route path="purchase-orders" element={<ProcurementPurchaseOrdersPage />} />
        <Route path="procurement" element={<Navigate to="/procurement/purchase-orders" replace />} />
        <Route path="goods-receiving" element={<ProcurementGoodsReceivingPage />} />
        <Route path="reports" element={<ProcurementReportsPage />} />
        <Route path="notifications" element={<ProcurementNotificationsPage />} />
        <Route path="settings" element={<ProcurementSettingsPage />} />
        <Route path="profile" element={<ProcurementProfilePage />} />
        {/* Subroute fallback to prevent kicking user out to login */}
        <Route path="*" element={<Navigate to="dashboard" replace />} />
      </Route>

      <Route path="/" element={<Navigate to={resolveLandingRoute(user)} replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
    </Suspense>
  );
}

function App() {
  return (
    <Router>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <ProjectProvider>
              <NotificationProvider>
                <AppRoutes />
              </NotificationProvider>
            </ProjectProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
