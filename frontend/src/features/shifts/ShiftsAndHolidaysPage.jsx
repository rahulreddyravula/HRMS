import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Clock, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Select from '../../components/common/Select';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import { canManageEmployees, canReviewLeaves } from '../../utils/permissions';
import { formatDateKeyDisplay } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';
import { getEmployees } from '../employees/employeeApi';
import {
  assignShiftEmployees,
  createHoliday,
  createShift,
  deleteHoliday,
  getHolidays,
  getShifts,
} from './shiftsApi';

export const ShiftsAndHolidaysPage = () => {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const isHrOrAdmin = canManageEmployees(role);
  const canManageShifts = canReviewLeaves(role);

  const [activeTab, setActiveTab] = useState('holidays');
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [assignShiftTarget, setAssignShiftTarget] = useState(null);
  const [selectedEmpIds, setSelectedEmpIds] = useState([]);

  const [holidayForm, setHolidayForm] = useState({
    name: '',
    dateKey: '',
    type: 'public',
    description: '',
  });

  const [shiftForm, setShiftForm] = useState({
    name: '',
    startTime: '09:00',
    endTime: '18:00',
    graceMinutes: '15',
  });

  const holidaysQuery = useQuery({
    queryKey: ['shifts', 'holidays'],
    queryFn: () => getHolidays(),
  });

  const shiftsQuery = useQuery({
    queryKey: ['shifts', 'list'],
    queryFn: getShifts,
    enabled: activeTab === 'shifts',
  });

  const employeesQuery = useQuery({
    queryKey: ['employees', 'shift-assign'],
    queryFn: () => getEmployees({ page: 1, limit: 100 }),
    enabled: canManageShifts && Boolean(assignShiftTarget),
  });

  const createHolidayMutation = useMutation({
    mutationFn: createHoliday,
    onSuccess: () => {
      toast.success('Holiday added to calendar.');
      setHolidayModalOpen(false);
      setHolidayForm({ name: '', dateKey: '', type: 'public', description: '' });
      queryClient.invalidateQueries({ queryKey: ['shifts', 'holidays'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const deleteHolidayMutation = useMutation({
    mutationFn: deleteHoliday,
    onSuccess: () => {
      toast.success('Holiday removed.');
      queryClient.invalidateQueries({ queryKey: ['shifts', 'holidays'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createShiftMutation = useMutation({
    mutationFn: createShift,
    onSuccess: () => {
      toast.success('Shift schedule created.');
      setShiftModalOpen(false);
      setShiftForm({ name: '', startTime: '09:00', endTime: '18:00', graceMinutes: '15' });
      queryClient.invalidateQueries({ queryKey: ['shifts', 'list'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const assignMutation = useMutation({
    mutationFn: ({ id, empIds }) => assignShiftEmployees(id, empIds),
    onSuccess: () => {
      toast.success('Shift roster updated.');
      setAssignShiftTarget(null);
      queryClient.invalidateQueries({ queryKey: ['shifts', 'list'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const holidayColumns = [
    {
      key: 'dateKey',
      label: 'Date',
      render: (row) => (
        <span className="font-semibold text-ink">{formatDateKeyDisplay(row.dateKey)}</span>
      ),
    },
    { key: 'name', label: 'Holiday Name' },
    {
      key: 'type',
      label: 'Type',
      render: (row) => <StatusBadge status={row.type} />,
    },
    { key: 'description', label: 'Notes', render: (row) => row.description || '—' },
    ...(isHrOrAdmin
      ? [
          {
            key: 'actions',
            label: 'Action',
            render: (row) => (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => deleteHolidayMutation.mutate(row._id)}
              >
                <Trash2 className="h-4 w-4 text-danger" />
              </Button>
            ),
          },
        ]
      : []),
  ];

  const shifts = shiftsQuery.data?.data?.shifts || [];
  const allEmployees = employeesQuery.data?.data?.employees || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="ph-page-title">Shifts & Holiday Calendar</h1>
          <p className="ph-page-subtitle">
            Manage company holidays, work shifts, grace periods, and employee shift rosters
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isHrOrAdmin && activeTab === 'holidays' && (
            <Button onClick={() => setHolidayModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Holiday
            </Button>
          )}
          {canManageShifts && activeTab === 'shifts' && (
            <Button onClick={() => setShiftModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Shift
            </Button>
          )}
        </div>
      </div>

      <div className="ph-tab-strip">
        <Button
          size="sm"
          variant={activeTab === 'holidays' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('holidays')}
        >
          <CalendarDays className="h-4 w-4" />
          Holiday Calendar
        </Button>
        <Button
          size="sm"
          variant={activeTab === 'shifts' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('shifts')}
        >
          <Clock className="h-4 w-4" />
          Shift Schedules
        </Button>
      </div>

      {activeTab === 'holidays' && (
        <DataTable
          columns={holidayColumns}
          data={holidaysQuery.data?.data?.holidays || []}
          isLoading={holidaysQuery.isLoading}
          isError={holidaysQuery.isError}
          errorMessage={extractApiErrorMessage(holidaysQuery.error)}
          emptyTitle="No holidays scheduled"
          emptyDescription="HR and Admin can publish public and company holidays here."
        />
      )}

      {activeTab === 'shifts' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shifts.length === 0 ? (
            <div className="ph-empty-state md:col-span-2 lg:col-span-3">
              <p className="text-sm font-medium text-ink">No shifts configured yet</p>
              <p className="mt-1 text-xs text-muted">
                Create shift templates (e.g., Day Shift, APAC, EMEA) and assign team members.
              </p>
            </div>
          ) : (
            shifts.map((shift) => (
              <div key={shift._id} className="ph-card-padded space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-ink">{shift.name}</h3>
                    <p className="text-xs text-muted">
                      {shift.startTime} – {shift.endTime} • Grace: {shift.graceMinutes}m
                    </p>
                  </div>
                  <span className="ph-badge ph-badge-info">
                    {shift.assignedEmployees?.length || 0} staff
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {(shift.workDays || []).map((day) => (
                    <span
                      key={day}
                      className="rounded bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-muted"
                    >
                      {day}
                    </span>
                  ))}
                </div>
                {canManageShifts && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setAssignShiftTarget(shift);
                      setSelectedEmpIds(
                        (shift.assignedEmployees || []).map((e) => e._id || e)
                      );
                    }}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Assign Employees
                  </Button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      <Modal
        isOpen={holidayModalOpen}
        onClose={() => setHolidayModalOpen(false)}
        title="Add Company Holiday"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createHolidayMutation.mutate(holidayForm);
          }}
          className="space-y-4"
        >
          <Input
            label="Holiday Name"
            required
            value={holidayForm.name}
            onChange={(e) => setHolidayForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. New Year's Day"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Date"
              type="date"
              required
              value={holidayForm.dateKey}
              onChange={(e) => setHolidayForm((p) => ({ ...p, dateKey: e.target.value }))}
            />
            <Select
              label="Type"
              value={holidayForm.type}
              onChange={(e) => setHolidayForm((p) => ({ ...p, type: e.target.value }))}
              options={[
                { value: 'public', label: 'Public Holiday' },
                { value: 'company', label: 'Company Holiday' },
                { value: 'optional', label: 'Optional Holiday' },
              ]}
              placeholder=""
            />
          </div>
          <Input
            label="Description"
            value={holidayForm.description}
            onChange={(e) =>
              setHolidayForm((p) => ({ ...p, description: e.target.value }))
            }
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setHolidayModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createHolidayMutation.isPending}>
              Save Holiday
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        title="Create Shift Schedule"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createShiftMutation.mutate({
              name: shiftForm.name,
              startTime: shiftForm.startTime,
              endTime: shiftForm.endTime,
              graceMinutes: Number(shiftForm.graceMinutes) || 15,
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Shift Name"
            required
            value={shiftForm.name}
            onChange={(e) => setShiftForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. Core Day Shift"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Start Time"
              type="time"
              required
              value={shiftForm.startTime}
              onChange={(e) => setShiftForm((p) => ({ ...p, startTime: e.target.value }))}
            />
            <Input
              label="End Time"
              type="time"
              required
              value={shiftForm.endTime}
              onChange={(e) => setShiftForm((p) => ({ ...p, endTime: e.target.value }))}
            />
            <Input
              label="Grace (mins)"
              type="number"
              min="0"
              max="120"
              value={shiftForm.graceMinutes}
              onChange={(e) =>
                setShiftForm((p) => ({ ...p, graceMinutes: e.target.value }))
              }
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShiftModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createShiftMutation.isPending}>
              Create Shift
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(assignShiftTarget)}
        onClose={() => setAssignShiftTarget(null)}
        title={`Assign Employees — ${assignShiftTarget?.name || ''}`}
      >
        <div className="space-y-3">
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
            {allEmployees.map((emp) => {
              const checked = selectedEmpIds.includes(emp._id);
              return (
                <label
                  key={emp._id}
                  className="flex cursor-pointer items-center gap-2.5 text-sm text-ink"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedEmpIds((prev) =>
                        checked ? prev.filter((id) => id !== emp._id) : [...prev, emp._id]
                      )
                    }
                    className="h-4 w-4 rounded border-border text-primary"
                  />
                  <span>
                    {formatFullName(emp)} ({emp.employeeCode})
                  </span>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAssignShiftTarget(null)}
            >
              Cancel
            </Button>
            <Button
              onClick={() =>
                assignMutation.mutate({
                  id: assignShiftTarget._id,
                  empIds: selectedEmpIds,
                })
              }
              isLoading={assignMutation.isPending}
            >
              Save Roster
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default ShiftsAndHolidaysPage;
