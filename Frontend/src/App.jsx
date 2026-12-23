import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext.jsx";
import { NotificationProvider } from "./contexts/NotificationContext.jsx";
import { ThemeProvider } from "./contexts/ThemeContext.jsx";
import { LanguageProvider } from "./contexts/LanguageContext.jsx";
import { ProjectProvider } from "./contexts/ProjectContext.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage.jsx";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage.jsx";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage.jsx";


// General Manager
import GeneralManagerLayout from "./layouts/general-manager/GeneralManagerLayout.jsx";
import ProcurementLayout from "./layouts/procurement/ProcurementLayout.jsx";
import DashboardPage from "./pages/general-manager/DashboardPage.jsx";
import UsersPage from "./pages/general-manager/UsersPage.jsx";
import ProjectsPage from "./pages/general-manager/ProjectsPage.jsx";
import CreateProjectPage from "./pages/general-manager/CreateProjectPage.jsx";
import SettingsPage from "./pages/general-manager/SettingsPage.jsx";
import PlaceholderPage from "./pages/general-manager/PlaceholderPage.jsx";
import ProfilePage from "./pages/general-manager/ProfilePage.jsx";
import GMWorkforcePage from "./pages/general-manager/WorkforcePage.jsx";
import GMInventoryPage from "./pages/general-manager/InventoryPage.jsx";
import GMEquipmentPage from "./pages/general-manager/EquipmentPage.jsx";
import GMProcurementPage from "./pages/general-manager/ProcurementPage.jsx";
import GMTasksPage from "./pages/general-manager/TasksPage.jsx";
import GMFinancePage from "./pages/general-manager/FinancePage.jsx";
import GMReportsPage from "./pages/general-manager/ReportsPage.jsx";
import GMAiInsightsPage from "./pages/general-manager/AiInsightsPage.jsx";
import GMAuditLogsPage from "./pages/general-manager/AuditLogsPage.jsx";
import GMNotificationsPage from "./pages/general-manager/NotificationsPage.jsx";

// Auth & Roles
import { ProtectedRoute, RoleProtectedRoute } from "./components/ProtectedRoute.jsx";
import ProcurementDashboardPage from "./pages/procurement/DashboardPage.jsx";
import ProcurementInventoryPage from "./pages/procurement/InventoryPage.jsx";
import ProcurementEquipmentPage from "./pages/procurement/EquipmentPage.jsx";
import ProcurementSuppliersPage from "./pages/procurement/SuppliersPage.jsx";
import ProcurementProfilePage from "./pages/procurement/ProfilePage.jsx";
import ProcurementSettingsPage from "./pages/procurement/SettingsPage.jsx";
import ProcurementNotificationsPage from "./pages/procurement/NotificationsPage.jsx";
import ProcurementMaterialIssuancePage from "./pages/procurement/MaterialIssuancePage.jsx";
import ProcurementMaterialRequestsPage from "./pages/procurement/MaterialRequestsPage.jsx";
import ProcurementPurchaseOrdersPage from "./pages/procurement/PurchaseOrdersPage.jsx";
import ProcurementGoodsReceivingPage from "./pages/procurement/GoodsReceivingPage.jsx";
import ProcurementReportsPage from "./pages/procurement/ReportsPage.jsx";
import { useAuth } from "./contexts/AuthContext.jsx";
import { USER_ROLES, getDashboardRoute } from "./constants/roles.js";

// HR Manager Module
import HRManagerLayout from "./layouts/hr/HRManagerLayout.jsx";
import HRDashboardPage from "./pages/hr/HRDashboardPage.jsx";
import HRWorkersPage from "./pages/hr/HRWorkersPage.jsx";
import EmployeesPage from "./pages/hr/EmployeesPage.jsx";
import TemporaryApprovalsPage from "./pages/hr/TemporaryApprovalsPage.jsx";
import AssignmentsPage from "./pages/hr/AssignmentsPage.jsx";
import AttendancePage from "./pages/hr/AttendancePage.jsx";
import WorkforceAvailabilityPage from "./pages/hr/WorkforceAvailabilityPage.jsx";
import LeaveRequestsPage from "./pages/hr/LeaveRequestsPage.jsx";
import PayrollPage from "./pages/hr/PayrollPage.jsx";
import HRProfilePage from "./pages/hr/HRProfilePage.jsx";
import HRNotificationsPage from "./pages/hr/HRNotificationsPage.jsx";
import HRSettingsPage from "./pages/hr/HRSettingsPage.jsx";
import { HRSettingsProvider } from "./contexts/HRSettingsContext.jsx";

// Site Supervisor Module
import SupervisorLayout from "./layouts/supervisor/SupervisorLayout.jsx";
import SupervisorDashboardPage from "./pages/supervisor/SupervisorDashboardPage.jsx";
import SupervisorWorkersPage from "./pages/supervisor/SupervisorWorkersPage.jsx";
import SupervisorAttendancePage from "./pages/supervisor/SupervisorAttendancePage.jsx";
import SupervisorTasksPage from "./pages/supervisor/SupervisorTasksPage.jsx";
import SupervisorMaterialsPage from "./pages/supervisor/SupervisorMaterialsPage.jsx";
import SupervisorIncidentsPage from "./pages/supervisor/SupervisorIncidentsPage.jsx";
import SupervisorProfilePage from "./pages/supervisor/SupervisorProfilePage.jsx";
import SupervisorSettingsPage from "./pages/supervisor/SupervisorSettingsPage.jsx";

// Accountant Module
import AccountantLayout from "./layouts/accountant/AccountantLayout.jsx";
import AccountantDashboardPage from "./pages/accountant/AccountantDashboardPage.jsx";
import AccountantBudgetsPage from "./pages/accountant/AccountantBudgetsPage.jsx";
import AccountantExpensesPage from "./pages/accountant/AccountantExpensesPage.jsx";
import AccountantLaborCostsPage from "./pages/accountant/AccountantLaborCostsPage.jsx";
import AccountantProcurementCostsPage from "./pages/accountant/AccountantProcurementCostsPage.jsx";
import AccountantInvoicesPage from "./pages/accountant/AccountantInvoicesPage.jsx";
import AccountantEquipmentOtherCostsPage from "./pages/accountant/AccountantEquipmentOtherCostsPage.jsx";
import AccountantAnalysisPage from "./pages/accountant/AccountantAnalysisPage.jsx";
import AccountantReportsPage from "./pages/accountant/AccountantReportsPage.jsx";
import AccountantNotificationsPage from "./pages/accountant/AccountantNotificationsPage.jsx";
import AccountantProfilePage from "./pages/accountant/AccountantProfilePage.jsx";
import AccountantSettingsPage from "./pages/accountant/AccountantSettingsPage.jsx";


// Project Manager
import ProjectManagerLayout from "./layouts/ProjectManagerLayout.jsx";
import PMDashboardPage from "./pages/project-manager/DashboardPage.jsx";
import PMMyProjectsPage from "./pages/project-manager/MyProjectsPage.jsx";
import PMManageMaterialsPage from "./pages/project-manager/ManageMaterialsPage.jsx";
import PMManageEquipmentPage from "./pages/project-manager/ManageEquipmentPage.jsx";
import PMScheduleMilestonesPage from "./pages/project-manager/ScheduleMilestonesPage.jsx";
import PMActivitiesPage from "./pages/project-manager/ActivitiesPage.jsx";
import PMSiteReportsPage from "./pages/project-manager/SiteReportsPage.jsx";
import PMBudgetPage from "./pages/project-manager/BudgetPage.jsx";
import PMReportsAnalyticsPage from "./pages/project-manager/ReportsAnalyticsPage.jsx";
import PMNotificationsPage from "./pages/project-manager/NotificationsPage.jsx";
import PMProfilePage from "./pages/project-manager/ProfilePage.jsx";
import PMSettingsPage from "./pages/project-manager/SettingsPage.jsx";
import PMWorkforceOverviewPage from "./pages/project-manager/WorkforceOverviewPage.jsx";
import PMAiInsightsPage from "./pages/project-manager/AiInsightsPage.jsx";

// Site Engineer
import SiteEngineerLayout from "./layouts/SiteEngineerLayout.jsx";
import SEDashboardPage from "./pages/site-engineer/DashboardPage.jsx";
import SEMyProjectsPage from "./pages/site-engineer/MyProjectsPage.jsx";
import SEMyActivitiesPage from "./pages/site-engineer/MyActivitiesPage.jsx";
import SESiteDiaryPage from "./pages/site-engineer/SiteDiaryPage.jsx";
import SEWorkerAttendancePage from "./pages/site-engineer/WorkerAttendancePage.jsx";
import SEMaterialRequestsPage from "./pages/site-engineer/MaterialRequestsPage.jsx";
import SEWorkforcePage from "./pages/site-engineer/WorkforcePage.jsx";
import SEEquipmentPage from "./pages/site-engineer/EquipmentPage.jsx";
import SENotificationsPage from "./pages/site-engineer/NotificationsPage.jsx";
import SEProfilePage from "./pages/site-engineer/ProfilePage.jsx";

const GM_LANDING_PAGES = [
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
];

function resolveLandingRoute(user) {
  if (!user) return "/login";
  if (user.role === USER_ROLES.GENERAL_MANAGER) {
    const preferred = user.preferences?.defaultPage;
    if (preferred && GM_LANDING_PAGES.includes(preferred)) return preferred;
  }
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
        <Route path="material-costs" element={<AccountantProcurementCostsPage />} />
        <Route path="invoices" element={<AccountantInvoicesPage />} />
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
        <Route path="attendance" element={<SEWorkerAttendancePage />} />
        <Route path="workforce" element={<SEWorkforcePage />} />
        <Route path="equipment" element={<SEEquipmentPage />} />
        <Route path="progress-reports" element={<Navigate to="activities" replace />} />
        <Route path="material-requests" element={<SEMaterialRequestsPage />} />
        <Route path="notifications" element={<SENotificationsPage />} />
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
    </Routes >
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
