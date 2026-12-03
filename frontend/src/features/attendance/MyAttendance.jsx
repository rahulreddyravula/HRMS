import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, List, LogIn, LogOut } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import AttendanceCalendar from './AttendanceCalendar';
import { checkIn, checkOut, getMyAttendance } from './attendanceApi';
import { getEmployeeDashboard } from '../dashboard/dashboardApi';
import { ATTENDANCE_STATUS_OPTIONS } from '../../utils/constants';
import { formatDateKeyDisplay, formatTimeOnly } from '../../utils/dateUtils';
import {
  extractApiErrorMessage,
  formatWorkingMinutes,
} from '../../utils/formatters';

export const MyAttendance = () => {
  const queryClient = useQueryClient();
  const now = new Date();

  const [viewMode, setViewMode] = useState('table');
  const [page, setPage] = useState(1);
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [status, setStatus] = useState('');

  const { data: dashRes } = useQuery({
    queryKey: ['dashboard', 'employee'],
    queryFn: getEmployeeDashboard,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['attendance', 'my', { page, month, year, status, viewMode }],
    queryFn: () =>
      getMyAttendance({
        page: viewMode === 'calendar' ? 1 : page,
        limit: viewMode === 'calendar' ? 40 : 10,
        month: Number(month),
        year: Number(year),
        ...(status ? { status } : {}),
      }),
  });

  const getBrowserCoords = () =>
    new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({});
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        () => resolve({}),
        { timeout: 3000 }
      );
    });

  const checkInMutation = useMutation({
    mutationFn: async () => {
      const coords = await getBrowserCoords();
      return checkIn(coords);
    },
    onSuccess: () => {
      toast.success('Checked in successfully');
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Failed to check in.'));
    },
  });

  const checkOutMutation = useMutation({
    mutationFn: () => checkOut({}),
    onSuccess: () => {
      toast.success('Checked out successfully');
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Failed to check out.'));
    },
  });

  const today = dashRes?.data?.todaysAttendance || null;
  const hasCheckedIn = Boolean(today?.checkIn);
  const hasCheckedOut = Boolean(today?.checkOut);
  const records = data?.data?.records || [];
  const pagination = data?.data?.pagination;

  const monthOptions = Array.from({ length: 12 }, (_, idx) => ({
    value: String(idx + 1),
    label: new Intl.DateTimeFormat('en-US', { month: 'long' }).format(
      new Date(2026, idx, 1)
    ),
  }));

  const yearOptions = [2024, 2025, 2026, 2027].map((y) => ({
    value: String(y),
    label: String(y),
  }));

  const columns = [
    {
      key: 'dateKey',
      label: 'Date',
      render: (row) => (
        <span className="font-medium text-ink">{formatDateKeyDisplay(row.dateKey)}</span>
      ),
    },
    {
      key: 'checkIn',
      label: 'Check In',
      render: (row) => formatTimeOnly(row.checkIn),
    },
    {
      key: 'checkOut',
      label: 'Check Out',
      render: (row) => formatTimeOnly(row.checkOut),
    },
    {
      key: 'totalWorkingMinutes',
      label: 'Working Hours',
      render: (row) => (
        <span>
          {formatWorkingMinutes(row.totalWorkingMinutes)}
          {row.overtimeMinutes > 0 && (
            <span className="ml-1.5 text-xs font-semibold text-primary">
              (+{row.overtimeMinutes}m OT)
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge status={row.status} />
          {row.lateMinutes > 0 && (
            <span className="text-[11px] text-amber-600">+{row.lateMinutes}m late</span>
          )}
        </div>
      ),
    },
    {
      key: 'notes',
      label: 'Notes',
      render: (row) => (
        <span className="block max-w-xs truncate text-muted">{row.notes || '—'}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="ph-page-title">My Attendance</h1>
          <p className="ph-page-subtitle">
            Log daily check-ins, track working hours, and view your attendance history
          </p>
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
        </div>
      </div>

      <div className="ph-card-padded grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div>
          <p className="text-xs font-medium text-muted">Today's Status</p>
          <div className="mt-1.5">
            {today ? (
              <StatusBadge status={today.status} />
            ) : (
              <span className="text-sm font-medium text-muted">Not Checked In</span>
            )}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">Check-In Time</p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {formatTimeOnly(today?.checkIn)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">Check-Out Time</p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {formatTimeOnly(today?.checkOut)}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted">Working Hours</p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {formatWorkingMinutes(today?.totalWorkingMinutes)}
          </p>
        </div>
      </div>

      <div className="ph-filter-bar flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <Select
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setPage(1);
            }}
            options={monthOptions}
            placeholder=""
            aria-label="Filter month"
          />
          <Select
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            options={yearOptions}
            placeholder=""
            aria-label="Filter year"
          />
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            options={ATTENDANCE_STATUS_OPTIONS}
            placeholder="All Statuses"
            aria-label="Filter status"
          />
        </div>

        <div className="flex h-10 shrink-0 items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              viewMode === 'table'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>Table</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
              viewMode === 'calendar'
                ? 'bg-surface text-ink shadow-sm'
                : 'text-muted hover:text-ink'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Calendar</span>
          </button>
        </div>
      </div>

      {viewMode === 'calendar' ? (
        <AttendanceCalendar year={Number(year)} month={Number(month)} records={records} />
      ) : (
        <DataTable
          columns={columns}
          data={records}
          isLoading={isLoading}
          isError={isError}
          errorMessage={extractApiErrorMessage(error, 'Failed to load attendance records.')}
          onRetry={refetch}
          pagination={pagination}
          onPageChange={setPage}
          emptyTitle="No attendance records"
          emptyDescription="No attendance records found for the selected month."
        />
      )}
    </div>
  );
};

export default MyAttendance;
