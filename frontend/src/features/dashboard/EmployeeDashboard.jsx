import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  LogIn,
  LogOut,
  CalendarPlus,
  Briefcase,
  Building2,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorState from '../../components/common/ErrorState';
import ModulePulseBar from './ModulePulseBar';
import { getEmployeeDashboard } from './dashboardApi';
import { checkIn, checkOut } from '../attendance/attendanceApi';
import { formatDateKeyDisplay, formatTimeOnly } from '../../utils/dateUtils';
import {
  extractApiErrorMessage,
  formatFullName,
  formatWorkingMinutes,
} from '../../utils/formatters';

export const EmployeeDashboard = () => {
  const queryClient = useQueryClient();

  const {
    data: dashboardRes,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['dashboard', 'employee'],
    queryFn: getEmployeeDashboard,
    refetchInterval: 15 * 1000,
  });

  const checkInMutation = useMutation({
    mutationFn: () => checkIn({}),
    onSuccess: () => {
      toast.success('Checked in successfully');
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'employee'] });
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Unable to check in.'));
    },
  });

  const checkOutMutation = useMutation({
    mutationFn: () => checkOut({}),
    onSuccess: () => {
      toast.success('Checked out successfully');
      queryClient.invalidateQueries({ queryKey: ['dashboard', 'employee'] });
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Unable to check out.'));
    },
  });

  if (isLoading) return <LoadingSpinner label="Loading your dashboard..." />;
  if (isError) {
    return (
      <ErrorState
        message={extractApiErrorMessage(error, 'Failed to load employee dashboard.')}
        onRetry={refetch}
      />
    );
  }

  const d = dashboardRes?.data || {};
  const profile = d.profileSummary || {};
  const today = d.todaysAttendance || null;
  const leaveBalance = d.leaveBalance || { casual: 0, sick: 0, earned: 0 };
  const attendanceHistory = d.attendanceHistory || [];
  const leaveHistory = d.leaveHistory || [];

  const hasCheckedIn = Boolean(today?.checkIn);
  const hasCheckedOut = Boolean(today?.checkOut);

  return (
    <div className="space-y-6">
      <div className="ph-card-section flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {formatDateKeyDisplay(d.dateKey)}
          </p>
          <h1 className="ph-page-title mt-1">
            Welcome back, {profile.firstName || 'Team Member'}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="h-4 w-4" />
              {profile.designation || '—'} ({profile.employeeCode || '—'})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="h-4 w-4" />
              {profile.department?.name || '—'}
            </span>
            {profile.reportingManager && (
              <span className="inline-flex items-center gap-1.5">
                <UserCheck className="h-4 w-4" />
                Reports to {formatFullName(profile.reportingManager)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!hasCheckedIn && (
            <Button
              onClick={() => checkInMutation.mutate()}
              isLoading={checkInMutation.isPending}
              disabled={checkInMutation.isPending}
              leftIcon={<LogIn className="h-4 w-4" />}
            >
              Check In
            </Button>
          )}
          {hasCheckedIn && !hasCheckedOut && (
            <Button
              variant="secondary"
              onClick={() => checkOutMutation.mutate()}
              isLoading={checkOutMutation.isPending}
              disabled={checkOutMutation.isPending}
              leftIcon={<LogOut className="h-4 w-4" />}
            >
              Check Out
            </Button>
          )}
          <Link to="/leaves/apply">
            <Button variant="secondary" leftIcon={<CalendarPlus className="h-4 w-4" />}>
              Apply Leave
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Today's Attendance"
          value={today ? (hasCheckedOut ? 'Completed' : 'Checked In') : 'Not Checked In'}
          subtitle={
            today
              ? `In: ${formatTimeOnly(today.checkIn)}${
                  today.checkOut ? ` • Out: ${formatTimeOnly(today.checkOut)}` : ''
                }`
              : 'Click Check In to log today'
          }
          icon={Clock}
          tone={today ? 'success' : 'warning'}
        />
        <StatCard
          title="Today's Working Hours"
          value={formatWorkingMinutes(today?.totalWorkingMinutes || 0)}
          subtitle={`Monthly avg: ${formatWorkingMinutes(
            d.monthlyAttendanceSummary?.averageWorkingMinutes || 0
          )}`}
          icon={Clock}
          tone="primary"
        />
        <StatCard
          title="Casual / Sick Balance"
          value={`${leaveBalance.casual ?? 0} / ${leaveBalance.sick ?? 0}`}
          subtitle="Days remaining (Casual / Sick)"
          icon={CalendarPlus}
          tone="neutral"
        />
        <StatCard
          title="Earned Leave Balance"
          value={`${leaveBalance.earned ?? 0} days`}
          subtitle="Available paid leave"
          icon={CalendarPlus}
          tone="success"
        />
      </div>

      <ModulePulseBar />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="ph-card-padded">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ph-section-title">Recent Attendance</h2>
            <Link to="/attendance/my" className="text-xs font-medium text-primary hover:underline">
              View full history
            </Link>
          </div>
          {attendanceHistory.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No attendance records yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border text-left text-sm">
                <thead className="bg-surface-subtle">
                  <tr>
                    <th className="px-3 py-2 text-xs font-semibold uppercase text-muted">Date</th>
                    <th className="px-3 py-2 text-xs font-semibold uppercase text-muted">In</th>
                    <th className="px-3 py-2 text-xs font-semibold uppercase text-muted">Out</th>
                    <th className="px-3 py-2 text-xs font-semibold uppercase text-muted">Hours</th>
                    <th className="px-3 py-2 text-xs font-semibold uppercase text-muted">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {attendanceHistory.slice(0, 5).map((rec) => (
                    <tr key={rec._id}>
                      <td className="px-3 py-2.5 font-medium text-ink">
                        {formatDateKeyDisplay(rec.dateKey)}
                      </td>
                      <td className="px-3 py-2.5 text-muted">{formatTimeOnly(rec.checkIn)}</td>
                      <td className="px-3 py-2.5 text-muted">{formatTimeOnly(rec.checkOut)}</td>
                      <td className="px-3 py-2.5 text-muted">
                        {formatWorkingMinutes(rec.totalWorkingMinutes)}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge status={rec.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="ph-card-padded">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="ph-section-title">Recent Leave Requests</h2>
            <Link to="/leaves" className="text-xs font-medium text-primary hover:underline">
              View all leaves
            </Link>
          </div>
          {leaveHistory.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No leave requests submitted yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {leaveHistory.slice(0, 5).map((leave) => (
                <li key={leave._id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{leave.leaveType}</p>
                    <p className="truncate text-xs text-muted">
                      {leave.startDateKey} to {leave.endDateKey} ({leave.totalDays} day
                      {leave.totalDays > 1 ? 's' : ''})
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

export default EmployeeDashboard;
