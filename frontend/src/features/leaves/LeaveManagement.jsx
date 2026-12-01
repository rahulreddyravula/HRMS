import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, Check, Eye, X, Ban } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import LeaveDetails from './LeaveDetails';
import {
  approveLeave,
  cancelLeave,
  getAllLeaves,
  getMyLeaves,
  rejectLeave,
} from './leaveApi';
import { useAuth } from '../../hooks/useAuth';
import { canReviewLeaves } from '../../utils/permissions';
import { LEAVE_STATUS_OPTIONS, LEAVE_TYPE_OPTIONS } from '../../utils/constants';
import { formatDateKeyDisplay, getTodayInputDate } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';

export const LeaveManagement = () => {
  const queryClient = useQueryClient();
  const { role, employee } = useAuth();
  const isReviewer = canReviewLeaves(role);

  const [activeTab, setActiveTab] = useState(isReviewer ? 'team' : 'my');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [leaveType, setLeaveType] = useState('');
  const [selectedLeave, setSelectedLeave] = useState(null);

  const queryParams = {
    page,
    limit: 10,
    ...(status ? { status } : {}),
    ...(leaveType ? { leaveType } : {}),
  };

  const myQuery = useQuery({
    queryKey: ['leaves', 'my', queryParams],
    queryFn: () => getMyLeaves(queryParams),
    enabled: activeTab === 'my' || Boolean(employee?._id),
    refetchInterval: 15 * 1000,
  });

  const teamQuery = useQuery({
    queryKey: ['leaves', 'team', queryParams],
    queryFn: () => getAllLeaves(queryParams),
    enabled: isReviewer && activeTab === 'team',
    refetchInterval: 15 * 1000,
  });

  const invalidateLeaveQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['leaves'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['employees'] });
    queryClient.invalidateQueries({ queryKey: ['reports'] });
  };

  const approveMutation = useMutation({
    mutationFn: ({ id, comment }) => approveLeave(id, comment),
    onSuccess: () => {
      toast.success('Leave request approved');
      invalidateLeaveQueries();
      setSelectedLeave(null);
    },
    onError: (err) => toast.error(extractApiErrorMessage(err, 'Approval failed.')),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, comment }) => rejectLeave(id, comment),
    onSuccess: () => {
      toast.success('Leave request rejected');
      invalidateLeaveQueries();
      setSelectedLeave(null);
    },
    onError: (err) => toast.error(extractApiErrorMessage(err, 'Rejection failed.')),
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => cancelLeave(id),
    onSuccess: () => {
      toast.success('Leave request cancelled');
      invalidateLeaveQueries();
      setSelectedLeave(null);
    },
    onError: (err) => toast.error(extractApiErrorMessage(err, 'Cancellation failed.')),
  });

  const activeQuery = activeTab === 'team' ? teamQuery : myQuery;
  const leaves = activeQuery.data?.data?.leaves || [];
  const pagination = activeQuery.data?.data?.pagination;
  const myBalance = myQuery.data?.data?.leaveBalance || { casual: 0, sick: 0, earned: 0 };

  const isActionPending =
    approveMutation.isPending || rejectMutation.isPending || cancelMutation.isPending;

  const canReviewRow = (row) => {
    if (!isReviewer || row.status !== 'pending') return false;
    const rowEmpId = String(row.employeeId?._id || row.employeeId);
    return !employee?._id || rowEmpId !== String(employee._id);
  };

  const canCancelRow = (row) => {
    if (!['pending', 'approved'].includes(row.status)) return false;
    const isHrOrAdmin = ['admin', 'hr'].includes(role);
    const rowEmpId = String(row.employeeId?._id || row.employeeId);
    const isOwner = employee?._id && rowEmpId === String(employee._id);
    if (!isOwner && !isHrOrAdmin) return false;
    if (row.status === 'approved' && !isHrOrAdmin) {
      return row.startDateKey >= getTodayInputDate();
    }
    return true;
  };

  const columns = [
    ...(activeTab === 'team'
      ? [
          {
            key: 'employee',
            label: 'Employee',
            render: (row) => (
              <div>
                <p className="font-semibold text-ink">{formatFullName(row.employeeId)}</p>
                <p className="text-xs text-muted">
                  {row.employeeId?.employeeCode || '—'} •{' '}
                  {row.employeeId?.departmentId?.name || '—'}
                </p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'leaveType',
      label: 'Leave Type',
      render: (row) => <span className="font-medium text-ink">{row.leaveType}</span>,
    },
    {
      key: 'dates',
      label: 'Dates',
      render: (row) => (
        <span>
          {formatDateKeyDisplay(row.startDateKey)} — {formatDateKeyDisplay(row.endDateKey)}
        </span>
      ),
    },
    {
      key: 'totalDays',
      label: 'Days',
      render: (row) => `${row.totalDays}d`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => setSelectedLeave(row)}
            aria-label="View leave details"
            className="rounded-lg p-1.5 text-muted hover:bg-surface-hover hover:text-ink"
          >
            <Eye className="h-4 w-4" />
          </button>
          {canReviewRow(row) && (
            <>
              <button
                type="button"
                disabled={isActionPending}
                onClick={() => approveMutation.mutate({ id: row._id, comment: '' })}
                aria-label="Approve leave"
                className="rounded-lg p-1.5 text-success hover:bg-green-50"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={isActionPending}
                onClick={() => rejectMutation.mutate({ id: row._id, comment: '' })}
                aria-label="Reject leave"
                className="rounded-lg p-1.5 text-danger hover:bg-red-50"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
          {canCancelRow(row) && activeTab === 'my' && (
            <button
              type="button"
              disabled={isActionPending}
              onClick={() => cancelMutation.mutate(row._id)}
              aria-label="Cancel leave"
              className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-danger"
            >
              <Ban className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="ph-page-title">Leave Management</h1>
          <p className="ph-page-subtitle">
            Submit leave requests, track balances, and manage approvals
          </p>
        </div>

        <Link to="/leaves/apply">
          <Button leftIcon={<CalendarPlus className="h-4 w-4" />}>Apply for Leave</Button>
        </Link>
      </div>

      {employee?._id && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="ph-filter-bar">
            <p className="text-xs font-medium text-muted">Casual Leave Balance</p>
            <p className="mt-1 text-2xl font-bold text-ink">{myBalance.casual ?? 0} days</p>
          </div>
          <div className="ph-filter-bar">
            <p className="text-xs font-medium text-muted">Sick Leave Balance</p>
            <p className="mt-1 text-2xl font-bold text-ink">{myBalance.sick ?? 0} days</p>
          </div>
          <div className="ph-filter-bar">
            <p className="text-xs font-medium text-muted">Earned Leave Balance</p>
            <p className="mt-1 text-2xl font-bold text-ink">{myBalance.earned ?? 0} days</p>
          </div>
        </div>
      )}

      <div className="ph-filter-bar flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        {isReviewer && (
          <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1">
            <button
              type="button"
              onClick={() => {
                setActiveTab('team');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                activeTab === 'team'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {role === 'manager' ? 'Team Requests' : 'All Requests'}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('my');
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                activeTab === 'my'
                  ? 'bg-surface text-ink shadow-sm'
                  : 'text-muted hover:text-ink'
              }`}
            >
              My Requests
            </button>
          </div>
        )}

        <div className="grid flex-1 grid-cols-1 gap-3 sm:max-w-md sm:grid-cols-2">
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            options={LEAVE_STATUS_OPTIONS}
            placeholder="All Statuses"
            aria-label="Filter by leave status"
          />
          <Select
            value={leaveType}
            onChange={(e) => {
              setLeaveType(e.target.value);
              setPage(1);
            }}
            options={LEAVE_TYPE_OPTIONS}
            placeholder="All Leave Types"
            aria-label="Filter by leave type"
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={leaves}
        isLoading={activeQuery.isLoading}
        isError={activeQuery.isError}
        errorMessage={extractApiErrorMessage(
          activeQuery.error,
          'Failed to load leave requests.'
        )}
        onRetry={activeQuery.refetch}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No leave requests found"
        emptyDescription="There are no leave requests matching the selected filters."
      />

      <LeaveDetails
        leave={selectedLeave}
        isOpen={Boolean(selectedLeave)}
        onClose={() => setSelectedLeave(null)}
        canReview={selectedLeave ? canReviewRow(selectedLeave) : false}
        canCancel={selectedLeave ? canCancelRow(selectedLeave) : false}
        onApprove={(id, comment) => approveMutation.mutate({ id, comment })}
        onReject={(id, comment) => rejectMutation.mutate({ id, comment })}
        onCancel={(id) => cancelMutation.mutate(id)}
        isActionPending={isActionPending}
      />
    </div>
  );
};

export default LeaveManagement;
