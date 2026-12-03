import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Landmark,
  Lock,
  Play,
  Receipt,
  RotateCcw,
  Settings2,
} from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import Select from '../../components/common/Select';
import StatCard from '../../components/common/StatCard';
import StatusBadge from '../../components/common/StatusBadge';
import { useAuth } from '../../hooks/useAuth';
import {
  canManagePayroll,
  canViewTeamPayroll,
} from '../../utils/permissions';
import {
  downloadCsv,
  extractApiErrorMessage,
  formatFullName,
} from '../../utils/formatters';
import {
  downloadBankPayoutCsv,
  downloadPayslipPdf,
  getMyPayslips,
  getPayslips,
  getSalaryStructures,
  lockPayrollBatch,
  rollbackPayrollBatch,
  runMonthlyPayroll,
  updatePayslipStatus,
  upsertSalaryStructure,
} from './payrollApi';

const MONTH_OPTIONS = [
  { value: '1', label: 'January' },
  { value: '2', label: 'February' },
  { value: '3', label: 'March' },
  { value: '4', label: 'April' },
  { value: '5', label: 'May' },
  { value: '6', label: 'June' },
  { value: '7', label: 'July' },
  { value: '8', label: 'August' },
  { value: '9', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
];

const formatMoney = (amount, currency = 'USD') =>
  `${currency} ${Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const PayrollPage = () => {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const isPayrollAdmin = canManagePayroll(role);
  const canViewTeam = canViewTeamPayroll(role);

  const now = new Date();
  const [activeTab, setActiveTab] = useState(canViewTeam ? 'team' : 'my');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState(String(now.getFullYear()));
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(1);

  const [runModalOpen, setRunModalOpen] = useState(false);
  const [runForm, setRunForm] = useState({
    month: String(now.getMonth() + 1),
    year: String(now.getFullYear()),
    bonus: '0',
    otherDeductions: '0',
    notes: '',
  });

  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [editingStructure, setEditingStructure] = useState(null);
  const [structureForm, setStructureForm] = useState({
    baseSalary: '',
    hra: '0',
    allowances: '0',
    pfDeduction: '0',
    taxRate: '10',
    taxMode: 'progressive',
    overtimeHourlyRate: '0',
    currency: 'USD',
    bankName: '',
    bankAccountNumber: '',
    ifscOrRoutingCode: '',
    bankAccountLast4: '',
  });

  const myPayslipsQuery = useQuery({
    queryKey: ['payroll', 'my', { page, filterMonth, filterYear }],
    queryFn: () =>
      getMyPayslips({
        page,
        limit: 10,
        ...(filterMonth ? { month: Number(filterMonth) } : {}),
        ...(filterYear ? { year: Number(filterYear) } : {}),
      }),
    enabled: activeTab === 'my',
  });

  const teamPayslipsQuery = useQuery({
    queryKey: ['payroll', 'team', { page, filterMonth, filterYear, filterStatus }],
    queryFn: () =>
      getPayslips({
        page,
        limit: 10,
        ...(filterMonth ? { month: Number(filterMonth) } : {}),
        ...(filterYear ? { year: Number(filterYear) } : {}),
        ...(filterStatus ? { status: filterStatus } : {}),
      }),
    enabled: canViewTeam && activeTab === 'team',
  });

  const structuresQuery = useQuery({
    queryKey: ['payroll', 'structures'],
    queryFn: getSalaryStructures,
    enabled: isPayrollAdmin && activeTab === 'structures',
  });

  const runMutation = useMutation({
    mutationFn: runMonthlyPayroll,
    onSuccess: (res) => {
      toast.success(`Payroll processed for ${res.data?.count || 0} employee(s).`);
      setRunModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['payroll'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err, 'Failed to run payroll.')),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => updatePayslipStatus(id, { status }),
    onSuccess: () => {
      toast.success('Payslip status updated.');
      queryClient.invalidateQueries({ queryKey: ['payroll'] });
      setSelectedPayslip(null);
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const structureMutation = useMutation({
    mutationFn: ({ employeeId, payload }) => upsertSalaryStructure(employeeId, payload),
    onSuccess: () => {
      toast.success('Salary structure saved.');
      setEditingStructure(null);
      queryClient.invalidateQueries({ queryKey: ['payroll', 'structures'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const lockMutation = useMutation({
    mutationFn: lockPayrollBatch,
    onSuccess: (res) => {
      toast.success(`Locked ${res.data?.lockedCount || 0} payslip(s).`);
      queryClient.invalidateQueries({ queryKey: ['payroll'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const rollbackMutation = useMutation({
    mutationFn: rollbackPayrollBatch,
    onSuccess: (res) => {
      toast.success(`Rolled back ${res.data?.deletedCount || 0} unpaid payslip(s).`);
      queryClient.invalidateQueries({ queryKey: ['payroll'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const openStructureModal = (row) => {
    setEditingStructure(row);
    const s = row.structure;
    setStructureForm({
      baseSalary: s ? String(s.baseSalary) : '5000',
      hra: s ? String(s.hra) : '1000',
      allowances: s ? String(s.allowances) : '500',
      pfDeduction: s ? String(s.pfDeduction) : '200',
      taxRate: s ? String(s.taxRate) : '10',
      taxMode: s?.taxMode || 'progressive',
      overtimeHourlyRate: s ? String(s.overtimeHourlyRate || 0) : '0',
      currency: s?.currency || 'USD',
      bankName: s?.bankName || '',
      bankAccountNumber: s?.bankAccountNumber || '',
      ifscOrRoutingCode: s?.ifscOrRoutingCode || '',
      bankAccountLast4: s?.bankAccountLast4 || '',
    });
  };

  const handleSaveStructure = (e) => {
    e.preventDefault();
    if (!editingStructure) return;
    structureMutation.mutate({
      employeeId: editingStructure.employee._id,
      payload: {
        baseSalary: Number(structureForm.baseSalary) || 0,
        hra: Number(structureForm.hra) || 0,
        allowances: Number(structureForm.allowances) || 0,
        pfDeduction: Number(structureForm.pfDeduction) || 0,
        taxRate: Number(structureForm.taxRate) || 0,
        taxMode: structureForm.taxMode || 'progressive',
        overtimeHourlyRate: Number(structureForm.overtimeHourlyRate) || 0,
        currency: structureForm.currency || 'USD',
        bankName: structureForm.bankName || '',
        bankAccountNumber: structureForm.bankAccountNumber || '',
        ifscOrRoutingCode: structureForm.ifscOrRoutingCode || '',
        bankAccountLast4: structureForm.bankAccountLast4 || '',
      },
    });
  };

  const activeData =
    activeTab === 'my'
      ? myPayslipsQuery.data?.data
      : teamPayslipsQuery.data?.data;
  const payslips = activeData?.payslips || [];
  const summary = teamPayslipsQuery.data?.data?.summary || {
    totalGross: 0,
    totalNet: 0,
    paidCount: 0,
  };

  const handleExportCsv = () => {
    if (payslips.length === 0) {
      toast.error('No payslips to export.');
      return;
    }
    const headers = [
      'Employee Code',
      'Employee Name',
      'Period',
      'Present Days',
      'Gross Pay',
      'Deductions',
      'Net Pay',
      'Status',
    ];
    const rows = payslips.map((p) => [
      p.employeeId?.employeeCode || '',
      formatFullName(p.employeeId),
      `${String(p.month).padStart(2, '0')}/${p.year}`,
      p.presentDays,
      p.grossPay,
      Number(p.pfDeduction || 0) +
        Number(p.taxDeduction || 0) +
        Number(p.unpaidLeaveDeduction || 0) +
        Number(p.otherDeductions || 0),
      p.netPay,
      p.status,
    ]);
    downloadCsv('payroll-payslips.csv', headers, rows);
  };

  const payslipColumns = [
    ...(activeTab === 'team'
      ? [
          {
            key: 'employee',
            label: 'Employee',
            render: (row) => (
              <div>
                <p className="font-medium text-ink">{formatFullName(row.employeeId)}</p>
                <p className="text-xs text-muted">
                  {row.employeeId?.employeeCode} • {row.employeeId?.departmentId?.name || '—'}
                </p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'period',
      label: 'Pay Period',
      render: (row) => `${String(row.month).padStart(2, '0')}/${row.year}`,
    },
    {
      key: 'attendance',
      label: 'Attendance',
      render: (row) => (
        <span className="text-xs text-muted">
          {row.presentDays}/{row.workingDays}d ({row.absentDays} absent)
        </span>
      ),
    },
    {
      key: 'grossPay',
      label: 'Gross Pay',
      render: (row) => formatMoney(row.grossPay, row.currency),
    },
    {
      key: 'netPay',
      label: 'Net Pay',
      render: (row) => (
        <span className="font-semibold text-ink">
          {formatMoney(row.netPay, row.currency)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedPayslip(row);
            }}
          >
            <Receipt className="h-3.5 w-3.5" />
            Slip
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              downloadPayslipPdf(
                row._id,
                `payslip-${row.year}-${String(row.month).padStart(2, '0')}.pdf`
              );
            }}
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </Button>
          {isPayrollAdmin && row.status !== 'paid' && (
            <Button
              size="sm"
              variant="success"
              onClick={(e) => {
                e.stopPropagation();
                statusMutation.mutate({ id: row._id, status: 'paid' });
              }}
            >
              Mark Paid
            </Button>
          )}
        </div>
      ),
    },
  ];

  const structureColumns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{formatFullName(row.employee)}</p>
          <p className="text-xs text-muted">
            {row.employee.employeeCode} • {row.employee.designation}
          </p>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      render: (row) => row.employee.departmentId?.name || '—',
    },
    {
      key: 'baseSalary',
      label: 'Base Salary',
      render: (row) =>
        row.structure
          ? formatMoney(row.structure.baseSalary, row.structure.currency)
          : 'Not configured',
    },
    {
      key: 'gross',
      label: 'Monthly Gross',
      render: (row) =>
        row.structure
          ? formatMoney(
              row.structure.baseSalary + row.structure.hra + row.structure.allowances,
              row.structure.currency
            )
          : '—',
    },
    {
      key: 'tax',
      label: 'Tax / PF',
      render: (row) =>
        row.structure
          ? `${row.structure.taxRate}% / ${formatMoney(
              row.structure.pfDeduction,
              row.structure.currency
            )}`
          : '—',
    },
    {
      key: 'actions',
      label: 'Action',
      render: (row) => (
        <Button size="sm" variant="secondary" onClick={() => openStructureModal(row)}>
          <Settings2 className="h-3.5 w-3.5" />
          {row.structure ? 'Edit' : 'Configure'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="ph-page-title">Payroll & Compensation</h1>
          <p className="ph-page-subtitle">
            Manage employee salary structures, run monthly payroll, and view payslips
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
          {(activeTab !== 'structures' || isPayrollAdmin) && (
            <div className="ph-toolbar-group">
              {activeTab !== 'structures' && (
                <Button size="sm" variant="ghost" onClick={handleExportCsv}>
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </Button>
              )}
              {isPayrollAdmin && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      downloadBankPayoutCsv({
                        month: Number(filterMonth || now.getMonth() + 1),
                        year: Number(filterYear || now.getFullYear()),
                      })
                    }
                  >
                    <Landmark className="h-3.5 w-3.5" />
                    Bank Payout
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    isLoading={lockMutation.isPending}
                    onClick={() =>
                      lockMutation.mutate({
                        month: Number(filterMonth || now.getMonth() + 1),
                        year: Number(filterYear || now.getFullYear()),
                      })
                    }
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Lock Cycle
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="hover:text-danger"
                    isLoading={rollbackMutation.isPending}
                    onClick={() =>
                      rollbackMutation.mutate({
                        month: Number(filterMonth || now.getMonth() + 1),
                        year: Number(filterYear || now.getFullYear()),
                      })
                    }
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Rollback
                  </Button>
                </>
              )}
            </div>
          )}
          {isPayrollAdmin && (
            <Button onClick={() => setRunModalOpen(true)}>
              <Play className="h-4 w-4" />
              Run Payroll
            </Button>
          )}
        </div>
      </div>

      {canViewTeam && activeTab === 'team' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard
            title="Filtered Gross Payroll"
            value={formatMoney(summary.totalGross)}
            subtitle="Total gross compensation"
            icon={Banknote}
            tone="primary"
          />
          <StatCard
            title="Filtered Net Disbursement"
            value={formatMoney(summary.totalNet)}
            subtitle="After PF, tax & unpaid leave deductions"
            icon={FileSpreadsheet}
            tone="success"
          />
          <StatCard
            title="Paid Payslips"
            value={summary.paidCount}
            subtitle="Disbursed in selected view"
            icon={CheckCircle2}
            tone="warning"
          />
        </div>
      )}

      <div className="ph-tab-strip">
        {canViewTeam && (
          <Button
            size="sm"
            variant={activeTab === 'team' ? 'primary' : 'ghost'}
            onClick={() => {
              setActiveTab('team');
              setPage(1);
            }}
          >
            <Banknote className="h-4 w-4" />
            Payroll & Team Payslips
          </Button>
        )}
        <Button
          size="sm"
          variant={activeTab === 'my' ? 'primary' : 'ghost'}
          onClick={() => {
            setActiveTab('my');
            setPage(1);
          }}
        >
          <Receipt className="h-4 w-4" />
          My Payslips
        </Button>
        {isPayrollAdmin && (
          <Button
            size="sm"
            variant={activeTab === 'structures' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('structures')}
          >
            <Settings2 className="h-4 w-4" />
            Salary Structures
          </Button>
        )}
      </div>

      {activeTab !== 'structures' ? (
        <>
          <div className="ph-filter-bar grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Month"
              value={filterMonth}
              onChange={(e) => {
                setFilterMonth(e.target.value);
                setPage(1);
              }}
              options={MONTH_OPTIONS}
              placeholder="All Months"
            />
            <Input
              label="Year"
              type="number"
              value={filterYear}
              onChange={(e) => {
                setFilterYear(e.target.value);
                setPage(1);
              }}
              placeholder="2026"
            />
            {activeTab === 'team' && (
              <Select
                label="Status"
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: 'draft', label: 'Draft' },
                  { value: 'processed', label: 'Processed' },
                  { value: 'locked', label: 'Locked' },
                  { value: 'paid', label: 'Paid' },
                ]}
                placeholder="All Statuses"
              />
            )}
          </div>

          <DataTable
            columns={payslipColumns}
            data={payslips}
            isLoading={
              activeTab === 'my' ? myPayslipsQuery.isLoading : teamPayslipsQuery.isLoading
            }
            isError={
              activeTab === 'my' ? myPayslipsQuery.isError : teamPayslipsQuery.isError
            }
            errorMessage={extractApiErrorMessage(
              activeTab === 'my' ? myPayslipsQuery.error : teamPayslipsQuery.error
            )}
            pagination={activeData?.pagination}
            onPageChange={setPage}
            emptyTitle="No payslips found"
            emptyDescription="Configure employee salary structures and run monthly payroll to generate payslips for this cycle."
            emptyAction={
              isPayrollAdmin && activeTab === 'team' ? (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setActiveTab('structures')}
                  >
                    <Settings2 className="h-4 w-4" />
                    Configure Structures
                  </Button>
                  <Button size="sm" onClick={() => setRunModalOpen(true)}>
                    <Play className="h-4 w-4" />
                    Run Monthly Payroll
                  </Button>
                </div>
              ) : null
            }
          />
        </>
      ) : (
        <DataTable
          columns={structureColumns}
          data={structuresQuery.data?.data?.structures || []}
          isLoading={structuresQuery.isLoading}
          isError={structuresQuery.isError}
          errorMessage={extractApiErrorMessage(structuresQuery.error)}
          rowKey={(row) => row.employee._id}
          emptyTitle="No active employees found"
        />
      )}

      <Modal
        isOpen={runModalOpen}
        onClose={() => setRunModalOpen(false)}
        title="Run Monthly Payroll"
        description="Calculates attendance-adjusted payslips for all active employees with a configured salary structure."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runMutation.mutate({
              month: Number(runForm.month),
              year: Number(runForm.year),
              bonus: Number(runForm.bonus) || 0,
              otherDeductions: Number(runForm.otherDeductions) || 0,
              notes: runForm.notes,
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Month"
              required
              value={runForm.month}
              onChange={(e) => setRunForm((prev) => ({ ...prev, month: e.target.value }))}
              options={MONTH_OPTIONS}
              placeholder=""
            />
            <Input
              label="Year"
              type="number"
              required
              value={runForm.year}
              onChange={(e) => setRunForm((prev) => ({ ...prev, year: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Flat Bonus"
              type="number"
              min="0"
              value={runForm.bonus}
              onChange={(e) => setRunForm((prev) => ({ ...prev, bonus: e.target.value }))}
            />
            <Input
              label="Other Deductions"
              type="number"
              min="0"
              value={runForm.otherDeductions}
              onChange={(e) =>
                setRunForm((prev) => ({ ...prev, otherDeductions: e.target.value }))
              }
            />
          </div>
          <Input
            label="Payroll Run Notes"
            value={runForm.notes}
            onChange={(e) => setRunForm((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder="e.g. Monthly cycle payout"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRunModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={runMutation.isPending}>
              Generate Payslips
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editingStructure)}
        onClose={() => setEditingStructure(null)}
        title={`Salary Structure — ${formatFullName(editingStructure?.employee)}`}
      >
        <form onSubmit={handleSaveStructure} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Base Salary"
              type="number"
              min="0"
              required
              value={structureForm.baseSalary}
              onChange={(e) =>
                setStructureForm((p) => ({ ...p, baseSalary: e.target.value }))
              }
            />
            <Input
              label="HRA"
              type="number"
              min="0"
              value={structureForm.hra}
              onChange={(e) => setStructureForm((p) => ({ ...p, hra: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Allowances"
              type="number"
              min="0"
              value={structureForm.allowances}
              onChange={(e) =>
                setStructureForm((p) => ({ ...p, allowances: e.target.value }))
              }
            />
            <Input
              label="PF Deduction"
              type="number"
              min="0"
              value={structureForm.pfDeduction}
              onChange={(e) =>
                setStructureForm((p) => ({ ...p, pfDeduction: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Tax Mode"
              value={structureForm.taxMode}
              onChange={(e) => setStructureForm((p) => ({ ...p, taxMode: e.target.value }))}
              options={[
                { value: 'progressive', label: 'Progressive Brackets' },
                { value: 'flat', label: 'Flat % Rate' },
              ]}
              placeholder=""
            />
            <Input
              label="Flat Tax Rate (%)"
              type="number"
              min="0"
              max="60"
              value={structureForm.taxRate}
              onChange={(e) => setStructureForm((p) => ({ ...p, taxRate: e.target.value }))}
            />
            <Input
              label="OT Rate / hr (0=1.5x)"
              type="number"
              min="0"
              value={structureForm.overtimeHourlyRate}
              onChange={(e) =>
                setStructureForm((p) => ({ ...p, overtimeHourlyRate: e.target.value }))
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Bank Name"
              value={structureForm.bankName}
              onChange={(e) => setStructureForm((p) => ({ ...p, bankName: e.target.value }))}
              placeholder="Chase / HDFC"
            />
            <Input
              label="IFSC / Routing Code"
              value={structureForm.ifscOrRoutingCode}
              onChange={(e) =>
                setStructureForm((p) => ({
                  ...p,
                  ifscOrRoutingCode: e.target.value.toUpperCase(),
                }))
              }
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Account Number"
              value={structureForm.bankAccountNumber}
              onChange={(e) =>
                setStructureForm((p) => ({ ...p, bankAccountNumber: e.target.value }))
              }
            />
            <Input
              label="Currency"
              value={structureForm.currency}
              onChange={(e) =>
                setStructureForm((p) => ({ ...p, currency: e.target.value.toUpperCase() }))
              }
            />
            <Input
              label="Bank Last 4"
              maxLength={4}
              value={structureForm.bankAccountLast4}
              onChange={(e) =>
                setStructureForm((p) => ({ ...p, bankAccountLast4: e.target.value }))
              }
              placeholder="1234"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditingStructure(null)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={structureMutation.isPending}>
              Save Structure
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(selectedPayslip)}
        onClose={() => setSelectedPayslip(null)}
        title="Payslip Breakdown"
        description={
          selectedPayslip
            ? `${formatFullName(selectedPayslip.employeeId)} • ${String(
                selectedPayslip.month
              ).padStart(2, '0')}/${selectedPayslip.year}`
            : ''
        }
      >
        {selectedPayslip && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-surface-subtle p-3">
              <div>
                <p className="text-xs text-muted">Working / Present Days</p>
                <p className="font-semibold text-ink">
                  {selectedPayslip.presentDays} / {selectedPayslip.workingDays}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted">Pro-Rata / Overtime</p>
                <p className="font-semibold text-ink">
                  {Math.round((selectedPayslip.prorationFactor ?? 1) * 100)}% •{' '}
                  {selectedPayslip.overtimeMinutes || 0}m OT
                </p>
              </div>
            </div>

            <div className="space-y-2 border-b border-border pb-3">
              <p className="font-semibold text-ink">Earnings</p>
              <div className="flex justify-between">
                <span className="text-muted">Base Salary</span>
                <span>{formatMoney(selectedPayslip.baseSalary, selectedPayslip.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">HRA</span>
                <span>{formatMoney(selectedPayslip.hra, selectedPayslip.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Allowances</span>
                <span>{formatMoney(selectedPayslip.allowances, selectedPayslip.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">
                  Overtime Pay ({selectedPayslip.overtimeMinutes || 0} mins)
                </span>
                <span>{formatMoney(selectedPayslip.overtimePay, selectedPayslip.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Bonus</span>
                <span>{formatMoney(selectedPayslip.bonus, selectedPayslip.currency)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Gross Pay</span>
                <span>{formatMoney(selectedPayslip.grossPay, selectedPayslip.currency)}</span>
              </div>
            </div>

            <div className="space-y-2 border-b border-border pb-3">
              <p className="font-semibold text-ink">Deductions</p>
              <div className="flex justify-between">
                <span className="text-muted">PF Deduction</span>
                <span>{formatMoney(selectedPayslip.pfDeduction, selectedPayslip.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Income Tax</span>
                <span>{formatMoney(selectedPayslip.taxDeduction, selectedPayslip.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Unpaid Leave / Absence</span>
                <span>
                  {formatMoney(selectedPayslip.unpaidLeaveDeduction, selectedPayslip.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Other Deductions</span>
                <span>
                  {formatMoney(selectedPayslip.otherDeductions, selectedPayslip.currency)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-primary-light p-3">
              <span className="font-semibold text-primary">Net Pay</span>
              <span className="text-lg font-bold text-primary">
                {formatMoney(selectedPayslip.netPay, selectedPayslip.currency)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default PayrollPage;
