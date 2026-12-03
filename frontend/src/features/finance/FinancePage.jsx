import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BookOpen,
  Building,
  CircleDollarSign,
  CreditCard,
  Download,
  FileText,
  Landmark,
  PieChart,
  Plus,
  Receipt,
  RefreshCw,
  Wallet,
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
  canManageFinance,
  canReviewExpenses,
} from '../../utils/permissions';
import { formatDate, getTodayInputDate } from '../../utils/dateUtils';
import { downloadCsv, extractApiErrorMessage, formatFullName } from '../../utils/formatters';
import { getDepartments } from '../departments/departmentApi';
import {
  createExpense,
  createInvoice,
  createInvoicePaymentLink,
  createJournalEntry,
  createVendorBill,
  downloadInvoicePdf,
  getBankTransactions,
  getBudgets,
  getExpenses,
  getFinancialSummary,
  getInvoices,
  getLedgerStatements,
  getMyExpenses,
  getTaxSummary,
  getVendorBills,
  importBankCsv,
  processRecurringInvoices,
  reconcileBankTx,
  recordInvoicePayment,
  updateExpenseStatus,
  updateInvoiceStatus,
  updateVendorBillStatus,
  upsertBudget,
} from './financeApi';

const formatCurrency = (val, currency = 'USD') =>
  `${currency} ${Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const FinancePage = () => {
  const { role } = useAuth();
  const queryClient = useQueryClient();
  const isFinanceAdmin = canManageFinance(role);
  const canApproveExp = canReviewExpenses(role);

  const currentYear = new Date().getFullYear();
  const [activeTab, setActiveTab] = useState(
    isFinanceAdmin ? 'overview' : canApproveExp ? 'team-expenses' : 'my-expenses'
  );
  const [fiscalYear, setFiscalYear] = useState(String(currentYear));

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [journalModalOpen, setJournalModalOpen] = useState(false);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [paymentModalData, setPaymentModalData] = useState(null);
  const [paymentGateway, setPaymentGateway] = useState('stripe');
  const [paymentRefInput, setPaymentRefInput] = useState('CH_LIVE_9042');
  const [bankCsvText, setBankCsvText] = useState(
    'Date,Description,Amount,Reference\n2026-11-28,Northstar Logistics Settlement,30800,INV-2026-0001\n2026-11-29,Production Monitoring & APM Suite,-1250,REC-ENG-101'
  );
  const [billForm, setBillForm] = useState({
    vendorName: '',
    vendorEmail: '',
    category: 'cloud',
    issueDate: getTodayInputDate(),
    dueDate: getTodayInputDate(),
    subtotal: '',
    taxRate: '10',
    notes: '',
  });
  const [journalForm, setJournalForm] = useState({
    entryDate: getTodayInputDate(),
    description: '',
    debitAccountId: '',
    creditAccountId: '',
    amount: '',
  });

  const [expenseForm, setExpenseForm] = useState({
    title: '',
    category: 'software',
    amount: '',
    expenseDate: getTodayInputDate(),
    description: '',
    receiptRef: '',
  });

  const [budgetForm, setBudgetForm] = useState({
    departmentId: '',
    fiscalYear: String(currentYear),
    quarter: 'ANNUAL',
    allocatedAmount: '',
    notes: '',
  });

  const [invoiceForm, setInvoiceForm] = useState({
    clientName: '',
    clientEmail: '',
    issueDate: getTodayInputDate(),
    dueDate: getTodayInputDate(),
    taxRate: '10',
    currency: 'USD',
    recurrenceInterval: 'none',
    status: 'sent',
    notes: '',
    itemDescription: 'Consulting & Services',
    itemQuantity: '1',
    itemUnitPrice: '',
  });

  const deptQuery = useQuery({
    queryKey: ['departments', 'finance-select'],
    queryFn: () => getDepartments({ page: 1, limit: 100 }),
    enabled: isFinanceAdmin,
  });

  const summaryQuery = useQuery({
    queryKey: ['finance', 'summary', fiscalYear],
    queryFn: () => getFinancialSummary({ fiscalYear: Number(fiscalYear) }),
    enabled: isFinanceAdmin && activeTab === 'overview',
  });

  const myExpensesQuery = useQuery({
    queryKey: ['finance', 'expenses', 'my'],
    queryFn: () => getMyExpenses({ page: 1, limit: 50 }),
    enabled: activeTab === 'my-expenses',
  });

  const teamExpensesQuery = useQuery({
    queryKey: ['finance', 'expenses', 'team'],
    queryFn: () => getExpenses({ page: 1, limit: 50 }),
    enabled: canApproveExp && activeTab === 'team-expenses',
  });

  const budgetsQuery = useQuery({
    queryKey: ['finance', 'budgets', fiscalYear],
    queryFn: () => getBudgets({ fiscalYear: Number(fiscalYear) }),
    enabled: isFinanceAdmin && activeTab === 'budgets',
  });

  const invoicesQuery = useQuery({
    queryKey: ['finance', 'invoices'],
    queryFn: () => getInvoices({ page: 1, limit: 50 }),
    enabled: isFinanceAdmin && activeTab === 'invoices',
  });

  const ledgerQuery = useQuery({
    queryKey: ['finance', 'ledger'],
    queryFn: getLedgerStatements,
    enabled: isFinanceAdmin && activeTab === 'ledger',
  });

  const billsQuery = useQuery({
    queryKey: ['finance', 'bills'],
    queryFn: getVendorBills,
    enabled: isFinanceAdmin && activeTab === 'bills',
  });

  const bankTxQuery = useQuery({
    queryKey: ['finance', 'bank-transactions'],
    queryFn: getBankTransactions,
    enabled: isFinanceAdmin && activeTab === 'reconciliation',
  });

  const taxSummaryQuery = useQuery({
    queryKey: ['finance', 'tax-summary', fiscalYear],
    queryFn: () => getTaxSummary({ fiscalYear: Number(fiscalYear) }),
    enabled: isFinanceAdmin && activeTab === 'reconciliation',
  });

  const createExpenseMutation = useMutation({
    mutationFn: createExpense,
    onSuccess: () => {
      toast.success('Expense claim submitted.');
      setExpenseModalOpen(false);
      setExpenseForm({
        title: '',
        category: 'software',
        amount: '',
        expenseDate: getTodayInputDate(),
        description: '',
        receiptRef: '',
      });
      queryClient.invalidateQueries({ queryKey: ['finance'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const expenseStatusMutation = useMutation({
    mutationFn: ({ id, status }) => updateExpenseStatus(id, { status }),
    onSuccess: () => {
      toast.success('Expense status updated.');
      queryClient.invalidateQueries({ queryKey: ['finance'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const saveBudgetMutation = useMutation({
    mutationFn: upsertBudget,
    onSuccess: () => {
      toast.success('Department budget saved.');
      setBudgetModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['finance'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createInvoiceMutation = useMutation({
    mutationFn: createInvoice,
    onSuccess: () => {
      toast.success('Invoice created.');
      setInvoiceModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['finance'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const invoiceStatusMutation = useMutation({
    mutationFn: ({ id, status }) => updateInvoiceStatus(id, { status }),
    onSuccess: () => {
      toast.success('Invoice status updated.');
      queryClient.invalidateQueries({ queryKey: ['finance'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const recurringMutation = useMutation({
    mutationFn: processRecurringInvoices,
    onSuccess: (res) => {
      toast.success(`Generated ${res.data?.generatedCount || 0} recurring invoice(s).`);
      queryClient.invalidateQueries({ queryKey: ['finance', 'invoices'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const journalMutation = useMutation({
    mutationFn: createJournalEntry,
    onSuccess: () => {
      toast.success('Journal entry posted.');
      setJournalModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['finance', 'ledger'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createPayLinkMutation = useMutation({
    mutationFn: ({ id, gateway }) => createInvoicePaymentLink(id, gateway),
    onSuccess: (res) => {
      setPaymentModalData(res.data);
      toast.success('Hosted payment link generated.');
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const recordPayMutation = useMutation({
    mutationFn: ({ id, gateway, paymentReference }) =>
      recordInvoicePayment(id, { gateway, paymentReference }),
    onSuccess: () => {
      toast.success('Payment recorded & posted to General Ledger.');
      setPaymentModalData(null);
      queryClient.invalidateQueries({ queryKey: ['finance'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const createBillMutation = useMutation({
    mutationFn: createVendorBill,
    onSuccess: () => {
      toast.success('Vendor bill recorded.');
      setBillModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['finance', 'bills'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const billStatusMutation = useMutation({
    mutationFn: ({ id, status }) => updateVendorBillStatus(id, status),
    onSuccess: () => {
      toast.success('Vendor bill status updated.');
      queryClient.invalidateQueries({ queryKey: ['finance'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const importBankMutation = useMutation({
    mutationFn: importBankCsv,
    onSuccess: (res) => {
      toast.success(
        `Imported ${res.data?.importedCount || 0} line(s) — ${
          res.data?.autoMatchedCount || 0
        } auto-matched!`
      );
      queryClient.invalidateQueries({ queryKey: ['finance', 'bank-transactions'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const reconcileTxMutation = useMutation({
    mutationFn: ({ id, status }) => reconcileBankTx(id, { status }),
    onSuccess: () => {
      toast.success('Bank transaction updated.');
      queryClient.invalidateQueries({ queryKey: ['finance', 'bank-transactions'] });
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });

  const departmentOptions = (deptQuery.data?.data?.departments || []).map((d) => ({
    value: d._id,
    label: d.name,
  }));

  const summary = summaryQuery.data?.data || {};
  const kpis = summary.kpis || {};
  const deptReport = summary.departmentBudgetReport || [];

  const handleExportReport = () => {
    if (deptReport.length === 0) {
      toast.error('No financial data to export.');
      return;
    }
    downloadCsv(
      `financial-report-${fiscalYear}.csv`,
      ['Department', 'Allocated Budget', 'Approved Expenses', 'Remaining', 'Utilization %'],
      deptReport.map((r) => [
        r.departmentName,
        r.allocated,
        r.spent,
        r.remaining,
        `${r.utilizationPct}%`,
      ])
    );
  };

  const expenseColumns = (showEmployee) => [
    ...(showEmployee
      ? [
          {
            key: 'employee',
            label: 'Employee',
            render: (row) => (
              <div>
                <p className="font-medium text-ink">{formatFullName(row.employeeId)}</p>
                <p className="text-xs text-muted">{row.departmentId?.name || '—'}</p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: 'title',
      label: 'Expense',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.title}</p>
          <p className="text-xs text-muted">
            {row.category} • {formatDate(row.expenseDate)}
          </p>
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (row) => (
        <span className="font-semibold text-ink">
          {formatCurrency(row.amount, row.currency)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    ...(showEmployee && canApproveExp
      ? [
          {
            key: 'actions',
            label: 'Actions',
            render: (row) => (
              <div className="flex flex-wrap gap-1.5">
                {row.status === 'submitted' && (
                  <>
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() =>
                        expenseStatusMutation.mutate({ id: row._id, status: 'approved' })
                      }
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        expenseStatusMutation.mutate({ id: row._id, status: 'rejected' })
                      }
                    >
                      Reject
                    </Button>
                  </>
                )}
                {row.status === 'approved' && isFinanceAdmin && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      expenseStatusMutation.mutate({ id: row._id, status: 'reimbursed' })
                    }
                  >
                    Mark Reimbursed
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  const budgetColumns = [
    {
      key: 'department',
      label: 'Department',
      render: (row) => row.departmentId?.name || '—',
    },
    {
      key: 'period',
      label: 'Period',
      render: (row) => `${row.fiscalYear} (${row.quarter})`,
    },
    {
      key: 'allocatedAmount',
      label: 'Allocated Budget',
      render: (row) => (
        <span className="font-semibold text-ink">
          {formatCurrency(row.allocatedAmount, row.currency)}
        </span>
      ),
    },
    { key: 'notes', label: 'Notes', render: (row) => row.notes || '—' },
  ];

  const invoiceColumns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      render: (row) => <span className="font-semibold text-primary">{row.invoiceNumber}</span>,
    },
    {
      key: 'clientName',
      label: 'Client',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.clientName}</p>
          <p className="text-xs text-muted">{row.clientEmail || '—'}</p>
        </div>
      ),
    },
    {
      key: 'dueDate',
      label: 'Due Date',
      render: (row) => formatDate(row.dueDate),
    },
    {
      key: 'totalAmount',
      label: 'Total',
      render: (row) => (
        <span className="font-semibold text-ink">
          {formatCurrency(row.totalAmount, row.currency)}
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
        <div className="flex gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => downloadInvoicePdf(row._id, row.invoiceNumber)}
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </Button>
          {row.status !== 'paid' && row.status !== 'cancelled' && (
            <>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  createPayLinkMutation.mutate({ id: row._id, gateway: paymentGateway })
                }
              >
                <CreditCard className="h-3.5 w-3.5" />
                Pay Link
              </Button>
              <Button
                size="sm"
                variant="success"
                onClick={() =>
                  invoiceStatusMutation.mutate({ id: row._id, status: 'paid' })
                }
              >
                Mark Paid
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h1 className="ph-page-title">Accounting & Finance</h1>
          <p className="ph-page-subtitle">
            Track expense claims, manage department budgets, issue invoices, and review financial health
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          <div className="ph-toolbar-group">
            <Button size="sm" variant="ghost" onClick={() => setExpenseModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Submit Expense
            </Button>
            {isFinanceAdmin && (
              <>
                <Button size="sm" variant="ghost" onClick={() => setBudgetModalOpen(true)}>
                  <Wallet className="h-3.5 w-3.5" />
                  Set Budget
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setBillModalOpen(true)}>
                  <Building className="h-3.5 w-3.5" />
                  New Vendor Bill
                </Button>
              </>
            )}
          </div>
          {isFinanceAdmin && (
            <Button onClick={() => setInvoiceModalOpen(true)}>
              <FileText className="h-4 w-4" />
              New Invoice
            </Button>
          )}
        </div>
      </div>

      <div className="ph-tab-strip">
        {isFinanceAdmin && (
          <Button
            size="sm"
            variant={activeTab === 'overview' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('overview')}
          >
            <PieChart className="h-4 w-4" />
            Financial Reports
          </Button>
        )}
        {canApproveExp && (
          <Button
            size="sm"
            variant={activeTab === 'team-expenses' ? 'primary' : 'ghost'}
            onClick={() => setActiveTab('team-expenses')}
          >
            Team Expenses
          </Button>
        )}
        <Button
          size="sm"
          variant={activeTab === 'my-expenses' ? 'primary' : 'ghost'}
          onClick={() => setActiveTab('my-expenses')}
        >
          My Expenses
        </Button>
        {isFinanceAdmin && (
          <>
            <Button
              size="sm"
              variant={activeTab === 'budgets' ? 'primary' : 'ghost'}
              onClick={() => setActiveTab('budgets')}
            >
              Budgets
            </Button>
            <Button
              size="sm"
              variant={activeTab === 'invoices' ? 'primary' : 'ghost'}
              onClick={() => setActiveTab('invoices')}
            >
              Invoices
            </Button>
            <Button
              size="sm"
              variant={activeTab === 'ledger' ? 'primary' : 'ghost'}
              onClick={() => setActiveTab('ledger')}
            >
              <BookOpen className="h-4 w-4" />
              General Ledger & P&L
            </Button>
            <Button
              size="sm"
              variant={activeTab === 'bills' ? 'primary' : 'ghost'}
              onClick={() => setActiveTab('bills')}
            >
              <Building className="h-4 w-4" />
              Vendor Bills (AP)
            </Button>
            <Button
              size="sm"
              variant={activeTab === 'reconciliation' ? 'primary' : 'ghost'}
              onClick={() => setActiveTab('reconciliation')}
            >
              <Landmark className="h-4 w-4" />
              Bank Reconciliation & Tax
            </Button>
          </>
        )}
      </div>

      {activeTab === 'overview' && isFinanceAdmin && (
        <div className="space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div className="w-40">
              <Input
                label="Fiscal Year"
                type="number"
                value={fiscalYear}
                onChange={(e) => setFiscalYear(e.target.value)}
              />
            </div>
            <Button variant="secondary" onClick={handleExportReport}>
              <Download className="h-4 w-4" />
              Export Financial CSV
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Allocated Budget"
              value={formatCurrency(kpis.totalBudgetAllocated)}
              icon={Wallet}
              tone="primary"
            />
            <StatCard
              title="Expenses + Payroll"
              value={formatCurrency(kpis.totalOperatingOutflow)}
              subtitle={`Expenses: ${formatCurrency(kpis.totalExpenses)}`}
              icon={Receipt}
              tone="warning"
            />
            <StatCard
              title="Invoiced / Collected"
              value={formatCurrency(kpis.totalCollected)}
              subtitle={`Total billed: ${formatCurrency(kpis.totalInvoiced)}`}
              icon={FileText}
              tone="success"
            />
            <StatCard
              title="Net Cash Position"
              value={formatCurrency(kpis.netCashPosition)}
              icon={CircleDollarSign}
              tone={kpis.netCashPosition >= 0 ? 'success' : 'danger'}
            />
          </div>

          <div className="ph-card-section min-w-0">
            <h2 className="ph-section-title mb-4">Department Budget vs Actual Expense Spend</h2>
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptReport}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--ph-border)" />
                  <XAxis dataKey="departmentName" stroke="var(--ph-muted)" fontSize={12} />
                  <YAxis stroke="var(--ph-muted)" fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="allocated" name="Allocated Budget" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="spent" name="Approved Spend" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'my-expenses' && (
        <DataTable
          columns={expenseColumns(false)}
          data={myExpensesQuery.data?.data?.expenses || []}
          isLoading={myExpensesQuery.isLoading}
          isError={myExpensesQuery.isError}
          errorMessage={extractApiErrorMessage(myExpensesQuery.error)}
          emptyTitle="No expense claims submitted"
          emptyDescription="Submit travel, software, or equipment expenses for reimbursement."
        />
      )}

      {activeTab === 'team-expenses' && canApproveExp && (
        <DataTable
          columns={expenseColumns(true)}
          data={teamExpensesQuery.data?.data?.expenses || []}
          isLoading={teamExpensesQuery.isLoading}
          isError={teamExpensesQuery.isError}
          errorMessage={extractApiErrorMessage(teamExpensesQuery.error)}
          emptyTitle="No team expense claims found"
        />
      )}

      {activeTab === 'budgets' && isFinanceAdmin && (
        <DataTable
          columns={budgetColumns}
          data={budgetsQuery.data?.data?.budgets || []}
          isLoading={budgetsQuery.isLoading}
          isError={budgetsQuery.isError}
          errorMessage={extractApiErrorMessage(budgetsQuery.error)}
          emptyTitle="No department budgets set"
        />
      )}

      {activeTab === 'invoices' && isFinanceAdmin && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => recurringMutation.mutate()}
              isLoading={recurringMutation.isPending}
            >
              <RefreshCw className="h-4 w-4" />
              Process Due Recurring Invoices
            </Button>
          </div>
          <DataTable
            columns={invoiceColumns}
            data={invoicesQuery.data?.data?.invoices || []}
            isLoading={invoicesQuery.isLoading}
            isError={invoicesQuery.isError}
            errorMessage={extractApiErrorMessage(invoicesQuery.error)}
            emptyTitle="No invoices created yet"
          />
        </div>
      )}

      {activeTab === 'ledger' && isFinanceAdmin && (() => {
        const ledger = ledgerQuery.data?.data || {};
        const pnl = ledger.profitAndLoss || {};
        const bs = ledger.balanceSheet || {};
        const accounts = ledger.accounts || [];
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="ph-section-title">Double-Entry General Ledger & Financial Statements</h2>
              <Button size="sm" onClick={() => setJournalModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Post Journal Entry
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                title="P&L Net Income"
                value={formatCurrency(pnl.netIncome)}
                subtitle={`Rev: ${formatCurrency(pnl.totalRevenue)} • Exp: ${formatCurrency(pnl.totalExpense)}`}
                icon={CircleDollarSign}
                tone={(pnl.netIncome || 0) >= 0 ? 'success' : 'danger'}
              />
              <StatCard
                title="Balance Sheet Assets"
                value={formatCurrency(bs.totalAssets)}
                subtitle={`Liabilities: ${formatCurrency(bs.totalLiabilities)}`}
                icon={Wallet}
                tone="primary"
              />
              <StatCard
                title="Retained Equity"
                value={formatCurrency(bs.totalEquity)}
                subtitle="Trial balance verified"
                icon={BookOpen}
                tone="neutral"
              />
            </div>

            <DataTable
              columns={[
                { key: 'code', label: 'Code' },
                { key: 'name', label: 'Account Name' },
                {
                  key: 'type',
                  label: 'Type',
                  render: (row) => <StatusBadge status={row.type} />,
                },
                {
                  key: 'debit',
                  label: 'Debits',
                  render: (row) => formatCurrency(row.debit),
                },
                {
                  key: 'credit',
                  label: 'Credits',
                  render: (row) => formatCurrency(row.credit),
                },
                {
                  key: 'netBalance',
                  label: 'Net Balance',
                  render: (row) => (
                    <span className="font-semibold text-ink">
                      {formatCurrency(row.netBalance)}
                    </span>
                  ),
                },
              ]}
              data={ledger.trialBalance || []}
              isLoading={ledgerQuery.isLoading}
              rowKey={(row) => row._id}
              emptyTitle="No ledger accounts loaded"
            />
          </div>
        );
      })()}

      <Modal
        isOpen={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title="Submit Expense Claim"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createExpenseMutation.mutate({
              title: expenseForm.title,
              category: expenseForm.category,
              amount: Number(expenseForm.amount),
              expenseDate: expenseForm.expenseDate,
              description: expenseForm.description,
              receiptRef: expenseForm.receiptRef,
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Expense Title"
            required
            value={expenseForm.title}
            onChange={(e) => setExpenseForm((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Cloud Hosting / Client Flight"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Select
              label="Category"
              value={expenseForm.category}
              onChange={(e) => setExpenseForm((p) => ({ ...p, category: e.target.value }))}
              options={[
                { value: 'travel', label: 'Travel' },
                { value: 'software', label: 'Software' },
                { value: 'equipment', label: 'Equipment' },
                { value: 'meals', label: 'Meals' },
                { value: 'training', label: 'Training' },
                { value: 'office', label: 'Office' },
                { value: 'other', label: 'Other' },
              ]}
              placeholder=""
            />
            <Input
              label="Amount (USD)"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={expenseForm.amount}
              onChange={(e) => setExpenseForm((p) => ({ ...p, amount: e.target.value }))}
            />
            <Input
              label="Expense Date"
              type="date"
              required
              value={expenseForm.expenseDate}
              onChange={(e) => setExpenseForm((p) => ({ ...p, expenseDate: e.target.value }))}
            />
          </div>
          <Input
            label="Receipt / Reference #"
            value={expenseForm.receiptRef}
            onChange={(e) => setExpenseForm((p) => ({ ...p, receiptRef: e.target.value }))}
            placeholder="REC-2026-009"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setExpenseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createExpenseMutation.isPending}>
              Submit Claim
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={budgetModalOpen}
        onClose={() => setBudgetModalOpen(false)}
        title="Configure Department Budget"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveBudgetMutation.mutate({
              departmentId: budgetForm.departmentId,
              fiscalYear: Number(budgetForm.fiscalYear),
              quarter: budgetForm.quarter,
              allocatedAmount: Number(budgetForm.allocatedAmount),
              notes: budgetForm.notes,
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Department"
            required
            value={budgetForm.departmentId}
            onChange={(e) => setBudgetForm((p) => ({ ...p, departmentId: e.target.value }))}
            options={departmentOptions}
            placeholder="Select department"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Fiscal Year"
              type="number"
              required
              value={budgetForm.fiscalYear}
              onChange={(e) => setBudgetForm((p) => ({ ...p, fiscalYear: e.target.value }))}
            />
            <Select
              label="Period"
              value={budgetForm.quarter}
              onChange={(e) => setBudgetForm((p) => ({ ...p, quarter: e.target.value }))}
              options={[
                { value: 'ANNUAL', label: 'Annual' },
                { value: 'Q1', label: 'Q1' },
                { value: 'Q2', label: 'Q2' },
                { value: 'Q3', label: 'Q3' },
                { value: 'Q4', label: 'Q4' },
              ]}
              placeholder=""
            />
            <Input
              label="Allocated (USD)"
              type="number"
              min="0"
              required
              value={budgetForm.allocatedAmount}
              onChange={(e) =>
                setBudgetForm((p) => ({ ...p, allocatedAmount: e.target.value }))
              }
            />
          </div>
          <Input
            label="Budget Notes"
            value={budgetForm.notes}
            onChange={(e) => setBudgetForm((p) => ({ ...p, notes: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setBudgetModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saveBudgetMutation.isPending}>
              Save Budget
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        title="Create Client Invoice"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createInvoiceMutation.mutate({
              clientName: invoiceForm.clientName,
              clientEmail: invoiceForm.clientEmail,
              issueDate: invoiceForm.issueDate,
              dueDate: invoiceForm.dueDate,
              taxRate: Number(invoiceForm.taxRate) || 0,
              currency: invoiceForm.currency || 'USD',
              isRecurring: invoiceForm.recurrenceInterval !== 'none',
              recurrenceInterval: invoiceForm.recurrenceInterval || 'none',
              status: invoiceForm.status,
              notes: invoiceForm.notes,
              items: [
                {
                  description: invoiceForm.itemDescription,
                  quantity: Number(invoiceForm.itemQuantity) || 1,
                  unitPrice: Number(invoiceForm.itemUnitPrice) || 0,
                },
              ],
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Client Name"
              required
              value={invoiceForm.clientName}
              onChange={(e) => setInvoiceForm((p) => ({ ...p, clientName: e.target.value }))}
            />
            <Input
              label="Client Email"
              type="email"
              value={invoiceForm.clientEmail}
              onChange={(e) => setInvoiceForm((p) => ({ ...p, clientEmail: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Issue Date"
              type="date"
              required
              value={invoiceForm.issueDate}
              onChange={(e) => setInvoiceForm((p) => ({ ...p, issueDate: e.target.value }))}
            />
            <Input
              label="Due Date"
              type="date"
              required
              value={invoiceForm.dueDate}
              onChange={(e) => setInvoiceForm((p) => ({ ...p, dueDate: e.target.value }))}
            />
            <Input
              label="Tax Rate (%)"
              type="number"
              min="0"
              max="50"
              value={invoiceForm.taxRate}
              onChange={(e) => setInvoiceForm((p) => ({ ...p, taxRate: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Currency"
              value={invoiceForm.currency}
              onChange={(e) => setInvoiceForm((p) => ({ ...p, currency: e.target.value }))}
              options={[
                { value: 'USD', label: 'USD' },
                { value: 'EUR', label: 'EUR' },
                { value: 'GBP', label: 'GBP' },
                { value: 'INR', label: 'INR' },
              ]}
              placeholder=""
            />
            <Select
              label="Recurring Schedule"
              value={invoiceForm.recurrenceInterval}
              onChange={(e) =>
                setInvoiceForm((p) => ({ ...p, recurrenceInterval: e.target.value }))
              }
              options={[
                { value: 'none', label: 'One-Time' },
                { value: 'monthly', label: 'Monthly' },
                { value: 'quarterly', label: 'Quarterly' },
                { value: 'yearly', label: 'Yearly' },
              ]}
              placeholder=""
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              label="Line Item Description"
              required
              value={invoiceForm.itemDescription}
              onChange={(e) =>
                setInvoiceForm((p) => ({ ...p, itemDescription: e.target.value }))
              }
            />
            <Input
              label="Qty"
              type="number"
              min="1"
              required
              value={invoiceForm.itemQuantity}
              onChange={(e) =>
                setInvoiceForm((p) => ({ ...p, itemQuantity: e.target.value }))
              }
            />
            <Input
              label="Unit Price"
              type="number"
              min="0"
              step="0.01"
              required
              value={invoiceForm.itemUnitPrice}
              onChange={(e) =>
                setInvoiceForm((p) => ({ ...p, itemUnitPrice: e.target.value }))
              }
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setInvoiceModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createInvoiceMutation.isPending}>
              Create Invoice
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={journalModalOpen}
        onClose={() => setJournalModalOpen(false)}
        title="Post Double-Entry Journal Entry"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const amt = Number(journalForm.amount);
            journalMutation.mutate({
              entryDate: journalForm.entryDate,
              description: journalForm.description,
              lines: [
                { accountId: journalForm.debitAccountId, debit: amt, credit: 0 },
                { accountId: journalForm.creditAccountId, debit: 0, credit: amt },
              ],
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Entry Date"
              type="date"
              required
              value={journalForm.entryDate}
              onChange={(e) =>
                setJournalForm((p) => ({ ...p, entryDate: e.target.value }))
              }
            />
            <Input
              label="Amount (USD)"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={journalForm.amount}
              onChange={(e) => setJournalForm((p) => ({ ...p, amount: e.target.value }))}
            />
          </div>
          <Input
            label="Description"
            required
            value={journalForm.description}
            onChange={(e) =>
              setJournalForm((p) => ({ ...p, description: e.target.value }))
            }
            placeholder="e.g. Client invoice settlement"
          />
          <Select
            label="Debit Account"
            required
            value={journalForm.debitAccountId}
            onChange={(e) =>
              setJournalForm((p) => ({ ...p, debitAccountId: e.target.value }))
            }
            options={(ledgerQuery.data?.data?.accounts || []).map((a) => ({
              value: a._id,
              label: `${a.code} — ${a.name} (${a.type})`,
            }))}
            placeholder="Select debit account"
          />
          <Select
            label="Credit Account"
            required
            value={journalForm.creditAccountId}
            onChange={(e) =>
              setJournalForm((p) => ({ ...p, creditAccountId: e.target.value }))
            }
            options={(ledgerQuery.data?.data?.accounts || []).map((a) => ({
              value: a._id,
              label: `${a.code} — ${a.name} (${a.type})`,
            }))}
            placeholder="Select credit account"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setJournalModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={journalMutation.isPending}>
              Post Entry
            </Button>
          </div>
        </form>
      </Modal>

      {activeTab === 'bills' && isFinanceAdmin && (
        <DataTable
          columns={[
            {
              key: 'billNumber',
              label: 'Bill #',
              render: (row) => <span className="font-semibold text-primary">{row.billNumber}</span>,
            },
            {
              key: 'vendor',
              label: 'Vendor',
              render: (row) => (
                <div>
                  <p className="font-medium text-ink">{row.vendorName}</p>
                  <p className="text-xs text-muted">
                    {row.category} • Due {formatDate(row.dueDate)}
                  </p>
                </div>
              ),
            },
            {
              key: 'totalAmount',
              label: 'Total (incl. Tax)',
              render: (row) => (
                <span className="font-semibold text-ink">
                  {formatCurrency(row.totalAmount, row.currency)}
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
                <div className="flex gap-1.5">
                  {row.status === 'pending' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        billStatusMutation.mutate({ id: row._id, status: 'approved' })
                      }
                    >
                      Approve
                    </Button>
                  )}
                  {row.status !== 'paid' && row.status !== 'cancelled' && (
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() =>
                        billStatusMutation.mutate({ id: row._id, status: 'paid' })
                      }
                    >
                      Pay & Post
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
          data={billsQuery.data?.data?.bills || []}
          isLoading={billsQuery.isLoading}
          emptyTitle="No vendor bills recorded"
        />
      )}

      {activeTab === 'reconciliation' && isFinanceAdmin && (() => {
        const tax = taxSummaryQuery.data?.data || {};
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Output Tax (Invoices)"
                value={formatCurrency(tax.outputTaxCollected)}
                icon={Receipt}
                tone="warning"
              />
              <StatCard
                title="Input Tax Credits (AP Bills)"
                value={formatCurrency(tax.inputTaxCredits)}
                icon={Building}
                tone="success"
              />
              <StatCard
                title="Payroll Tax Withheld"
                value={formatCurrency(tax.payrollTaxWithheld)}
                icon={Wallet}
                tone="primary"
              />
              <StatCard
                title="Total Tax Remittance Due"
                value={formatCurrency(tax.totalTaxRemittanceDue)}
                subtitle={`Net indirect tax: ${formatCurrency(tax.netIndirectTaxPayable)}`}
                icon={CircleDollarSign}
                tone="danger"
              />
            </div>

            <div className="ph-card-section space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="ph-section-title">Import Bank Statement CSV (Auto-Reconcile)</h2>
                <Button
                  size="sm"
                  onClick={() =>
                    importBankMutation.mutate({ csvText: bankCsvText, currency: 'USD' })
                  }
                  isLoading={importBankMutation.isPending}
                >
                  Import & Auto-Match
                </Button>
              </div>
              <textarea
                rows={4}
                className="ph-textarea font-mono text-xs"
                value={bankCsvText}
                onChange={(e) => setBankCsvText(e.target.value)}
              />
            </div>

            <DataTable
              columns={[
                {
                  key: 'transactionDate',
                  label: 'Date',
                  render: (row) => formatDate(row.transactionDate),
                },
                {
                  key: 'description',
                  label: 'Description / Ref',
                  render: (row) => (
                    <div>
                      <p className="font-medium text-ink">{row.description}</p>
                      <p className="text-xs text-muted">{row.reference || '—'}</p>
                    </div>
                  ),
                },
                {
                  key: 'direction',
                  label: 'Type',
                  render: (row) => <StatusBadge status={row.direction} />,
                },
                {
                  key: 'amount',
                  label: 'Amount',
                  render: (row) => formatCurrency(row.amount, row.currency),
                },
                {
                  key: 'matchedLabel',
                  label: 'Matched Record',
                  render: (row) =>
                    row.matchedLabel ? (
                      <span className="text-xs font-medium text-primary">
                        [{row.matchedType}] {row.matchedLabel}
                      </span>
                    ) : (
                      '—'
                    ),
                },
                {
                  key: 'status',
                  label: 'Status',
                  render: (row) => <StatusBadge status={row.status} />,
                },
                {
                  key: 'actions',
                  label: 'Action',
                  render: (row) =>
                    row.status === 'unmatched' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          reconcileTxMutation.mutate({ id: row._id, status: 'ignored' })
                        }
                      >
                        Ignore
                      </Button>
                    ) : null,
                },
              ]}
              data={bankTxQuery.data?.data?.transactions || []}
              isLoading={bankTxQuery.isLoading}
              emptyTitle="No bank statement lines imported yet"
            />
          </div>
        );
      })()}

      <Modal
        isOpen={Boolean(paymentModalData)}
        onClose={() => setPaymentModalData(null)}
        title={`Invoice Payment Gateway — ${paymentModalData?.invoiceNumber || ''}`}
      >
        {paymentModalData && (
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-surface-subtle p-3 space-y-1">
              <p className="font-semibold text-ink">
                Amount Due: {formatCurrency(paymentModalData.amount, paymentModalData.currency)}
              </p>
              <p className="text-xs text-muted">
                Payment Link:{' '}
                <code className="select-all text-primary">{paymentModalData.paymentUrl}</code>
              </p>
              <p className="text-xs text-muted">
                Webhook Token: <code className="select-all">{paymentModalData.paymentToken}</code>
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Gateway"
                value={paymentGateway}
                onChange={(e) => setPaymentGateway(e.target.value)}
                options={[
                  { value: 'stripe', label: 'Stripe Checkout' },
                  { value: 'razorpay', label: 'Razorpay Link' },
                  { value: 'manual', label: 'Bank Wire' },
                ]}
                placeholder=""
              />
              <Input
                label="Transaction / Charge ID"
                value={paymentRefInput}
                onChange={(e) => setPaymentRefInput(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPaymentModalData(null)}>
                Close
              </Button>
              <Button
                variant="success"
                isLoading={recordPayMutation.isPending}
                onClick={() =>
                  recordPayMutation.mutate({
                    id: paymentModalData.invoiceId,
                    gateway: paymentGateway,
                    paymentReference: paymentRefInput,
                  })
                }
              >
                Simulate Settlement & Post to Ledger
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={billModalOpen}
        onClose={() => setBillModalOpen(false)}
        title="Record Vendor Bill (Accounts Payable)"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBillMutation.mutate({
              ...billForm,
              subtotal: Number(billForm.subtotal) || 0,
              taxRate: Number(billForm.taxRate) || 0,
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Vendor Name"
              required
              value={billForm.vendorName}
              onChange={(e) => setBillForm((p) => ({ ...p, vendorName: e.target.value }))}
              placeholder="AWS / Figma / Legal LLP"
            />
            <Select
              label="Category"
              value={billForm.category}
              onChange={(e) => setBillForm((p) => ({ ...p, category: e.target.value }))}
              options={[
                { value: 'cloud', label: 'Cloud Infrastructure' },
                { value: 'software', label: 'Software SaaS' },
                { value: 'contractors', label: 'Contractors' },
                { value: 'office', label: 'Office' },
                { value: 'utilities', label: 'Utilities' },
                { value: 'legal', label: 'Legal & Compliance' },
                { value: 'other', label: 'Other' },
              ]}
              placeholder=""
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Issue Date"
              type="date"
              required
              value={billForm.issueDate}
              onChange={(e) => setBillForm((p) => ({ ...p, issueDate: e.target.value }))}
            />
            <Input
              label="Due Date"
              type="date"
              required
              value={billForm.dueDate}
              onChange={(e) => setBillForm((p) => ({ ...p, dueDate: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Subtotal (USD)"
              type="number"
              min="0.01"
              step="0.01"
              required
              value={billForm.subtotal}
              onChange={(e) => setBillForm((p) => ({ ...p, subtotal: e.target.value }))}
            />
            <Input
              label="Input Tax / GST Rate (%)"
              type="number"
              min="0"
              max="50"
              value={billForm.taxRate}
              onChange={(e) => setBillForm((p) => ({ ...p, taxRate: e.target.value }))}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setBillModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createBillMutation.isPending}>
              Save Vendor Bill
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default FinancePage;
