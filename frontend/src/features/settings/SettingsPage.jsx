import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, KeyRound, Monitor, Moon, Palette, Shield, Sun, UserCog } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { setThemeAccent, setThemeMode } from '../../app/uiSlice';
import { THEME_ACCENTS, THEME_MODES } from '../../styles/theme';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import { changePasswordRequest } from '../auth/authApi';
import { getAuditLogs, getUsers, updateUserRole, updateUserStatus } from './settingsApi';
import { useAuth } from '../../hooks/useAuth';
import { canManageUsers, canViewAuditLogs } from '../../utils/permissions';
import { ROLE_LABELS } from '../../utils/constants';
import { formatDate, formatDateTime } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .refine((v) => !/\s/.test(v), 'No spaces allowed')
      .refine((v) => /[A-Z]/.test(v), 'Include an uppercase letter')
      .refine((v) => /[a-z]/.test(v), 'Include a lowercase letter')
      .refine((v) => /[0-9]/.test(v), 'Include a number')
      .refine((v) => /[^A-Za-z0-9]/.test(v), 'Include a special character'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must differ from current password',
    path: ['newPassword'],
  });

export const SettingsPage = () => {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { user, employee, role } = useAuth();
  const { themeMode, themeAccent } = useSelector((state) => state.ui);
  const isAdminOrHr = canManageUsers(role);
  const isAdmin = canViewAuditLogs(role);

  const [usersPage, setUsersPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const [showPasswords, setShowPasswords] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const changePwdMutation = useMutation({
    mutationFn: (payload) => changePasswordRequest(payload),
    onSuccess: () => {
      toast.success('Password changed successfully');
      reset();
    },
    onError: (err) => toast.error(extractApiErrorMessage(err, 'Failed to change password.')),
  });

  const usersQuery = useQuery({
    queryKey: ['users', { page: usersPage }],
    queryFn: () => getUsers({ page: usersPage, limit: 10 }),
    enabled: isAdminOrHr,
  });

  const auditQuery = useQuery({
    queryKey: ['audit-logs', { page: auditPage }],
    queryFn: () => getAuditLogs({ page: auditPage, limit: 10 }),
    enabled: isAdmin,
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, isActive }) => updateUserStatus(id, isActive),
    onSuccess: () => {
      toast.success('User status updated');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['employees'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const changeRoleMutation = useMutation({
    mutationFn: ({ id, nextRole }) => updateUserRole(id, nextRole),
    onSuccess: () => {
      toast.success('User role updated');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const users = usersQuery.data?.data?.users || [];
  const usersPagination = usersQuery.data?.data?.pagination;
  const auditLogs = auditQuery.data?.data?.logs || [];
  const auditPagination = auditQuery.data?.data?.pagination;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="ph-page-title">Settings</h1>
        <p className="ph-page-subtitle">
          Manage your account security, profile details, and administrative controls
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="ph-card-section">
          <h2 className="ph-section-title">My Profile Summary</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3 border-b border-border pb-2">
              <dt className="shrink-0 text-muted">Full Name</dt>
              <dd className="truncate text-right font-medium text-ink">{formatFullName(employee || user)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-2">
              <dt className="shrink-0 text-muted">Email</dt>
              <dd className="truncate text-right font-medium text-ink">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-2">
              <dt className="shrink-0 text-muted">Role</dt>
              <dd className="truncate text-right font-medium text-ink">{ROLE_LABELS[role] || role}</dd>
            </div>
            {employee && (
              <>
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <dt className="shrink-0 text-muted">Employee Code</dt>
                  <dd className="truncate text-right font-medium text-ink">{employee.employeeCode}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <dt className="shrink-0 text-muted">Department</dt>
                  <dd className="truncate text-right font-medium text-ink">
                    {employee.departmentId?.name || '—'}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="shrink-0 text-muted">Joining Date</dt>
                  <dd className="truncate text-right font-medium text-ink">
                    {formatDate(employee.joiningDate)}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </section>

        <section className="ph-card-section">
          <h2 className="ph-section-title flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            <span>Change Password</span>
          </h2>
          <form
            onSubmit={handleSubmit((values) =>
              changePwdMutation.mutate({
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
              })
            )}
            className="mt-4 space-y-4"
          >
            <Input
              label="Current Password"
              type={showPasswords ? 'text' : 'password'}
              required
              error={errors.currentPassword?.message}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPasswords((prev) => !prev)}
                  aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                  className="text-muted hover:text-ink"
                >
                  {showPasswords ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              }
              {...register('currentPassword')}
            />
            <Input
              label="New Password"
              type={showPasswords ? 'text' : 'password'}
              required
              helperText="Min 8 chars, upper, lower, number & symbol"
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />
            <Input
              label="Confirm New Password"
              type={showPasswords ? 'text' : 'password'}
              required
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
            <Button type="submit" isLoading={changePwdMutation.isPending}>
              Update Password
            </Button>
          </form>
        </section>
        <section className="ph-card-section lg:col-span-2">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="ph-section-title flex items-center gap-2">
                <Palette className="h-4 w-4 text-primary" />
                <span>Appearance & Global Theme</span>
              </h2>
              <p className="mt-1 text-xs text-muted">
                Customize interface mode and accent color across the entire workspace
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <p className="ph-label">Color Mode</p>
              <div className="inline-flex w-full rounded-lg border border-border bg-surface-subtle p-1 sm:w-auto">
                {THEME_MODES.map((m) => {
                  const Icon = m.id === 'light' ? Sun : m.id === 'dark' ? Moon : Monitor;
                  const active = themeMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => dispatch(setThemeMode(m.id))}
                      aria-pressed={active}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium transition-colors sm:flex-initial ${
                        active
                          ? 'bg-surface text-ink shadow-sm'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="ph-label">Accent Color</p>
              <div className="flex flex-wrap items-center gap-2.5">
                {THEME_ACCENTS.map((item) => {
                  const active = themeAccent === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => dispatch(setThemeAccent(item.id))}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-primary bg-primary-light text-primary'
                          : 'border-border bg-surface text-ink hover:bg-surface-subtle'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: item.swatch }}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      {isAdminOrHr && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-ink">User Account Access Control</h2>
          </div>
          <DataTable
            columns={[
              { key: 'email', label: 'Email' },
              {
                key: 'role',
                label: 'Role',
                render: (row) =>
                  isAdmin && String(row._id) !== String(user?._id) ? (
                    <Select
                      size="sm"
                      placeholder=""
                      containerClassName="w-32"
                      value={row.role}
                      disabled={changeRoleMutation.isPending}
                      onChange={(e) =>
                        changeRoleMutation.mutate({
                          id: row._id,
                          nextRole: e.target.value,
                        })
                      }
                      aria-label={`Change role for ${row.email}`}
                      options={[
                        { value: 'employee', label: 'Employee' },
                        { value: 'manager', label: 'Manager' },
                        { value: 'hr', label: 'HR' },
                        { value: 'admin', label: 'Admin' },
                      ]}
                    />
                  ) : (
                    <span>{ROLE_LABELS[row.role] || row.role}</span>
                  ),
              },
              {
                key: 'status',
                label: 'Account Status',
                render: (row) => (
                  <StatusBadge
                    status={row.isActive ? 'active' : 'inactive'}
                    label={row.isActive ? 'Active' : 'Deactivated'}
                  />
                ),
              },
              {
                key: 'actions',
                label: 'Actions',
                headerClassName: 'text-right',
                cellClassName: 'text-right',
                render: (row) =>
                  String(row._id) === String(user?._id) ? (
                    <span className="text-xs text-muted">Current session</span>
                  ) : !isAdmin && row.role === 'admin' ? (
                    <span className="text-xs text-muted">Admin protected</span>
                  ) : (
                    <Button
                      size="sm"
                      variant={row.isActive ? 'secondary' : 'primary'}
                      disabled={toggleStatusMutation.isPending}
                      onClick={() =>
                        toggleStatusMutation.mutate({
                          id: row._id,
                          isActive: !row.isActive,
                        })
                      }
                    >
                      {row.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  ),
              },
            ]}
            data={users}
            isLoading={usersQuery.isLoading}
            isError={usersQuery.isError}
            errorMessage={extractApiErrorMessage(usersQuery.error)}
            onRetry={usersQuery.refetch}
            pagination={usersPagination}
            onPageChange={setUsersPage}
          />
        </section>
      )}

      {isAdmin && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold text-ink">Security Audit Logs</h2>
          </div>
          <DataTable
            columns={[
              {
                key: 'action',
                label: 'Event',
                render: (row) => (
                  <span className="font-mono text-xs font-semibold text-ink">
                    {row.action}
                  </span>
                ),
              },
              {
                key: 'actor',
                label: 'Actor',
                render: (row) => row.actorId?.email || 'Anonymous / System',
              },
              {
                key: 'targetType',
                label: 'Target',
                render: (row) => row.targetType || '—',
              },
              {
                key: 'createdAt',
                label: 'Timestamp',
                render: (row) => formatDateTime(row.createdAt),
              },
            ]}
            data={auditLogs}
            isLoading={auditQuery.isLoading}
            isError={auditQuery.isError}
            errorMessage={extractApiErrorMessage(auditQuery.error)}
            onRetry={auditQuery.refetch}
            pagination={auditPagination}
            onPageChange={setAuditPage}
          />
        </section>
      )}
    </div>
  );
};

export default SettingsPage;
