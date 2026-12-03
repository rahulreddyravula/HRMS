import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  UserCheck,
  Building2,
  Clock,
  CalendarClock,
  UserMinus,
  ArrowRight,
  Activity,
} from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorState from '../../components/common/ErrorState';
import AttendanceChart from '../../components/charts/AttendanceChart';
import DepartmentChart from '../../components/charts/DepartmentChart';
import EmployeeGrowthChart from '../../components/charts/EmployeeGrowthChart';
import ModulePulseBar from './ModulePulseBar';
import { getAdminDashboard } from './dashboardApi';
import { getEmployees } from '../employees/employeeApi';
import { getEmployeesReport } from '../reports/reportsApi';
import { getAuditLogs } from '../settings/settingsApi';
import { buildAttendanceChartData, buildEmployeeGrowthData } from './dashboardHelpers';
import { formatDateKeyDisplay, formatDateTime } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';

export const AdminDashboard = () => {
  const {
    data: dashboardRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboard', 'admin'],
    queryFn: getAdminDashboard,
  });

  const { data: employeesRes } = useQuery({
    queryKey: ['employees', 'dashboard-recent'],
    queryFn: () => getEmployees({ page: 1, limit: 100, sortBy: 'createdAt', sortOrder: 'desc' }),
  });

  const { data: empReportRes } = useQuery({
    queryKey: ['reports', 'employees', 'dashboard'],
    queryFn: () => getEmployeesReport(),
  });

  const { data: auditRes } = useQuery({
    queryKey: ['audit-logs', 'dashboard-recent'],
    queryFn: () => getAuditLogs({ page: 1, limit: 6 }),
  });

  if (isLoading) return <LoadingSpinner label="Loading admin dashboard..." />;
  if (isError) {
    return (
      <ErrorState
        message={extractApiErrorMessage(error, 'Failed to load admin dashboard.')}
        onRetry={refetch}
      />
    );
  }

  const d = dashboardRes?.data || {};
  const todayStatus = d.todaysAttendance?.byStatus || {};
  const presentToday =
    (todayStatus.present || 0) + (todayStatus.late || 0) + (todayStatus.half_day || 0);
  const onLeaveCount = d.employeeStatusBreakdown?.on_leave || 0;

  const allEmployees = employeesRes?.data?.employees || [];
  const recentEmployees = allEmployees.slice(0, 5);
  const growthData = buildEmployeeGrowthData(allEmployees);
  const attendanceChartData = buildAttendanceChartData(d.monthlyAttendanceSummary?.byStatus);
  const departmentChartData = (empReportRes?.data?.byDepartment || []).map((item) => ({
    name: item.departmentName,
    value: item.count,
  }));
  const pendingLeaves = d.pendingLeaveRequests?.recentPending || [];
  const recentLogs = auditRes?.data?.logs || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="ph-page-title">Admin Dashboard</h1>
          <p className="ph-page-subtitle">
            Organization overview for {formatDateKeyDisplay(d.dateKey)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/employees"
            className="ph-btn ph-btn-secondary ph-btn-sm px-3.5 py-2 text-sm"
          >
            <span>Manage Employees</span>
            <ArrowRight className="h-4 w-4 text-muted" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Employees"
          value={d.totalEmployees ?? 0}
          subtitle={`${d.activeEmployees ?? 0} currently active`}
          icon={Users}
          tone="primary"
        />
        <StatCard
          title="Active Employees"
          value={d.activeEmployees ?? 0}
          subtitle={`${onLeaveCount} on leave`}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          title="Total Departments"
          value={d.totalDepartments ?? 0}
          subtitle={`${d.activeDepartments ?? 0} active departments`}
          icon={Building2}
          tone="neutral"
        />
        <StatCard
          title="Present Today"
          value={presentToday}
          subtitle={`${d.todaysAttendance?.checkedOutCount ?? 0} checked out`}
          icon={Clock}
          tone="success"
        />
        <StatCard
          title="Employees On Leave"
          value={onLeaveCount}
          subtitle="Current employment status: On Leave"
          icon={UserMinus}
          tone="warning"
        />
        <StatCard
          title="Pending Leave Requests"
          value={d.pendingLeaveRequests?.pendingCount ?? 0}
          subtitle="Awaiting review"
          icon={CalendarClock}
          tone="danger"
        />
      </div>

      <ModulePulseBar />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <EmployeeGrowthChart data={growthData} />
        <AttendanceChart
          data={attendanceChartData}
          title="Monthly Attendance Overview"
          subtitle="Current month records by status"
        />
        <DepartmentChart data={departmentChartData} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <section className="ph-card-padded">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ph-section-title">Recent Employees</h2>
            <Link to="/employees" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          {recentEmployees.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No employees created yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recentEmployees.map((emp) => (
                <li key={emp._id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <Link
                      to={`/employees/${emp._id}`}
                      className="block truncate text-sm font-medium text-ink hover:text-primary"
                    >
                      {formatFullName(emp)}
                    </Link>
                    <p className="truncate text-xs text-muted">
                      {emp.designation} • {emp.departmentId?.name || 'Unassigned'}
                    </p>
                  </div>
                  <StatusBadge status={emp.employmentStatus} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ph-card-padded">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ph-section-title">Pending Leave Requests</h2>
            <Link to="/leaves" className="text-xs font-medium text-primary hover:underline">
              Review all
            </Link>
          </div>
          {pendingLeaves.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No pending leave requests.</p>
          ) : (
            <ul className="divide-y divide-border">
              {pendingLeaves.slice(0, 5).map((leave) => (
                <li key={leave._id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {formatFullName(leave.employeeId)}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {leave.leaveType} • {leave.startDateKey} ({leave.totalDays}d)
                    </p>
                  </div>
                  <StatusBadge status={leave.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ph-card-padded">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ph-section-title flex items-center gap-2">
              <Activity className="h-4 w-4 text-primary" />
              <span>Recent Activity</span>
            </h2>
            <Link to="/settings" className="text-xs font-medium text-primary hover:underline">
              Audit Logs
            </Link>
          </div>
          {recentLogs.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No recent audit logs.</p>
          ) : (
            <ul className="divide-y divide-border">
              {recentLogs.map((log) => (
                <li key={log._id} className="py-2.5">
                  <p className="text-xs font-semibold text-ink">{log.action}</p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {log.actorId?.email || 'System'} • {formatDateTime(log.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default AdminDashboard;
