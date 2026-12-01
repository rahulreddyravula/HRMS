import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import DepartmentChart from '../../components/charts/DepartmentChart';
import AttendanceChart from '../../components/charts/AttendanceChart';
import {
  getAttendanceReport,
  getEmployeesReport,
  getLeavesReport,
} from './reportsApi';
import { getDepartments } from '../departments/departmentApi';
import { useAuth } from '../../hooks/useAuth';
import { canViewEmployeesReport } from '../../utils/permissions';
import {
  EMPLOYMENT_STATUS_OPTIONS,
  LEAVE_STATUS_OPTIONS,
  LEAVE_TYPE_OPTIONS,
} from '../../utils/constants';
import {
  downloadCsv,
  extractApiErrorMessage,
  formatStatusLabel,
  formatWorkingMinutes,
} from '../../utils/formatters';

export const ReportsPage = () => {
  const { role } = useAuth();
  const canViewEmpReport = canViewEmployeesReport(role);

  const [activeTab, setActiveTab] = useState('attendance');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [leaveStatus, setLeaveStatus] = useState('');
  const [leaveType, setLeaveType] = useState('');

  const { data: deptRes } = useQuery({
    queryKey: ['departments', 'report-filters'],
    queryFn: () => getDepartments({ page: 1, limit: 100 }),
  });

  const attendanceQuery = useQuery({
    queryKey: ['reports', 'attendance', { startDate, endDate, departmentId }],
    queryFn: () =>
      getAttendanceReport({
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
        ...(departmentId ? { departmentId } : {}),
      }),
    enabled: activeTab === 'attendance',
  });

  const employeesQuery = useQuery({
    queryKey: ['reports', 'employees', { departmentId, employmentStatus }],
    queryFn: () =>
      getEmployeesReport({
        ...(departmentId ? { departmentId } : {}),
        ...(employmentStatus ? { employmentStatus } : {}),
      }),
    enabled: canViewEmpReport && activeTab === 'employees',
  });

  const leavesQuery = useQuery({
    queryKey: [
      'reports',
      'leaves',
      { startDate, endDate, departmentId, leaveStatus, leaveType },
    ],
    queryFn: () =>
      getLeavesReport({
        ...(startDate ? { startDate } : {}),
        ...(endDate ? { endDate } : {}),
        ...(departmentId ? { departmentId } : {}),
        ...(leaveStatus ? { status: leaveStatus } : {}),
        ...(leaveType ? { leaveType } : {}),
      }),
    enabled: activeTab === 'leaves',
  });

  const departmentOptions = (deptRes?.data?.departments || []).map((d) => ({
    value: d._id,
    label: d.name,
  }));

  const attReport = attendanceQuery.data?.data || {};
  const attStatusChart = (attReport.statusSummary || []).map((s) => ({
    name: formatStatusLabel(s._id),
    count: s.count,
  }));

  const empReport = employeesQuery.data?.data || {};
  const empDeptChart = (empReport.byDepartment || []).map((d) => ({
    name: d.departmentName,
    value: d.count,
  }));

  const leaveReport = leavesQuery.data?.data || {};

  const handleExportCsv = () => {
    if (activeTab === 'attendance') {
      const rows = (attReport.employeeSummary || []).map((r) => [
        r.employeeCode,
        r.name,
        r.departmentName || '',
        r.designation || '',
        r.totalDaysLogged,
        r.presentDays,
        r.lateDays,
        r.halfDays,
        r.totalWorkingMinutes,
        r.averageWorkingMinutes,
      ]);
      if (rows.length === 0) {
        toast.info('No attendance rows available to export.');
        return;
      }
      downloadCsv(
        'peoplehub-attendance-report.csv',
        [
          'Employee Code',
          'Name',
          'Department',
          'Designation',
          'Days Logged',
          'Present',
          'Late',
          'Half Day',
          'Total Minutes',
          'Avg Minutes',
        ],
        rows
      );
    } else if (activeTab === 'employees') {
      const rows = (empReport.byDepartment || []).map((d) => [d.departmentName, d.count]);
      if (rows.length === 0) {
        toast.info('No department rows available to export.');
        return;
      }
      downloadCsv('peoplehub-department-distribution.csv', ['Department', 'Employees'], rows);
    } else if (activeTab === 'leaves') {
      const rows = (leaveReport.byEmployee || []).map((e) => [
        e.employeeCode,
        e.name,
        e.requestCount,
        e.totalDaysRequested,
        e.approvedDays,
      ]);
      if (rows.length === 0) {
        toast.info('No leave rows available to export.');
        return;
      }
      downloadCsv(
        'peoplehub-leaves-report.csv',
        ['Employee Code', 'Name', 'Requests', 'Total Days Requested', 'Approved Days'],
        rows
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="ph-page-title">Reports & Analytics</h1>
          <p className="ph-page-subtitle">
            Real-time MongoDB aggregation reports across attendance, workforce, and leaves
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={handleExportCsv}
          leftIcon={<Download className="h-4 w-4" />}
        >
          Export CSV
        </Button>
      </div>

      <div className="ph-card flex flex-wrap items-center gap-2 p-2">
        <button
          type="button"
          onClick={() => setActiveTab('attendance')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'attendance'
              ? 'bg-primary text-white'
              : 'text-muted hover:bg-surface-subtle hover:text-ink'
          }`}
        >
          Attendance Report
        </button>
        {canViewEmpReport && (
          <button
            type="button"
            onClick={() => setActiveTab('employees')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'employees'
                ? 'bg-primary text-white'
                : 'text-muted hover:bg-surface-subtle hover:text-ink'
            }`}
          >
            Employee Distribution
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('leaves')}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'leaves'
              ? 'bg-primary text-white'
              : 'text-muted hover:bg-surface-subtle hover:text-ink'
          }`}
        >
          Leave Report
        </button>
      </div>

      <div className="ph-filter-bar grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {activeTab !== 'employees' && (
          <>
            <Input
              label="Start Date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <Input
              label="End Date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </>
        )}
        <Select
          label="Department"
          value={departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          options={departmentOptions}
          placeholder="All Departments"
        />
        {activeTab === 'employees' && (
          <Select
            label="Employment Status"
            value={employmentStatus}
            onChange={(e) => setEmploymentStatus(e.target.value)}
            options={EMPLOYMENT_STATUS_OPTIONS}
            placeholder="All Statuses"
          />
        )}
        {activeTab === 'leaves' && (
          <>
            <Select
              label="Leave Status"
              value={leaveStatus}
              onChange={(e) => setLeaveStatus(e.target.value)}
              options={LEAVE_STATUS_OPTIONS}
              placeholder="All Statuses"
            />
            <Select
              label="Leave Type"
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              options={LEAVE_TYPE_OPTIONS}
              placeholder="All Types"
            />
          </>
        )}
      </div>

      {activeTab === 'attendance' && (
        <div className="space-y-6">
          <AttendanceChart
            data={attStatusChart}
            title="Attendance Status Summary"
            subtitle={
              attReport.period
                ? `Period: ${attReport.period.startDate || '—'} to ${
                    attReport.period.endDate || '—'
                  }`
                : ''
            }
          />
          <DataTable
            columns={[
              {
                key: 'name',
                label: 'Employee',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-ink">{r.name}</p>
                    <p className="text-xs text-muted">
                      {r.employeeCode} • {r.departmentName || '—'}
                    </p>
                  </div>
                ),
              },
              { key: 'totalDaysLogged', label: 'Days Logged' },
              { key: 'presentDays', label: 'Present' },
              { key: 'lateDays', label: 'Late' },
              { key: 'halfDays', label: 'Half Days' },
              {
                key: 'avgMinutes',
                label: 'Avg Hours / Day',
                render: (r) => formatWorkingMinutes(r.averageWorkingMinutes),
              },
            ]}
            data={attReport.employeeSummary || []}
            rowKey={(r) => r.employeeId}
            isLoading={attendanceQuery.isLoading}
            isError={attendanceQuery.isError}
            errorMessage={extractApiErrorMessage(attendanceQuery.error)}
            onRetry={attendanceQuery.refetch}
          />
        </div>
      )}

      {activeTab === 'employees' && canViewEmpReport && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <DepartmentChart
              data={empDeptChart}
              title="Department-wise Employee Count"
              subtitle={`Total matched employees: ${empReport.totalCount ?? 0}`}
            />
            <div className="ph-card-padded">
              <h3 className="ph-section-title">Headcount by Status</h3>
              <ul className="mt-4 divide-y divide-border">
                {(empReport.byStatus || []).map((item) => (
                  <li
                    key={item._id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <span className="font-medium text-ink">
                      {formatStatusLabel(item._id)}
                    </span>
                    <span className="font-semibold text-primary">{item.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <DataTable
            columns={[
              { key: 'departmentName', label: 'Department' },
              { key: 'count', label: 'Employees' },
            ]}
            data={empReport.byDepartment || []}
            rowKey={(r) => r.departmentName}
            isLoading={employeesQuery.isLoading}
            isError={employeesQuery.isError}
            errorMessage={extractApiErrorMessage(employeesQuery.error)}
            onRetry={employeesQuery.refetch}
          />
        </div>
      )}

      {activeTab === 'leaves' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="ph-card-padded">
              <h3 className="ph-section-title">Leave Requests by Type</h3>
              <ul className="mt-3 divide-y divide-border text-sm">
                {(leaveReport.byType || []).map((t) => (
                  <li key={t._id} className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-ink">{t._id}</span>
                    <span className="text-muted">
                      {t.count} request(s) • {t.totalDays} day(s)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="ph-card-padded">
              <h3 className="ph-section-title">Leave Requests by Status</h3>
              <ul className="mt-3 divide-y divide-border text-sm">
                {(leaveReport.byStatus || []).map((s) => (
                  <li key={s._id} className="flex items-center justify-between py-2.5">
                    <span className="font-medium text-ink">
                      {formatStatusLabel(s._id)}
                    </span>
                    <span className="text-muted">
                      {s.count} request(s) • {s.totalDays} day(s)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <DataTable
            columns={[
              {
                key: 'name',
                label: 'Employee',
                render: (r) => (
                  <div>
                    <p className="font-semibold text-ink">{r.name}</p>
                    <p className="text-xs text-muted">{r.employeeCode}</p>
                  </div>
                ),
              },
              { key: 'requestCount', label: 'Total Requests' },
              { key: 'totalDaysRequested', label: 'Days Requested' },
              { key: 'approvedDays', label: 'Approved Days' },
            ]}
            data={leaveReport.byEmployee || []}
            rowKey={(r) => r.employeeId}
            isLoading={leavesQuery.isLoading}
            isError={leavesQuery.isError}
            errorMessage={extractApiErrorMessage(leavesQuery.error)}
            onRetry={leavesQuery.refetch}
          />
        </div>
      )}
    </div>
  );
};

export default ReportsPage;
