import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, MapPin, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import {
  correctAttendance,
  getAllAttendance,
  getAttendancePolicy,
  updateAttendancePolicy,
} from './attendanceApi';
import { getDepartments } from '../departments/departmentApi';
import { getEmployees } from '../employees/employeeApi';
import { useAuth } from '../../hooks/useAuth';
import { canCorrectAttendance } from '../../utils/permissions';
import { ATTENDANCE_STATUS_OPTIONS } from '../../utils/constants';
import { formatDateKeyDisplay, formatTimeOnly } from '../../utils/dateUtils';
import {
  extractApiErrorMessage,
  formatFullName,
  formatWorkingMinutes,
} from '../../utils/formatters';

const toLocalDateTimeInput = (isoValue) => {
  if (!isoValue) return '';
  const d = new Date(isoValue);
  if (Number.isNaN(d.getTime())) return '';
  const offsetMs = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offsetMs).toISOString().slice(0, 16);
};

const correctionSchema = z
  .object({
    checkIn: z.string().min(1, 'Check-in time is required'),
    checkOut: z.string().optional(),
    status: z.enum(['present', 'late', 'half_day', 'absent', 'on_leave']),
    notes: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) => {
      if (!data.checkOut) return true;
      return new Date(data.checkOut).getTime() > new Date(data.checkIn).getTime();
    },
    {
      message: 'Check-out time must be later than check-in time',
      path: ['checkOut'],
    }
  );

export const AttendanceManagement = () => {
  const queryClient = useQueryClient();
  const { role } = useAuth();
  const canCorrect = canCorrectAttendance(role);

  const [page, setPage] = useState(1);
  const [dateKey, setDateKey] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [status, setStatus] = useState('');
  const [editingRecord, setEditingRecord] = useState(null);
  const [policyModalOpen, setPolicyModalOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    geofenceEnabled: false,
    officeLatitude: '0',
    officeLongitude: '0',
    radiusMeters: '500',
    ipAllowlistText: '',
    standardDailyMinutes: '480',
  });

  const policyQuery = useQuery({
    queryKey: ['attendance', 'policy'],
    queryFn: getAttendancePolicy,
    enabled: canCorrect,
  });

  const policyMutation = useMutation({
    mutationFn: updateAttendancePolicy,
    onSuccess: () => {
      toast.success('Attendance geofence & IP policy updated.');
      setPolicyModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['attendance', 'policy'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const { data: deptRes } = useQuery({
    queryKey: ['departments', 'attendance-filter'],
    queryFn: () => getDepartments({ page: 1, limit: 100 }),
  });

  const { data: empRes } = useQuery({
    queryKey: ['employees', 'attendance-filter'],
    queryFn: () => getEmployees({ page: 1, limit: 100 }),
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [
      'attendance',
      'all',
      { page, dateKey, departmentId, employeeId, status },
    ],
    queryFn: () =>
      getAllAttendance({
        page,
        limit: 10,
        ...(dateKey ? { dateKey } : {}),
        ...(departmentId ? { departmentId } : {}),
        ...(employeeId ? { employeeId } : {}),
        ...(status ? { status } : {}),
      }),
  });

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(correctionSchema),
    defaultValues: { checkIn: '', checkOut: '', status: 'present', notes: '' },
  });

  const openCorrectionModal = (record) => {
    setEditingRecord(record);
    reset({
      checkIn: toLocalDateTimeInput(record.checkIn),
      checkOut: toLocalDateTimeInput(record.checkOut),
      status: record.status || 'present',
      notes: record.notes || '',
    });
  };

  const correctionMutation = useMutation({
    mutationFn: ({ id, payload }) => correctAttendance(id, payload),
    onSuccess: () => {
      toast.success('Attendance record updated');
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setEditingRecord(null);
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Failed to update attendance record.'));
    },
  });

  const records = data?.data?.records || [];
  const pagination = data?.data?.pagination;

  const departmentOptions = (deptRes?.data?.departments || []).map((d) => ({
    value: d._id,
    label: d.name,
  }));

  const employeeOptions = (empRes?.data?.employees || []).map((emp) => ({
    value: emp._id,
    label: `${formatFullName(emp)} (${emp.employeeCode})`,
  }));

  const columns = [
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
    {
      key: 'dateKey',
      label: 'Date',
      render: (row) => formatDateKeyDisplay(row.dateKey),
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
      key: 'hours',
      label: 'Working Hours',
      render: (row) => formatWorkingMinutes(row.totalWorkingMinutes),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    ...(canCorrect
      ? [
          {
            key: 'actions',
            label: 'Actions',
            headerClassName: 'text-right',
            cellClassName: 'text-right',
            render: (row) => (
              <button
                type="button"
                onClick={() => openCorrectionModal(row)}
                aria-label="Correct attendance"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-primary hover:bg-primary-light"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Adjust</span>
              </button>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="ph-page-title">
            Attendance Management
          </h1>
          <p className="ph-page-subtitle">
            Monitor daily check-ins, working hours, and attendance logs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canCorrect && (
            <Button
              variant="secondary"
              leftIcon={<MapPin className="h-4 w-4" />}
              onClick={() => {
                const p = policyQuery.data?.data?.policy || {};
                setPolicyForm({
                  geofenceEnabled: Boolean(p.geofenceEnabled),
                  officeLatitude: String(p.officeLatitude ?? 0),
                  officeLongitude: String(p.officeLongitude ?? 0),
                  radiusMeters: String(p.radiusMeters ?? 500),
                  ipAllowlistText: (p.ipAllowlist || []).join(', '),
                  standardDailyMinutes: String(p.standardDailyMinutes ?? 480),
                });
                setPolicyModalOpen(true);
              }}
            >
              Geofence & IP Policy
            </Button>
          )}
          <Link to="/attendance/my">
            <Button variant="secondary" leftIcon={<Clock className="h-4 w-4" />}>
              My Attendance & Check-In
            </Button>
          </Link>
        </div>
      </div>

      <div className="ph-filter-bar grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          type="date"
          value={dateKey}
          onChange={(e) => {
            setDateKey(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by date"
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
          value={employeeId}
          onChange={(e) => {
            setEmployeeId(e.target.value);
            setPage(1);
          }}
          options={employeeOptions}
          placeholder="All Employees"
          aria-label="Filter by employee"
        />
        <Select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          options={ATTENDANCE_STATUS_OPTIONS}
          placeholder="All Statuses"
          aria-label="Filter by status"
        />
      </div>

      <DataTable
        columns={columns}
        data={records}
        isLoading={isLoading}
        isError={isError}
        errorMessage={extractApiErrorMessage(error, 'Failed to load attendance logs.')}
        onRetry={refetch}
        pagination={pagination}
        onPageChange={setPage}
        emptyTitle="No attendance records found"
        emptyDescription="No attendance logs match your current filters."
      />

      <Modal
        isOpen={Boolean(editingRecord)}
        onClose={() => setEditingRecord(null)}
        title="Authorized Attendance Correction"
        description={
          editingRecord
            ? `${formatFullName(editingRecord.employeeId)} • ${formatDateKeyDisplay(
                editingRecord.dateKey
              )}`
            : ''
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setEditingRecord(null)}
              disabled={correctionMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="attendance-correction-form"
              isLoading={correctionMutation.isPending}
            >
              Save Correction
            </Button>
          </>
        }
      >
        <form
          id="attendance-correction-form"
          onSubmit={handleSubmit((values) =>
            correctionMutation.mutate({
              id: editingRecord._id,
              payload: {
                checkIn: new Date(values.checkIn).toISOString(),
                checkOut: values.checkOut
                  ? new Date(values.checkOut).toISOString()
                  : null,
                status: values.status,
                notes: values.notes || '',
              },
            })
          )}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Check-In Time"
              type="datetime-local"
              required
              error={errors.checkIn?.message}
              {...register('checkIn')}
            />
            <Input
              label="Check-Out Time"
              type="datetime-local"
              error={errors.checkOut?.message}
              {...register('checkOut')}
            />
          </div>

          <Controller
            name="status"
            control={control}
            render={({ field }) => (
              <Select
                label="Attendance Status"
                required
                options={ATTENDANCE_STATUS_OPTIONS}
                placeholder=""
                error={errors.status?.message}
                value={field.value ?? 'present'}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          <div>
            <label className="ph-label">
              Correction Notes
            </label>
            <textarea
              rows={3}
              className="ph-textarea"
              {...register('notes')}
            />
            {errors.notes?.message && (
              <p className="mt-1 text-xs font-medium text-danger">{errors.notes.message}</p>
            )}
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={policyModalOpen}
        onClose={() => setPolicyModalOpen(false)}
        title="Geofence & IP Attendance Policy"
        description="Configure office GPS boundaries, IP allowlisting, and standard shift daily minutes."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const ipAllowlist = policyForm.ipAllowlistText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);
            policyMutation.mutate({
              geofenceEnabled: policyForm.geofenceEnabled,
              officeLatitude: Number(policyForm.officeLatitude) || 0,
              officeLongitude: Number(policyForm.officeLongitude) || 0,
              radiusMeters: Number(policyForm.radiusMeters) || 500,
              ipAllowlist,
              standardDailyMinutes: Number(policyForm.standardDailyMinutes) || 480,
            });
          }}
          className="space-y-4"
        >
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
            <input
              type="checkbox"
              checked={policyForm.geofenceEnabled}
              onChange={(e) =>
                setPolicyForm((p) => ({ ...p, geofenceEnabled: e.target.checked }))
              }
              className="h-4 w-4 rounded border-border text-primary"
            />
            <span>Enforce GPS Geofence on Employee Check-In</span>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Office Latitude"
              type="number"
              step="any"
              value={policyForm.officeLatitude}
              onChange={(e) =>
                setPolicyForm((p) => ({ ...p, officeLatitude: e.target.value }))
              }
            />
            <Input
              label="Office Longitude"
              type="number"
              step="any"
              value={policyForm.officeLongitude}
              onChange={(e) =>
                setPolicyForm((p) => ({ ...p, officeLongitude: e.target.value }))
              }
            />
            <Input
              label="Radius (meters)"
              type="number"
              min="50"
              max="50000"
              value={policyForm.radiusMeters}
              onChange={(e) =>
                setPolicyForm((p) => ({ ...p, radiusMeters: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Standard Work Minutes / Day"
              type="number"
              min="60"
              max="960"
              value={policyForm.standardDailyMinutes}
              onChange={(e) =>
                setPolicyForm((p) => ({ ...p, standardDailyMinutes: e.target.value }))
              }
            />
            <Input
              label="Allowed Office IPs (comma-separated)"
              value={policyForm.ipAllowlistText}
              onChange={(e) =>
                setPolicyForm((p) => ({ ...p, ipAllowlistText: e.target.value }))
              }
              placeholder="203.0.113.10, 198.51.100.5"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setPolicyModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={policyMutation.isPending}>
              Save Policy
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AttendanceManagement;
