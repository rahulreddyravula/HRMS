import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ProtectedRoute from '../features/auth/ProtectedRoute';
import { useAuth } from '../hooks/useAuth';
import { ROLES } from '../utils/constants';
import { getDefaultDashboardPath } from '../utils/permissions';

const LoginPage = lazy(() => import('../features/auth/LoginPage'));
const ForgotPasswordPage = lazy(() => import('../features/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../features/auth/ResetPasswordPage'));

const AdminDashboard = lazy(() => import('../features/dashboard/AdminDashboard'));
const HRDashboard = lazy(() => import('../features/dashboard/HRDashboard'));
const ManagerDashboard = lazy(() => import('../features/dashboard/ManagerDashboard'));
const EmployeeDashboard = lazy(() => import('../features/dashboard/EmployeeDashboard'));

const EmployeeList = lazy(() => import('../features/employees/EmployeeList'));
const EmployeeDetails = lazy(() => import('../features/employees/EmployeeDetails'));
const DepartmentList = lazy(() => import('../features/departments/DepartmentList'));
const AttendanceManagement = lazy(() =>
  import('../features/attendance/AttendanceManagement')
);
const MyAttendance = lazy(() => import('../features/attendance/MyAttendance'));
const LeaveManagement = lazy(() => import('../features/leaves/LeaveManagement'));
const ApplyLeave = lazy(() => import('../features/leaves/ApplyLeave'));
const ReportsPage = lazy(() => import('../features/reports/ReportsPage'));
const NotificationsPage = lazy(() =>
  import('../features/notifications/NotificationsPage')
);
const SettingsPage = lazy(() => import('../features/settings/SettingsPage'));
const PayrollPage = lazy(() => import('../features/payroll/PayrollPage'));
const OrgAndPerformancePage = lazy(() =>
  import('../features/performance/OrgAndPerformancePage')
);
const FinancePage = lazy(() => import('../features/finance/FinancePage'));
const WorkspaceHubPage = lazy(() =>
  import('../features/collaboration/WorkspaceHubPage')
);
const BurnoutRadarPage = lazy(() => import('../features/radar/BurnoutRadarPage'));
const ShiftsAndHolidaysPage = lazy(() =>
  import('../features/shifts/ShiftsAndHolidaysPage')
);
const TalentPage = lazy(() => import('../features/talent/TalentPage'));

const LazyPage = ({ children }) => (
  <Suspense fallback={<LoadingSpinner label="Loading page..." />}>{children}</Suspense>
);

const RoleDashboardRedirect = () => {
  const { role } = useAuth();
  return <Navigate to={getDefaultDashboardPath(role)} replace />;
};

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <LazyPage>
        <LoginPage />
      </LazyPage>
    ),
  },
  {
    path: '/forgot-password',
    element: (
      <LazyPage>
        <ForgotPasswordPage />
      </LazyPage>
    ),
  },
  {
    path: '/reset-password',
    element: (
      <LazyPage>
        <ResetPasswordPage />
      </LazyPage>
    ),
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <RoleDashboardRedirect /> },
          { path: '/dashboard', element: <RoleDashboardRedirect /> },
          {
            element: <ProtectedRoute allowedRoles={[ROLES.ADMIN]} />,
            children: [
              {
                path: '/dashboard/admin',
                element: (
                  <LazyPage>
                    <AdminDashboard />
                  </LazyPage>
                ),
              },
            ],
          },
          {
            element: <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.HR]} />,
            children: [
              {
                path: '/dashboard/hr',
                element: (
                  <LazyPage>
                    <HRDashboard />
                  </LazyPage>
                ),
              },
            ],
          },
          {
            element: (
              <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.HR, ROLES.MANAGER]} />
            ),
            children: [
              {
                path: '/dashboard/manager',
                element: (
                  <LazyPage>
                    <ManagerDashboard />
                  </LazyPage>
                ),
              },
              {
                path: '/employees',
                element: (
                  <LazyPage>
                    <EmployeeList />
                  </LazyPage>
                ),
              },
              {
                path: '/attendance',
                element: (
                  <LazyPage>
                    <AttendanceManagement />
                  </LazyPage>
                ),
              },
              {
                path: '/reports',
                element: (
                  <LazyPage>
                    <ReportsPage />
                  </LazyPage>
                ),
              },
            ],
          },
          {
            path: '/dashboard/employee',
            element: (
              <LazyPage>
                <EmployeeDashboard />
              </LazyPage>
            ),
          },
          {
            path: '/employees/:id',
            element: (
              <LazyPage>
                <EmployeeDetails />
              </LazyPage>
            ),
          },
          {
            path: '/departments',
            element: (
              <LazyPage>
                <DepartmentList />
              </LazyPage>
            ),
          },
          {
            path: '/attendance/my',
            element: (
              <LazyPage>
                <MyAttendance />
              </LazyPage>
            ),
          },
          {
            path: '/leaves',
            element: (
              <LazyPage>
                <LeaveManagement />
              </LazyPage>
            ),
          },
          {
            path: '/leaves/apply',
            element: (
              <LazyPage>
                <ApplyLeave />
              </LazyPage>
            ),
          },
          {
            path: '/payroll',
            element: (
              <LazyPage>
                <PayrollPage />
              </LazyPage>
            ),
          },
          {
            path: '/performance',
            element: (
              <LazyPage>
                <OrgAndPerformancePage />
              </LazyPage>
            ),
          },
          {
            path: '/finance',
            element: (
              <LazyPage>
                <FinancePage />
              </LazyPage>
            ),
          },
          {
            path: '/workspace',
            element: (
              <LazyPage>
                <WorkspaceHubPage />
              </LazyPage>
            ),
          },
          {
            path: '/radar',
            element: (
              <LazyPage>
                <BurnoutRadarPage />
              </LazyPage>
            ),
          },
          {
            path: '/shifts',
            element: (
              <LazyPage>
                <ShiftsAndHolidaysPage />
              </LazyPage>
            ),
          },
          {
            path: '/talent',
            element: (
              <LazyPage>
                <TalentPage />
              </LazyPage>
            ),
          },
          {
            path: '/notifications',
            element: (
              <LazyPage>
                <NotificationsPage />
              </LazyPage>
            ),
          },
          {
            path: '/settings',
            element: (
              <LazyPage>
                <SettingsPage />
              </LazyPage>
            ),
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
]);

export default router;
