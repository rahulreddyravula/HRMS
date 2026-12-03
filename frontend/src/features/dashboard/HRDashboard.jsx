import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Users, UserCheck, Building2, Clock, CalendarClock, UserMinus } from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorState from '../../components/common/ErrorState';
import AttendanceChart from '../../components/charts/AttendanceChart';
import DepartmentChart from '../../components/charts/DepartmentChart';
import EmployeeGrowthChart from '../../components/charts/EmployeeGrowthChart';
import ModulePulseBar from './ModulePulseBar';
import { getHrDashboard } from './dashboardApi';
import { getEmployees } from '../employees/employeeApi';
import { buildAttendanceChartData, buildEmployeeGrowthData } from './dashboardHelpers';
import { formatDateKeyDisplay } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';

export const HRDashboard = () => {
  const {
    data: dashboardRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboard', 'hr'],
    queryFn: getHrDashboard,
  });

  const { data: employeesRes } = useQuery({
    queryKey: ['employees', 'hr-dashboard-recent'],
    queryFn: () => getEmployees({ page: 1, limit: 100, sortBy: 'createdAt', sortOrder: 'desc' }),
  });

  if (isLoading) return <LoadingSpinner label="Loading HR dashboard..." />;
  if (isError) {
    return (
      <ErrorState
        message={extractApiErrorMessage(error, 'Failed to load HR dashboard.')}
        onRetry={refetch}
      />
    );
  }

  const d = dashboardRes?.data || {};
  const empStats = d.employeeStatistics || {};
  const deptStats = d.departmentStatistics || {};
  const todayAttendance = d.attendanceReports?.today || {};
  const monthAttendance = d.attendanceReports?.currentMonth || {};
  const presentToday =
    (todayAttendance.byStatus?.present || 0) +
    (todayAttendance.byStatus?.late || 0) +
    (todayAttendance.byStatus?.half_day || 0);
  const onLeaveCount = empStats.byStatus?.on_leave || 0;

  const allEmployees = employeesRes?.data?.employees || [];
  const recentEmployees = allEmployees.slice(0, 5);
  const growthData = buildEmployeeGrowthData(allEmployees);
  const attendanceChartData = buildAttendanceChartData(monthAttendance.byStatus);
  const departmentChartData = (deptStats.perDepartment || []).map((dept) => ({
    name: dept.name,
    value: dept.activeEmployees,
  }));
  const pendingLeaves = d.pendingLeaveRequests?.recentPending || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="ph-page-title">HR Dashboard</h1>
        <p className="ph-page-subtitle">
          Workforce and attendance insights for {formatDateKeyDisplay(d.dateKey)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Employees"
          value={empStats.totalEmployees ?? 0}
          subtitle={`${empStats.activeEmployees ?? 0} active`}
          icon={Users}
          tone="primary"
        />
        <StatCard
          title="Active Employees"
          value={empStats.activeEmployees ?? 0}
          subtitle={`${onLeaveCount} currently on leave`}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          title="Departments"
          value={deptStats.totalDepartments ?? 0}
          subtitle={`${deptStats.activeDepartments ?? 0} active departments`}
          icon={Building2}
          tone="neutral"
        />
        <StatCard
          title="Present Today"
          value={presentToday}
          subtitle={`${todayAttendance.checkedOutCount ?? 0} checked out`}
          icon={Clock}
          tone="success"
        />
        <StatCard
          title="On Leave"
          value={onLeaveCount}
          subtitle="Employees with On Leave status"
          icon={UserMinus}
          tone="warning"
        />
        <StatCard
          title="Pending Leave Requests"
          value={d.pendingLeaveRequests?.pendingCount ?? 0}
          subtitle="Needs HR or manager review"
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
          subtitle="Current month records across organization"
        />
        <DepartmentChart data={departmentChartData} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="ph-card-padded">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ph-section-title">Recent Employees</h2>
            <Link to="/employees" className="text-xs font-medium text-primary hover:underline">
              View directory
            </Link>
          </div>
          {recentEmployees.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No employees found.</p>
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
              Manage leaves
            </Link>
          </div>
          {pendingLeaves.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">No pending leave requests.</p>
          ) : (
            <ul className="divide-y divide-border">
              {pendingLeaves.slice(0, 6).map((leave) => (
                <li key={leave._id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      {formatFullName(leave.employeeId)}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {leave.leaveType} • {leave.startDateKey} to {leave.endDateKey} (
                      {leave.totalDays}d)
                    </p>
                  </div>
                  <StatusBadge status={leave.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};

export default HRDashboard;
