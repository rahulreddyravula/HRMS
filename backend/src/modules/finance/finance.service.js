import crypto from 'node:crypto';
import mongoose from 'mongoose';
import env from '../../config/environment.js';
import ApiError from '../../utils/ApiError.js';
import '../../utils/generateEmployeeCode.js';
import Budget from './budget.model.js';
import Expense from './expense.model.js';
import Invoice from './invoice.model.js';
import VendorBill from './vendorBill.model.js';
import BankTransaction from './bankTransaction.model.js';
import LedgerAccount from './ledgerAccount.model.js';
import JournalEntry from './journalEntry.model.js';
import Payslip from '../payroll/payslip.model.js';
import Department from '../departments/department.model.js';
import Employee from '../employees/employee.model.js';
import notificationService from '../notifications/notification.service.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import redisManager from '../../utils/redisClient.js';
import realtimeHub from '../../utils/realtimeHub.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const FX_TO_USD = Object.freeze({
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  INR: 0.012,
  CAD: 0.73,
  AUD: 0.65,
});

const toUsd = (amount, currency = 'USD') =>
  round2(Number(amount || 0) * (FX_TO_USD[String(currency).toUpperCase()] || 1));

const nextSequentialDocNumber = async ({ counterKey, prefix, model, field }) => {
  const Counter = mongoose.models.Counter;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    let seq;
    if (Counter) {
      const counter = await Counter.findByIdAndUpdate(
        counterKey,
        { $inc: { seq: 1 } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      seq = counter.seq;
    } else {
      seq = (await model.countDocuments()) + 1 + attempt;
    }
    const candidate = `${prefix}-${String(seq).padStart(4, '0')}`;
    const exists = await model.exists({ [field]: candidate });
    if (!exists) return candidate;
  }
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
};

const addRecurrenceDate = (date, interval) => {
  const dt = new Date(date);
  if (interval === 'monthly') dt.setUTCMonth(dt.getUTCMonth() + 1);
  else if (interval === 'quarterly') dt.setUTCMonth(dt.getUTCMonth() + 3);
  else if (interval === 'yearly') dt.setUTCFullYear(dt.getUTCFullYear() + 1);
  return dt;
};

export const parseBankCsvLines = (csvText, defaultCurrency = 'USD') => {
  const rawLines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (rawLines.length === 0) return [];

  const rows = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    if (i === 0 && /date/i.test(line) && /amount/i.test(line)) {
      continue;
    }
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 3) continue;
    const [dateStr, description, amountStr, reference = '', currency = defaultCurrency] =
      cols;
    const parsedAmt = Number(amountStr);
    const parsedDate = new Date(dateStr);
    if (Number.isNaN(parsedAmt) || parsedAmt === 0 || Number.isNaN(parsedDate.getTime())) {
      continue;
    }
    rows.push({
      transactionDate: parsedDate,
      description: description || 'Bank Transaction',
      reference,
      amount: round2(Math.abs(parsedAmt)),
      direction: parsedAmt >= 0 ? 'credit' : 'debit',
      currency: (currency || defaultCurrency).toUpperCase(),
    });
  }
  return rows;
};

export const computeTaxSummary = ({
  invoices = [],
  bills = [],
  payslips = [],
}) => {
  const outputTaxCollected = round2(
    invoices
      .filter((inv) => inv.status !== 'cancelled')
      .reduce((sum, inv) => sum + Number(inv.taxAmount || 0), 0)
  );
  const inputTaxCredits = round2(
    bills
      .filter((b) => ['approved', 'paid'].includes(b.status))
      .reduce((sum, b) => sum + Number(b.taxAmount || 0), 0)
  );
  const payrollTaxWithheld = round2(
    payslips
      .filter((p) => ['processed', 'locked', 'paid'].includes(p.status))
      .reduce((sum, p) => sum + Number(p.taxDeduction || 0), 0)
  );
  const netIndirectTaxPayable = round2(outputTaxCollected - inputTaxCredits);
  const totalTaxRemittanceDue = round2(
    Math.max(0, netIndirectTaxPayable) + payrollTaxWithheld
  );

  return {
    outputTaxCollected,
    inputTaxCredits,
    netIndirectTaxPayable,
    payrollTaxWithheld,
    totalTaxRemittanceDue,
  };
};

export const financeService = {
  getFinancialSummary: async ({ fiscalYear }) => {
    const targetYear = fiscalYear || new Date().getFullYear();
    return redisManager.cacheRemember(`finance:summary:${targetYear}`, 20, async () => {
      const yearStart = new Date(Date.UTC(targetYear, 0, 1));
      const yearEnd = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));

      const [budgets, expensesAgg, invoicesAgg, payrollAgg, departments] = await Promise.all([
        Budget.find({ fiscalYear: targetYear }).populate('departmentId', 'name').lean(),
        Expense.aggregate([
          {
            $match: {
              expenseDate: { $gte: yearStart, $lte: yearEnd },
              status: { $in: ['approved', 'reimbursed'] },
            },
          },
          {
            $group: {
              _id: '$departmentId',
              totalSpent: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
        ]),
        Invoice.aggregate([
          {
            $match: {
              issueDate: { $gte: yearStart, $lte: yearEnd },
              status: { $ne: 'cancelled' },
            },
          },
          {
            $group: {
              _id: '$status',
              total: { $sum: '$totalAmount' },
              count: { $sum: 1 },
            },
          },
        ]),
        Payslip.aggregate([
          { $match: { year: targetYear, status: { $in: ['processed', 'paid'] } } },
          { $group: { _id: null, totalPayroll: { $sum: '$netPay' } } },
        ]),
        Department.find({ isActive: true }).select('name').lean(),
      ]);

      const spentByDept = new Map(expensesAgg.map((e) => [String(e._id), round2(e.totalSpent)]));
      const budgetByDept = new Map();
      for (const b of budgets) {
        const deptKey = String(b.departmentId?._id || b.departmentId);
        budgetByDept.set(deptKey, round2((budgetByDept.get(deptKey) || 0) + b.allocatedAmount));
      }

      const departmentBudgetReport = departments.map((d) => {
        const allocated = budgetByDept.get(String(d._id)) || 0;
        const spent = spentByDept.get(String(d._id)) || 0;
        return {
          departmentId: d._id,
          departmentName: d.name,
          allocated,
          spent,
          remaining: round2(allocated - spent),
          utilizationPct: allocated > 0 ? Math.round((spent / allocated) * 100) : 0,
        };
      });

      const totalBudgetAllocated = round2(
        departmentBudgetReport.reduce((sum, r) => sum + r.allocated, 0)
      );
      const totalExpenses = round2(
        departmentBudgetReport.reduce((sum, r) => sum + r.spent, 0)
      );
      const totalPayrollOutflow = round2(payrollAgg[0]?.totalPayroll || 0);

      const invoiceBreakdown = {};
      let totalInvoiced = 0;
      let totalCollected = 0;
      for (const row of invoicesAgg) {
        invoiceBreakdown[row._id] = { total: round2(row.total), count: row.count };
        totalInvoiced += row.total;
        if (row._id === 'paid') totalCollected += row.total;
      }

      return {
        fiscalYear: targetYear,
        kpis: {
          totalBudgetAllocated,
          totalExpenses,
          totalPayrollOutflow,
          totalOperatingOutflow: round2(totalExpenses + totalPayrollOutflow),
          totalInvoiced: round2(totalInvoiced),
          totalCollected: round2(totalCollected),
          netCashPosition: round2(totalCollected - (totalExpenses + totalPayrollOutflow)),
        },
        departmentBudgetReport,
        invoiceBreakdown,
      };
    });
  },

  createExpense: async ({ payload, actorUser, actorEmployee }) => {
    if (!actorEmployee) {
      throw new ApiError(400, 'An employee profile is required to submit expense claims.');
    }

    const expense = await Expense.create({
      ...payload,
      employeeId: actorEmployee._id,
      departmentId: payload.departmentId || actorEmployee.departmentId,
      expenseDate: new Date(payload.expenseDate),
      status: 'submitted',
    });

    await redisManager.cacheInvalidatePrefix('finance:');
    realtimeHub.emitDomainUpdate('finance', { action: 'expense_updated', expenseId: expense._id });

    return Expense.findById(expense._id)
      .populate('employeeId', 'employeeCode firstName lastName')
      .populate('departmentId', 'name')
      .lean();
  },

  listMyExpenses: async ({ actorEmployee, query }) => {
    if (!actorEmployee) {
      return {
        expenses: [],
        pagination: { page: 1, limit: query.limit, total: 0, totalPages: 1 },
      };
    }

    const filter = { employeeId: actorEmployee._id };
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;

    const skip = (query.page - 1) * query.limit;
    const [expenses, total] = await Promise.all([
      Expense.find(filter)
        .populate('departmentId', 'name')
        .sort({ expenseDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Expense.countDocuments(filter),
    ]);

    return {
      expenses,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  listExpenses: async ({ query, actorUser, actorEmployee }) => {
    const filter = {};
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.departmentId) filter.departmentId = query.departmentId;

    if (actorUser.role === 'manager') {
      if (!actorEmployee) {
        return {
          expenses: [],
          pagination: { page: 1, limit: query.limit, total: 0, totalPages: 1 },
        };
      }
      const team = await Employee.find({
        $or: [{ reportingManagerId: actorEmployee._id }, { _id: actorEmployee._id }],
      })
        .select('_id')
        .lean();
      filter.employeeId = { $in: team.map((e) => e._id) };
    }

    const skip = (query.page - 1) * query.limit;
    const [expenses, total] = await Promise.all([
      Expense.find(filter)
        .populate('employeeId', 'employeeCode firstName lastName designation')
        .populate('departmentId', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Expense.countDocuments(filter),
    ]);

    return {
      expenses,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  updateExpenseStatus: async ({ id, status, reviewComment, actorUser, req }) => {
    const expense = await Expense.findById(id).populate('employeeId', 'userId');
    if (!expense) {
      throw new ApiError(404, 'Expense claim not found.');
    }

    expense.status = status;
    expense.reviewedBy = actorUser._id;
    expense.reviewedAt = new Date();
    if (reviewComment !== undefined) expense.reviewComment = reviewComment;
    await expense.save();

    if (expense.employeeId?.userId) {
      await notificationService.createNotification({
        recipientId: expense.employeeId.userId,
        title: `Expense Claim ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        message: `Your expense "${expense.title}" (${expense.currency} ${expense.amount}) was marked as ${status}.`,
        type: 'expense_reviewed',
        metadata: { expenseId: expense._id, status },
      });
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'EXPENSE_STATUS_UPDATED',
      targetType: 'Expense',
      targetId: expense._id,
      details: { status, amount: expense.amount },
      req,
    });

    await redisManager.cacheInvalidatePrefix('finance:');
    realtimeHub.emitDomainUpdate('finance', { action: 'expense_updated', expenseId: expense._id });

    return Expense.findById(expense._id)
      .populate('employeeId', 'employeeCode firstName lastName')
      .populate('departmentId', 'name')
      .lean();
  },

  upsertBudget: async ({ payload, actorUser, req }) => {
    const dept = await Department.findById(payload.departmentId).lean();
    if (!dept) {
      throw new ApiError(404, 'Department not found.');
    }

    const budget = await Budget.findOneAndUpdate(
      {
        departmentId: payload.departmentId,
        fiscalYear: payload.fiscalYear,
        quarter: payload.quarter,
      },
      {
        $set: {
          allocatedAmount: payload.allocatedAmount,
          currency: payload.currency,
          notes: payload.notes,
          createdBy: actorUser._id,
        },
      },
      { new: true, upsert: true, runValidators: true }
    )
      .populate('departmentId', 'name')
      .lean();

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'DEPARTMENT_BUDGET_SAVED',
      targetType: 'Budget',
      targetId: budget._id,
      details: {
        departmentId: payload.departmentId,
        fiscalYear: payload.fiscalYear,
        quarter: payload.quarter,
        allocatedAmount: payload.allocatedAmount,
      },
      req,
    });

    return budget;
  },

  listBudgets: async ({ query }) => {
    const filter = {};
    if (query.fiscalYear) filter.fiscalYear = query.fiscalYear;
    if (query.departmentId) filter.departmentId = query.departmentId;

    const budgets = await Budget.find(filter)
      .populate('departmentId', 'name')
      .sort({ fiscalYear: -1, quarter: 1 })
      .lean();

    return { budgets };
  },

  createInvoice: async ({ payload, actorUser, req }) => {
    const subtotal = round2(
      payload.items.reduce(
        (sum, item) => sum + Number(item.quantity) * Number(item.unitPrice),
        0
      )
    );
    const taxAmount = round2((subtotal * (Number(payload.taxRate) || 0)) / 100);
    const totalAmount = round2(subtotal + taxAmount);

    const year = new Date(payload.issueDate).getFullYear() || new Date().getFullYear();
    const invoiceNumber = await nextSequentialDocNumber({
      counterKey: `invoice_${year}`,
      prefix: `INV-${year}`,
      model: Invoice,
      field: 'invoiceNumber',
    });

    const issue = new Date(payload.issueDate);
    const nextRunDate =
      payload.isRecurring && payload.recurrenceInterval && payload.recurrenceInterval !== 'none'
        ? addRecurrenceDate(issue, payload.recurrenceInterval)
        : null;

    const invoice = await Invoice.create({
      ...payload,
      invoiceNumber,
      issueDate: issue,
      dueDate: new Date(payload.dueDate),
      subtotal,
      taxAmount,
      totalAmount,
      nextRunDate,
      paidAt: payload.status === 'paid' ? new Date() : null,
      createdBy: actorUser._id,
    });

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'INVOICE_CREATED',
      targetType: 'Invoice',
      targetId: invoice._id,
      details: { invoiceNumber, totalAmount, clientName: payload.clientName },
      req,
    });

    return Invoice.findById(invoice._id).populate('departmentId', 'name').lean();
  },

  listInvoices: async ({ query }) => {
    const filter = {};
    if (query.status) filter.status = query.status;

    const skip = (query.page - 1) * query.limit;
    const [invoices, total] = await Promise.all([
      Invoice.find(filter)
        .populate('departmentId', 'name')
        .sort({ issueDate: -1, createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Invoice.countDocuments(filter),
    ]);

    return {
      invoices,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  updateInvoiceStatus: async ({ id, status, actorUser, req }) => {
    const invoice = await Invoice.findById(id);
    if (!invoice) {
      throw new ApiError(404, 'Invoice not found.');
    }

    invoice.status = status;
    if (status === 'paid' && !invoice.paidAt) {
      invoice.paidAt = new Date();
    }
    await invoice.save();

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'INVOICE_STATUS_UPDATED',
      targetType: 'Invoice',
      targetId: invoice._id,
      details: { invoiceNumber: invoice.invoiceNumber, status },
      req,
    });

    await redisManager.cacheInvalidatePrefix('finance:');
    realtimeHub.emitDomainUpdate('finance', { action: 'invoice_status', invoiceId: invoice._id });

    return Invoice.findById(invoice._id).populate('departmentId', 'name').lean();
  },

  getInvoiceById: async ({ id }) => {
    const invoice = await Invoice.findById(id).populate('departmentId', 'name').lean();
    if (!invoice) throw new ApiError(404, 'Invoice not found.');
    return invoice;
  },

  processRecurringInvoices: async ({ actorUser }) => {
    const now = new Date();
    const templates = await Invoice.find({
      isRecurring: true,
      recurrenceInterval: { $ne: 'none' },
      nextRunDate: { $lte: now },
      status: { $ne: 'cancelled' },
    });

    const created = [];
    for (const tpl of templates) {
      const recYear = now.getUTCFullYear();
      const invoiceNumber = await nextSequentialDocNumber({
        counterKey: `invoice_${recYear}`,
        prefix: `INV-${recYear}`,
        model: Invoice,
        field: 'invoiceNumber',
      });
      const inv = await Invoice.create({
        invoiceNumber,
        clientName: tpl.clientName,
        clientEmail: tpl.clientEmail,
        departmentId: tpl.departmentId,
        issueDate: now,
        dueDate: new Date(now.getTime() + 14 * 86400000),
        items: tpl.items,
        taxRate: tpl.taxRate,
        subtotal: tpl.subtotal,
        taxAmount: tpl.taxAmount,
        totalAmount: tpl.totalAmount,
        currency: tpl.currency,
        status: 'sent',
        notes: `Recurring (${tpl.recurrenceInterval}) from ${tpl.invoiceNumber}`,
        createdBy: actorUser._id,
      });
      tpl.nextRunDate = addRecurrenceDate(now, tpl.recurrenceInterval);
      await tpl.save();
      created.push(inv.toObject());
    }

    return { generatedCount: created.length, invoices: created, fxRates: FX_TO_USD };
  },

  ensureDefaultLedgerAccounts: async () => {
    const count = await LedgerAccount.countDocuments();
    if (count > 0) return;
    await LedgerAccount.insertMany([
      { code: '1000', name: 'Operating Cash', type: 'asset' },
      { code: '1200', name: 'Accounts Receivable', type: 'asset' },
      { code: '2000', name: 'Accounts Payable', type: 'liability' },
      { code: '3000', name: 'Retained Equity', type: 'equity' },
      { code: '4000', name: 'Service Revenue', type: 'revenue' },
      { code: '5000', name: 'Payroll & Operating Expenses', type: 'expense' },
    ]);
  },

  listLedgerAccounts: async () => {
    await financeService.ensureDefaultLedgerAccounts();
    const accounts = await LedgerAccount.find().sort({ code: 1 }).lean();
    return { accounts };
  },

  createLedgerAccount: async ({ payload }) => {
    const exists = await LedgerAccount.exists({ code: payload.code });
    if (exists) throw new ApiError(409, `Account code ${payload.code} already exists.`);
    const account = await LedgerAccount.create(payload);
    return account.toObject();
  },

  createJournalEntry: async ({ payload, actorUser }) => {
    const totalDebit = round2(payload.lines.reduce((s, l) => s + Number(l.debit || 0), 0));
    const totalCredit = round2(payload.lines.reduce((s, l) => s + Number(l.credit || 0), 0));
    if (totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new ApiError(
        400,
        `Double-entry imbalance: total debits (${totalDebit}) must equal total credits (${totalCredit}).`
      );
    }

    const entry = await JournalEntry.create({
      ...payload,
      entryDate: new Date(payload.entryDate),
      createdBy: actorUser._id,
    });
    return JournalEntry.findById(entry._id)
      .populate('lines.accountId', 'code name type')
      .lean();
  },

  getLedgerStatements: async () => {
    await financeService.ensureDefaultLedgerAccounts();
    const [accounts, entries, totalsByAccount] = await Promise.all([
      LedgerAccount.find().sort({ code: 1 }).lean(),
      JournalEntry.find()
        .populate('lines.accountId', 'code name type')
        .sort({ entryDate: -1, createdAt: -1 })
        .limit(50)
        .lean(),
      JournalEntry.aggregate([
        { $unwind: '$lines' },
        {
          $group: {
            _id: '$lines.accountId',
            debit: { $sum: { $ifNull: ['$lines.debit', 0] } },
            credit: { $sum: { $ifNull: ['$lines.credit', 0] } },
          },
        },
      ]),
    ]);

    const aggMap = new Map(totalsByAccount.map((t) => [String(t._id), t]));
    const trialBalance = accounts.map((acc) => {
      const totals = aggMap.get(String(acc._id)) || { debit: 0, credit: 0 };
      const debit = round2(totals.debit);
      const credit = round2(totals.credit);
      const netBalance = ['asset', 'expense'].includes(acc.type)
        ? round2(debit - credit)
        : round2(credit - debit);
      return { ...acc, debit, credit, netBalance };
    });
    const totalRevenue = round2(
      trialBalance
        .filter((a) => a.type === 'revenue')
        .reduce((s, a) => s + a.netBalance, 0)
    );
    const totalExpense = round2(
      trialBalance
        .filter((a) => a.type === 'expense')
        .reduce((s, a) => s + a.netBalance, 0)
    );
    const totalAssets = round2(
      trialBalance
        .filter((a) => a.type === 'asset')
        .reduce((s, a) => s + a.netBalance, 0)
    );
    const totalLiabilities = round2(
      trialBalance
        .filter((a) => a.type === 'liability')
        .reduce((s, a) => s + a.netBalance, 0)
    );
    const totalEquity = round2(
      trialBalance
        .filter((a) => a.type === 'equity')
        .reduce((s, a) => s + a.netBalance, 0)
    );

    return {
      fxRatesToUsd: FX_TO_USD,
      toUsdSample: toUsd(100, 'EUR'),
      accounts,
      entries,
      trialBalance,
      profitAndLoss: {
        totalRevenue,
        totalExpense,
        netIncome: round2(totalRevenue - totalExpense),
      },
      balanceSheet: {
        totalAssets,
        totalLiabilities,
        totalEquity,
      },
    };
  },

  autoPostLedgerPair: async ({
    debitCode,
    creditCode,
    amount,
    description,
    reference = '',
    actorUserId = null,
  }) => {
    await financeService.ensureDefaultLedgerAccounts();
    const [debitAcc, creditAcc] = await Promise.all([
      LedgerAccount.findOne({ code: debitCode }).lean(),
      LedgerAccount.findOne({ code: creditCode }).lean(),
    ]);
    if (!debitAcc || !creditAcc || amount <= 0) return null;
    return JournalEntry.create({
      entryDate: new Date(),
      reference,
      description,
      lines: [
        { accountId: debitAcc._id, debit: round2(amount), credit: 0 },
        { accountId: creditAcc._id, debit: 0, credit: round2(amount) },
      ],
      createdBy: actorUserId,
    });
  },

  createInvoicePaymentLink: async ({ id, gateway = 'stripe' }) => {
    const invoice = await Invoice.findById(id);
    if (!invoice) throw new ApiError(404, 'Invoice not found.');
    if (!invoice.paymentToken) {
      invoice.paymentToken = crypto.randomBytes(16).toString('hex');
    }
    invoice.paymentGateway = gateway;
    if (invoice.status === 'draft') invoice.status = 'sent';
    await invoice.save();

    return {
      invoiceId: invoice._id,
      invoiceNumber: invoice.invoiceNumber,
      gateway: invoice.paymentGateway,
      paymentToken: invoice.paymentToken,
      paymentUrl: `/pay/invoice/${invoice.paymentToken}`,
      amount: invoice.totalAmount,
      currency: invoice.currency,
    };
  },

  recordInvoicePayment: async ({ id, gateway = 'stripe', paymentReference, actorUser, req }) => {
    const invoice = await Invoice.findById(id);
    if (!invoice) throw new ApiError(404, 'Invoice not found.');
    if (invoice.status === 'paid') return invoice.toObject();

    invoice.status = 'paid';
    invoice.paidAt = new Date();
    invoice.paymentGateway = gateway;
    invoice.paymentReference = paymentReference;
    await invoice.save();

    await financeService.autoPostLedgerPair({
      debitCode: '1000',
      creditCode: '4000',
      amount: invoice.totalAmount,
      description: `Invoice payment received (${invoice.invoiceNumber} via ${gateway})`,
      reference: paymentReference,
      actorUserId: actorUser?._id || null,
    });

    if (actorUser) {
      await recordAuditLog({
        actorId: actorUser._id,
        action: 'INVOICE_PAYMENT_RECORDED',
        targetType: 'Invoice',
        targetId: invoice._id,
        details: { invoiceNumber: invoice.invoiceNumber, gateway, paymentReference },
        req,
      });
    }

    await redisManager.cacheInvalidatePrefix('finance:');
    realtimeHub.emitDomainUpdate('finance', { action: 'invoice_paid', invoiceId: invoice._id });

    return Invoice.findById(invoice._id).populate('departmentId', 'name').lean();
  },

  handlePaymentWebhook: async ({
    paymentToken,
    invoiceNumber,
    paymentReference,
    gateway = 'stripe',
    signature = '',
    rawPayload = {},
  }) => {
    if (env.paymentWebhookSecret) {
      const expected = crypto
        .createHmac('sha256', env.paymentWebhookSecret)
        .update(JSON.stringify(rawPayload))
        .digest('hex');
      const sigBuf = Buffer.from(String(signature || ''), 'utf8');
      const expBuf = Buffer.from(expected, 'utf8');
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        throw new ApiError(401, 'Invalid payment webhook signature.');
      }
    } else if (!paymentToken) {
      throw new ApiError(
        401,
        'paymentToken (or configured PAYMENT_WEBHOOK_SECRET HMAC signature) is required for unauthenticated payment webhooks.'
      );
    }

    const query = paymentToken
      ? { paymentToken }
      : invoiceNumber
      ? { invoiceNumber: String(invoiceNumber).toUpperCase() }
      : null;
    if (!query) throw new ApiError(400, 'paymentToken or invoiceNumber is required.');

    const invoice = await Invoice.findOne(query);
    if (!invoice) throw new ApiError(404, 'Matching invoice not found.');
    return financeService.recordInvoicePayment({
      id: invoice._id,
      gateway,
      paymentReference: paymentReference || `WH-${Date.now()}`,
      actorUser: null,
      req: null,
    });
  },

  listVendorBills: async () => {
    const bills = await VendorBill.find()
      .populate('departmentId', 'name')
      .sort({ dueDate: 1, createdAt: -1 })
      .lean();
    return { bills };
  },

  createVendorBill: async ({ payload, actorUser }) => {
    const subtotal = round2(payload.subtotal);
    const taxAmount = round2((subtotal * (Number(payload.taxRate) || 0)) / 100);
    const totalAmount = round2(subtotal + taxAmount);
    const year = new Date(payload.issueDate).getFullYear() || new Date().getFullYear();
    const billNumber = await nextSequentialDocNumber({
      counterKey: `bill_${year}`,
      prefix: `BILL-${year}`,
      model: VendorBill,
      field: 'billNumber',
    });

    const bill = await VendorBill.create({
      ...payload,
      billNumber,
      issueDate: new Date(payload.issueDate),
      dueDate: new Date(payload.dueDate),
      subtotal,
      taxAmount,
      totalAmount,
      createdBy: actorUser._id,
    });
    return VendorBill.findById(bill._id).populate('departmentId', 'name').lean();
  },

  updateVendorBillStatus: async ({ id, status, actorUser }) => {
    const bill = await VendorBill.findById(id);
    if (!bill) throw new ApiError(404, 'Vendor bill not found.');

    const prevStatus = bill.status;
    bill.status = status;
    if (status === 'paid' && !bill.paidAt) {
      bill.paidAt = new Date();
    }
    await bill.save();

    if (status === 'paid' && prevStatus !== 'paid') {
      await financeService.autoPostLedgerPair({
        debitCode: '5000',
        creditCode: '1000',
        amount: bill.totalAmount,
        description: `Vendor bill paid (${bill.billNumber} - ${bill.vendorName})`,
        reference: bill.billNumber,
        actorUserId: actorUser._id,
      });
    }

    return VendorBill.findById(bill._id).populate('departmentId', 'name').lean();
  },

  listBankTransactions: async () => {
    const transactions = await BankTransaction.find()
      .sort({ transactionDate: -1, createdAt: -1 })
      .limit(200)
      .lean();
    return { transactions };
  },

  importAndAutoReconcileBankCsv: async ({ csvText, currency = 'USD', actorUser }) => {
    const parsed = parseBankCsvLines(csvText, currency);
    if (parsed.length === 0) {
      throw new ApiError(
        400,
        'No valid bank transactions found. Expected CSV format: Date,Description,Amount,Reference'
      );
    }

    const [invoices, bills, expenses] = await Promise.all([
      Invoice.find({ status: { $ne: 'cancelled' } }).lean(),
      VendorBill.find({ status: { $ne: 'cancelled' } }).lean(),
      Expense.find({ status: { $in: ['approved', 'reimbursed'] } }).lean(),
    ]);

    const created = [];
    let autoMatchedCount = 0;

    for (const row of parsed) {
      let match = null;
      if (row.direction === 'credit') {
        const inv = invoices.find(
          (i) =>
            Math.abs(Number(i.totalAmount) - row.amount) < 0.01 &&
            ((row.reference && i.invoiceNumber.includes(row.reference.toUpperCase())) ||
              row.description.toLowerCase().includes(i.clientName.toLowerCase()))
        ) || invoices.find((i) => Math.abs(Number(i.totalAmount) - row.amount) < 0.01);
        if (inv) {
          match = {
            matchedType: 'invoice',
            matchedId: inv._id,
            matchedLabel: `${inv.invoiceNumber} (${inv.clientName})`,
          };
        }
      } else {
        const bill = bills.find((b) => Math.abs(Number(b.totalAmount) - row.amount) < 0.01);
        if (bill) {
          match = {
            matchedType: 'bill',
            matchedId: bill._id,
            matchedLabel: `${bill.billNumber} (${bill.vendorName})`,
          };
        } else {
          const exp = expenses.find((e) => Math.abs(Number(e.amount) - row.amount) < 0.01);
          if (exp) {
            match = {
              matchedType: 'expense',
              matchedId: exp._id,
              matchedLabel: exp.title,
            };
          }
        }
      }

      if (match) autoMatchedCount += 1;

      const tx = await BankTransaction.create({
        ...row,
        status: match ? 'matched' : 'unmatched',
        ...(match || {}),
        ...(match ? { reconciledBy: actorUser._id, reconciledAt: new Date() } : {}),
      });
      created.push(tx.toObject());
    }

    return {
      importedCount: created.length,
      autoMatchedCount,
      transactions: created,
    };
  },

  reconcileBankTransaction: async ({ id, payload, actorUser }) => {
    const tx = await BankTransaction.findById(id);
    if (!tx) throw new ApiError(404, 'Bank transaction not found.');

    tx.status = payload.status;
    if (payload.matchedType !== undefined) tx.matchedType = payload.matchedType;
    if (payload.matchedId !== undefined) tx.matchedId = payload.matchedId;
    if (payload.matchedLabel !== undefined) tx.matchedLabel = payload.matchedLabel;
    tx.reconciledBy = actorUser._id;
    tx.reconciledAt = new Date();
    await tx.save();
    return tx.toObject();
  },

  getTaxSummary: async ({ fiscalYear }) => {
    const targetYear = fiscalYear || new Date().getFullYear();
    return redisManager.cacheRemember(`finance:tax:${targetYear}`, 20, async () => {
      const yearStart = new Date(Date.UTC(targetYear, 0, 1));
      const yearEnd = new Date(Date.UTC(targetYear, 11, 31, 23, 59, 59, 999));

      const [invoices, bills, payslips] = await Promise.all([
        Invoice.find({ issueDate: { $gte: yearStart, $lte: yearEnd } }).lean(),
        VendorBill.find({ issueDate: { $gte: yearStart, $lte: yearEnd } }).lean(),
        Payslip.find({ year: targetYear }).lean(),
      ]);

      return {
        fiscalYear: targetYear,
        ...computeTaxSummary({ invoices, bills, payslips }),
      };
    });
  },
};

export default financeService;
