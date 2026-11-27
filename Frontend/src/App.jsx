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
import AccountantInvoicesPage from "./pages/accountant/AccountantInvoicesPage.jsx";
import AccountantMaterialCostsPage from "./pages/accountant/AccountantMaterialCostsPage.jsx";
import AccountantReportsPage from "./pages/accountant/AccountantReportsPage.jsx";
import AccountantProfilePage from "./pages/accountant/AccountantProfilePage.jsx";
import AccountantSettingsPage from "./pages/accountant/AccountantSettingsPage.jsx";
// Project Manager
import ProjectManagerLayout from "./layouts/project-manager/ProjectManagerLayout.jsx";
import PMDashboardPage from "./pages/project-manager/DashboardPage.jsx";
import PMMyProjectsPage from "./pages/project-manager/MyProjectsPage.jsx";
import PMMaterialRequestsPage from "./pages/project-manager/MaterialRequestsPage.jsx";
import PMProgressReportsPage from "./pages/project-manager/ProgressReportsPage.jsx";
import PMScheduleMilestonesPage from "./pages/project-manager/ScheduleMilestonesPage.jsx";
import PMBudgetExpensesPage from "./pages/project-manager/BudgetExpensesPage.jsx";
import PMReportsAnalyticsPage from "./pages/project-manager/ReportsAnalyticsPage.jsx";
import PMNotificationsPage from "./pages/project-manager/NotificationsPage.jsx";
import PMProfilePage from "./pages/project-manager/ProfilePage.jsx";
import PMSettingsPage from "./pages/project-manager/SettingsPage.jsx";
import PMTasksAssignmentsPage from "./pages/project-manager/TasksAssignmentsPage.jsx";
import PMWorkforceOverviewPage from "./pages/project-manager/WorkforceOverviewPage.jsx";
import PMAiInsightsPage from "./pages/project-manager/AiInsightsPage.jsx";
import PMMaterialTrackingPage from "./pages/project-manager/MaterialTrackingPage.jsx";
import PMEquipmentManagementPage from "./pages/project-manager/EquipmentManagementPage.jsx";
import PMPlanningBudgetPage from "./pages/project-manager/PlanningBudgetPage.jsx";
import PMMaterialManagementPage from "./pages/project-manager/MaterialManagementPage.jsx";
import PMSiteMonitoringPage from "./pages/project-manager/SiteMonitoringPage.jsx";
import PMProjectCloseoutPage from "./pages/project-manager/ProjectCloseoutPage.jsx";

// Site Engineer
import SiteEngineerLayout from "./layouts/site-engineer/SiteEngineerLayout.jsx";
import SEDashboardPage from "./pages/site-engineer/DashboardPage.jsx";
import SEMyProjectsPage from "./pages/site-engineer/MyProjectsPage.jsx";
import SEMyTasksPage from "./pages/site-engineer/MyTasksPage.jsx";
import SESiteReportsPage from "./pages/site-engineer/SiteReportsPage.jsx";
import SEDailyActivitiesPage from "./pages/site-engineer/DailyActivitiesPage.jsx";
import SEProgressReportsPage from "./pages/site-engineer/ProgressReportsPage.jsx";
import SEMaterialRequestsPage from "./pages/site-engineer/MaterialRequestsPage.jsx";
import SEMaterialTrackingPage from "./pages/site-engineer/MaterialTrackingPage.jsx";
import SEEquipmentManagementPage from "./pages/site-engineer/EquipmentManagementPage.jsx";
import SEMaterialManagementPage from "./pages/site-engineer/MaterialManagementPage.jsx";
import SEQualitySafetyPage from "./pages/site-engineer/QualitySafetyPage.jsx";
import SEProjectHandoverPage from "./pages/site-engineer/ProjectHandoverPage.jsx";
import SENotificationsPage from "./pages/site-engineer/NotificationsPage.jsx";
import SEProfilePage from "./pages/site-engineer/ProfilePage.jsx";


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
      <Route path="/login" element={user ? <Navigate to={getDashboardRoute(user.role) || "/login"} replace /> : <LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />

      {/* General Manager Routes */}
      <Route path="/general-manager" element={<GeneralManagerLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/create" element={<CreateProjectPage />} />
        <Route path="notifications" element={<PlaceholderPage title="Notifications" />} />
        <Route path="tasks" element={<PlaceholderPage title="Tasks & Progress" />} />
        <Route path="workforce" element={<EmployeesPage />} />
        <Route path="inventory" element={<PlaceholderPage title="Materials & Inventory" />} />
        <Route path="procurement" element={<PlaceholderPage title="Procurement & Suppliers" />} />
        <Route path="finance" element={<PlaceholderPage title="Finance & Expenses" />} />
        <Route path="ai-insights" element={<PlaceholderPage title="AI Insights" />} />
        <Route path="reports" element={<PlaceholderPage title="Reports & Analytics" />} />
        <Route path="audit-logs" element={<PlaceholderPage title="Audit Logs" />} />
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
        <Route path="labor-costs" element={<AccountantLaborCostsPage />} />
        <Route path="invoices" element={<AccountantInvoicesPage />} />
        <Route path="material-costs" element={<AccountantMaterialCostsPage />} />
        <Route path="reports" element={<AccountantReportsPage />} />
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
        <Route path="procurement" element={<ProcurementPurchaseOrdersPage />} />
        <Route path="purchase-orders" element={<Navigate to="/procurement/procurement" replace />} />
        <Route path="goods-receiving" element={<ProcurementGoodsReceivingPage />} />
        <Route path="reports" element={<ProcurementReportsPage />} />
        <Route path="notifications" element={<ProcurementNotificationsPage />} />
        <Route path="settings" element={<ProcurementSettingsPage />} />
        <Route path="profile" element={<ProcurementProfilePage />} />
        {/* Subroute fallback to prevent kicking user out to login */}
        <Route path="*" element={<Navigate to="dashboard" replace />} />
      </Route>

      <Route path="/" element={<Navigate to={user ? getDashboardRoute(user.role) || "/login" : "/login"} replace />} />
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
