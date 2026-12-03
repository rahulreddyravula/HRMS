import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Users, UserCheck, UserX, CalendarClock } from 'lucide-react';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorState from '../../components/common/ErrorState';
import AttendanceChart from '../../components/charts/AttendanceChart';
import ModulePulseBar from './ModulePulseBar';
import { getManagerDashboard } from './dashboardApi';
import { buildAttendanceChartData } from './dashboardHelpers';
import { formatDateKeyDisplay, formatTimeOnly } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';

export const ManagerDashboard = () => {
  const {
    data: dashboardRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboard', 'manager'],
    queryFn: getManagerDashboard,
  });

  if (isLoading) return <LoadingSpinner label="Loading manager dashboard..." />;
  if (isError) {
    return (
      <ErrorState
        message={extractApiErrorMessage(error, 'Failed to load manager dashboard.')}
        onRetry={refetch}
      />
    );
  }

  const d = dashboardRes?.data || {};
  const teamMembers = d.teamMembers || [];
  const teamAttendance = d.teamAttendance || {};
  const byStatus = teamAttendance.byStatus || {};
  const presentCount = (byStatus.present || 0) + (byStatus.late || 0);
  const absentOrPendingCheckIn = teamAttendance.notCheckedInCount ?? 0;
  const pendingLeaves = d.pendingTeamLeaveRequests?.recentPending || [];
  const chartData = buildAttendanceChartData(byStatus);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="ph-page-title">Manager Dashboard</h1>
        <p className="ph-page-subtitle">
          Direct team overview for {formatDateKeyDisplay(d.dateKey)}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Team Members"
          value={d.teamSize ?? 0}
          subtitle="Active direct reports"
          icon={Users}
          tone="primary"
        />
        <StatCard
          title="Present Team Members"
          value={presentCount}
          subtitle={`${byStatus.late || 0} late check-in(s)`}
          icon={UserCheck}
          tone="success"
        />
        <StatCard
          title="Not Checked In / Absent"
          value={absentOrPendingCheckIn}
          subtitle="Team members without check-in today"
          icon={UserX}
          tone="warning"
        />
        <StatCard
          title="Pending Team Leaves"
          value={d.pendingTeamLeaveRequests?.pendingCount ?? 0}
          subtitle="Awaiting your review"
          icon={CalendarClock}
          tone="danger"
        />
      </div>

      <ModulePulseBar />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AttendanceChart
          data={chartData}
          title="Team Attendance Overview"
          subtitle="Today's check-in breakdown for direct reports"
        />

        <section className="ph-card-padded">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ph-section-title">Pending Team Leave Requests</h2>
            <Link to="/leaves" className="text-xs font-medium text-primary hover:underline">
              Review requests
            </Link>
          </div>
          {pendingLeaves.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted">
              No pending leave requests from your team.
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {pendingLeaves.map((leave) => (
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

      <section className="ph-card-padded">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="ph-section-title">Team Members & Today's Status</h2>
          <Link to="/employees" className="text-xs font-medium text-primary hover:underline">
            View team directory
          </Link>
        </div>
        {teamMembers.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">No direct reports assigned yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-border text-left text-sm">
              <thead className="bg-surface-subtle">
                <tr>
                  <th className="px-4 py-2.5 text-xs font-semibold uppercase text-muted">
                    Employee
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold uppercase text-muted">
                    Designation
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold uppercase text-muted">
                    Department
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold uppercase text-muted">
                    Check-In
                  </th>
                  <th className="px-4 py-2.5 text-xs font-semibold uppercase text-muted">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {teamMembers.map((member) => {
                  const att = (teamAttendance.records || []).find(
                    (r) => String(r.employeeId?._id || r.employeeId) === String(member._id)
                  );
                  return (
                    <tr key={member._id}>
                      <td className="px-4 py-3 font-medium text-ink">
                        <Link
                          to={`/employees/${member._id}`}
                          className="hover:text-primary"
                        >
                          {formatFullName(member)}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-muted">{member.designation}</td>
                      <td className="px-4 py-3 text-muted">
                        {member.departmentId?.name || '—'}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {att?.checkIn ? formatTimeOnly(att.checkIn) : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={att?.status || 'absent'} label={att ? undefined : 'Not Checked In'} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default ManagerDashboard;
