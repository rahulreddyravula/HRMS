import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, Pencil, Plus, UserX } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import SearchInput from '../../components/common/SearchInput';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmployeeForm from './EmployeeForm';
import { deactivateEmployee, getEmployees } from './employeeApi';
import { getDepartments } from '../departments/departmentApi';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import { canManageEmployees } from '../../utils/permissions';
import { EMPLOYMENT_STATUS_OPTIONS, ROLE_LABELS } from '../../utils/constants';
import { formatDate } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';

export const EmployeeList = () => {
  const queryClient = useQueryClient();
  const { role, employee: currentEmployee } = useAuth();
  const canEdit = canManageEmployees(role);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [formOpen, setFormOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const { data: deptRes } = useQuery({
    queryKey: ['departments', 'filter-list'],
    queryFn: () => getDepartments({ page: 1, limit: 100 }),
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'employees',
      { page, search: debouncedSearch, departmentId, employmentStatus },
    ],
    queryFn: () =>
      getEmployees({
        page,
        limit: 10,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(departmentId ? { departmentId } : {}),
        ...(employmentStatus ? { employmentStatus } : {}),
      }),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id) => deactivateEmployee(id),
    onSuccess: () => {
      toast.success('Employee deactivated successfully');
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDeactivateTarget(null);
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Failed to deactivate employee.'));
    },
  });

  const employees = data?.data?.employees || [];
  const pagination = data?.data?.pagination;

  const departmentOptions = (deptRes?.data?.departments || []).map((d) => ({
    value: d._id,
    label: d.name,
  }));

  const columns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (row) => (
        <div>
          <Link
            to={`/employees/${row._id}`}
            className="font-semibold text-ink hover:text-primary"
          >
            {formatFullName(row)}
          </Link>
          <p className="text-xs text-muted">
            {row.employeeCode} • {row.email || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      render: (row) => row.departmentId?.name || '—',
    },
    {
      key: 'designation',
      label: 'Designation',
      render: (row) => (
        <div>
          <p className="text-ink">{row.designation}</p>
          <p className="text-xs text-muted">
            Role: {ROLE_LABELS[row.userId?.role] || row.userId?.role || '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'joiningDate',
      label: 'Joining Date',
      render: (row) => formatDate(row.joiningDate),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.employmentStatus} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1">
          <Link
            to={`/employees/${row._id}`}
            aria-label={`View ${formatFullName(row)}`}
            className="rounded-lg p-1.5 text-muted hover:bg-surface-hover hover:text-ink"
          >
            <Eye className="h-4 w-4" />
          </Link>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedEmployee(row);
                  setFormOpen(true);
                }}
                aria-label={`Edit ${formatFullName(row)}`}
                className="rounded-lg p-1.5 text-muted hover:bg-surface-hover hover:text-primary"
              >
                <Pencil className="h-4 w-4" />
              </button>
              {row.employmentStatus !== 'inactive' &&
                String(row._id) !== String(currentEmployee?._id) && (
                  <button
                    type="button"
                    onClick={() => setDeactivateTarget(row)}
                    aria-label={`Deactivate ${formatFullName(row)}`}
                    className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-danger"
                  >
                    <UserX className="h-4 w-4" />
                  </button>
                )}
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="ph-page-title">Employees</h1>
          <p className="ph-page-subtitle">
            {role === 'manager'
              ? 'View your reporting team members and profiles'
              : 'Manage employee profiles, roles, and organizational structure'}
          </p>
        </div>

        {canEdit && (
          <Button
            onClick={() => {
              setSelectedEmployee(null);
              setFormOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add Employee
          </Button>
        )}
      </div>

      <div className="ph-filter-bar grid grid-cols-1 gap-3 md:grid-cols-3">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search by name, email, code, or designation..."
        />
        <Select
          value={departmentId}
          onChange={(e) => {
            setDepartmentId(e.target.value);
            setPage(1);
          }}
          options={departmentOptions}
          placeholder="All Departments"
          aria-label="Filter by department"
        />
        <Select
          value={employmentStatus}
          onChange={(e) => {
            setEmploymentStatus(e.target.value);
            setPage(1);
          }}
          options={EMPLOYMENT_STATUS_OPTIONS}
          placeholder="All Statuses"
          aria-label="Filter by status"
        />
      </div>

      <DataTable
        columns={columns}
        data={employees}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiErrorMessage(error, 'Failed to load employees.')}
        onRetry={refetch}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No employees found"
        emptyDescription="No employee records matched your current search or filter."
      />

      {canEdit && (
        <>
          <EmployeeForm
            isOpen={formOpen}
            onClose={() => {
              setFormOpen(false);
              setSelectedEmployee(null);
            }}
            employee={selectedEmployee}
          />
          <ConfirmDialog
            isOpen={Boolean(deactivateTarget)}
            onClose={() => setDeactivateTarget(null)}
            onConfirm={() => deactivateMutation.mutate(deactivateTarget._id)}
            isLoading={deactivateMutation.isPending}
            title="Deactivate Employee"
            confirmLabel="Deactivate"
            message={`Deactivate ${formatFullName(
              deactivateTarget
            )}? Their historical attendance and leave records will be preserved, and login access will be disabled.`}
          />
        </>
      )}
    </div>
  );
};

export default EmployeeList;
