import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Eye, Pencil, Plus, PowerOff } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import DataTable from '../../components/common/DataTable';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import SearchInput from '../../components/common/SearchInput';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import DepartmentForm from './DepartmentForm';
import {
  deactivateDepartment,
  getDepartmentEmployees,
  getDepartments,
} from './departmentApi';
import { useAuth } from '../../hooks/useAuth';
import { useDebounce } from '../../hooks/useDebounce';
import {
  canManageDepartments,
  canViewDepartmentRoster,
} from '../../utils/permissions';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';

export const DepartmentList = () => {
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const canManage = canManageDepartments(role);
  const canViewRoster = canViewDepartmentRoster(role);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [formOpen, setFormOpen] = useState(false);
  const [selectedDept, setSelectedDept] = useState(null);
  const [detailDept, setDetailDept] = useState(null);
  const [deactivateTarget, setDeactivateTarget] = useState(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'departments',
      { page, search: debouncedSearch, isActive: statusFilter },
    ],
    queryFn: () =>
      getDepartments({
        page,
        limit: 10,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(statusFilter !== '' ? { isActive: statusFilter } : {}),
      }),
  });

  const { data: rosterRes, isLoading: rosterLoading } = useQuery({
    queryKey: ['departments', detailDept?._id, 'employees'],
    queryFn: () => getDepartmentEmployees(detailDept._id, { page: 1, limit: 25 }),
    enabled: Boolean(detailDept?._id) && canViewRoster,
  });

  const deactivateMutation = useMutation({
    mutationFn: (id) => deactivateDepartment(id),
    onSuccess: () => {
      toast.success('Department deactivated successfully');
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setDeactivateTarget(null);
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Failed to deactivate department.'));
    },
  });

  const departments = data?.data?.departments || [];
  const pagination = data?.data?.pagination;

  const columns = [
    {
      key: 'name',
      label: 'Department',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-light text-primary">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <p className="font-semibold text-ink">{row.name}</p>
            <p className="max-w-xs truncate text-xs text-muted">
              {row.description || 'No description'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'head',
      label: 'Department Head',
      render: (row) =>
        row.departmentHead
          ? `${formatFullName(row.departmentHead)} (${row.departmentHead.employeeCode})`
          : 'Unassigned',
    },
    {
      key: 'activeEmployeeCount',
      label: 'Active Employees',
      render: (row) => (
        <span className="font-medium text-ink">{row.activeEmployeeCount ?? 0}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <StatusBadge
          status={row.isActive ? 'active' : 'inactive'}
          label={row.isActive ? 'Active' : 'Inactive'}
        />
      ),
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
            onClick={() => setDetailDept(row)}
            aria-label={`View ${row.name}`}
            className="rounded-lg p-1.5 text-muted hover:bg-surface-hover hover:text-ink"
          >
            <Eye className="h-4 w-4" />
          </button>
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => {
                  setSelectedDept(row);
                  setFormOpen(true);
                }}
                aria-label={`Edit ${row.name}`}
                className="rounded-lg p-1.5 text-muted hover:bg-surface-hover hover:text-primary"
              >
                <Pencil className="h-4 w-4" />
              </button>
              {row.isActive && (
                <button
                  type="button"
                  onClick={() => setDeactivateTarget(row)}
                  aria-label={`Deactivate ${row.name}`}
                  className="rounded-lg p-1.5 text-muted hover:bg-red-50 hover:text-danger"
                >
                  <PowerOff className="h-4 w-4" />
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
          <h1 className="ph-page-title">Departments</h1>
          <p className="ph-page-subtitle">
            Organize teams, assign department heads, and monitor headcount
          </p>
        </div>

        {canManage && (
          <Button
            onClick={() => {
              setSelectedDept(null);
              setFormOpen(true);
            }}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add Department
          </Button>
        )}
      </div>

      <div className="ph-filter-bar grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search departments..."
        />
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          options={[
            { value: 'true', label: 'Active' },
            { value: 'false', label: 'Inactive' },
          ]}
          placeholder="All Statuses"
          aria-label="Filter departments by status"
        />
      </div>

      <DataTable
        columns={columns}
        data={departments}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiErrorMessage(error, 'Failed to load departments.')}
        onRetry={refetch}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No departments found"
        emptyDescription="Create a department to organize your workforce."
      />

      <Modal
        isOpen={Boolean(detailDept)}
        onClose={() => setDetailDept(null)}
        title={detailDept?.name || 'Department Details'}
        description={detailDept?.description || 'No description provided'}
        size="lg"
      >
        {detailDept && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-surface-subtle p-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-muted">Department Head</p>
                <p className="mt-1 text-sm font-semibold text-ink">
                  {detailDept.departmentHead
                    ? formatFullName(detailDept.departmentHead)
                    : 'Unassigned'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Active Employees</p>
                <p className="mt-1 text-sm font-semibold text-ink">
                  {detailDept.activeEmployeeCount ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted">Status</p>
                <div className="mt-1">
                  <StatusBadge
                    status={detailDept.isActive ? 'active' : 'inactive'}
                    label={detailDept.isActive ? 'Active' : 'Inactive'}
                  />
                </div>
              </div>
            </div>

            {canViewRoster && (
              <div>
                <h3 className="mb-3 text-sm font-semibold text-ink">
                  Department Roster
                </h3>
                {rosterLoading ? (
                  <LoadingSpinner label="Loading members..." />
                ) : (rosterRes?.data?.employees || []).length === 0 ? (
                  <p className="py-4 text-sm text-muted">
                    No employees assigned to this department.
                  </p>
                ) : (
                  <ul className="divide-y divide-border rounded-lg border border-border">
                    {(rosterRes?.data?.employees || []).map((emp) => (
                      <li
                        key={emp._id}
                        className="flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-ink">{formatFullName(emp)}</p>
                          <p className="text-xs text-muted">
                            {emp.employeeCode} • {emp.designation}
                          </p>
                        </div>
                        <StatusBadge status={emp.employmentStatus} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {canManage && (
        <>
          <DepartmentForm
            isOpen={formOpen}
            onClose={() => {
              setFormOpen(false);
              setSelectedDept(null);
            }}
            department={selectedDept}
          />
          <ConfirmDialog
            isOpen={Boolean(deactivateTarget)}
            onClose={() => setDeactivateTarget(null)}
            onConfirm={() => deactivateMutation.mutate(deactivateTarget._id)}
            isLoading={deactivateMutation.isPending}
            title="Deactivate Department"
            confirmLabel="Deactivate"
            message={`Deactivate "${deactivateTarget?.name}"? Note that active employees must be reassigned before deactivating a department.`}
          />
        </>
      )}
    </div>
  );
};

export default DepartmentList;
