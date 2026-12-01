import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Mail,
  Pencil,
  Phone,
  UserCheck,
  UserX,
} from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import ErrorState from '../../components/common/ErrorState';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import StatusBadge from '../../components/common/StatusBadge';
import EmployeeForm from './EmployeeForm';
import { deactivateEmployee, getEmployeeById } from './employeeApi';
import { useAuth } from '../../hooks/useAuth';
import { canManageEmployees } from '../../utils/permissions';
import { ROLE_LABELS } from '../../utils/constants';
import { formatDate } from '../../utils/dateUtils';
import {
  extractApiErrorMessage,
  formatFullName,
  getInitials,
} from '../../utils/formatters';

export const EmployeeDetails = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { role, employee: currentEmployee } = useAuth();
  const canEdit = canManageEmployees(role);

  const [editOpen, setEditOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['employees', id],
    queryFn: () => getEmployeeById(id),
    enabled: Boolean(id),
  });

  const deactivateMutation = useMutation({
    mutationFn: () => deactivateEmployee(id),
    onSuccess: () => {
      toast.success('Employee deactivated successfully');
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      setConfirmOpen(false);
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Failed to deactivate employee.'));
    },
  });

  if (isLoading) return <LoadingSpinner label="Loading employee profile..." />;
  if (isError) {
    return (
      <ErrorState
        message={extractApiErrorMessage(error, 'Unable to load employee profile.')}
        onRetry={refetch}
      />
    );
  }

  const emp = data?.data?.employee;
  if (!emp) return <ErrorState message="Employee profile not found." />;

  const leaveBalance = emp.leaveBalance || { casual: 0, sick: 0, earned: 0 };
  const isSelf = String(emp._id) === String(currentEmployee?._id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={role === 'employee' ? '/dashboard/employee' : '/employees'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{role === 'employee' ? 'Back to Dashboard' : 'Back to Employees'}</span>
        </Link>

        {canEdit && (
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => setEditOpen(true)}
              leftIcon={<Pencil className="h-4 w-4" />}
            >
              Edit Profile
            </Button>
            {emp.employmentStatus !== 'inactive' && !isSelf && (
              <Button
                variant="danger"
                onClick={() => setConfirmOpen(true)}
                leftIcon={<UserX className="h-4 w-4" />}
              >
                Deactivate
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="ph-card-section">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary-light text-lg font-bold text-primary">
              {getInitials(emp)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="ph-page-title">{formatFullName(emp)}</h1>
                <StatusBadge status={emp.employmentStatus} />
              </div>
              <p className="mt-1 text-sm text-muted">
                {emp.designation} • {emp.employeeCode}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                System Role: {ROLE_LABELS[emp.userId?.role] || emp.userId?.role || '—'}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-start gap-3">
            <Mail className="mt-0.5 h-4 w-4 text-muted" />
            <div>
              <p className="text-xs font-medium text-muted">Work Email</p>
              <p className="text-sm font-medium text-ink">{emp.email || '—'}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="mt-0.5 h-4 w-4 text-muted" />
            <div>
              <p className="text-xs font-medium text-muted">Phone</p>
              <p className="text-sm font-medium text-ink">{emp.phone || '—'}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-4 w-4 text-muted" />
            <div>
              <p className="text-xs font-medium text-muted">Department</p>
              <p className="text-sm font-medium text-ink">
                {emp.departmentId?.name || '—'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <UserCheck className="mt-0.5 h-4 w-4 text-muted" />
            <div>
              <p className="text-xs font-medium text-muted">Reporting Manager</p>
              <p className="text-sm font-medium text-ink">
                {emp.reportingManagerId
                  ? `${formatFullName(emp.reportingManagerId)} (${emp.reportingManagerId.employeeCode})`
                  : 'None'}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Calendar className="mt-0.5 h-4 w-4 text-muted" />
            <div>
              <p className="text-xs font-medium text-muted">Joining Date</p>
              <p className="text-sm font-medium text-ink">{formatDate(emp.joiningDate)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="ph-card-section">
        <h2 className="ph-section-title">Leave Balance</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface-subtle p-4">
            <p className="text-xs font-medium text-muted">Casual Leave</p>
            <p className="mt-1 text-2xl font-bold text-ink">{leaveBalance.casual ?? 0} days</p>
          </div>
          <div className="rounded-lg border border-border bg-surface-subtle p-4">
            <p className="text-xs font-medium text-muted">Sick Leave</p>
            <p className="mt-1 text-2xl font-bold text-ink">{leaveBalance.sick ?? 0} days</p>
          </div>
          <div className="rounded-lg border border-border bg-surface-subtle p-4">
            <p className="text-xs font-medium text-muted">Earned Leave</p>
            <p className="mt-1 text-2xl font-bold text-ink">{leaveBalance.earned ?? 0} days</p>
          </div>
        </div>
      </div>

      {canEdit && (
        <>
          <EmployeeForm
            isOpen={editOpen}
            onClose={() => setEditOpen(false)}
            employee={emp}
          />
          <ConfirmDialog
            isOpen={confirmOpen}
            onClose={() => setConfirmOpen(false)}
            onConfirm={() => deactivateMutation.mutate()}
            isLoading={deactivateMutation.isPending}
            title="Deactivate Employee"
            confirmLabel="Deactivate"
            message={`Are you sure you want to deactivate ${formatFullName(emp)}? Historical records will remain intact.`}
          />
        </>
      )}
    </div>
  );
};

export default EmployeeDetails;
