import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../utils/commonSchemas.js';
import { EXPENSE_CATEGORIES, EXPENSE_STATUSES } from './expense.model.js';
import { INVOICE_STATUSES } from './invoice.model.js';
import { ACCOUNT_TYPES } from './ledgerAccount.model.js';
import { BILL_CATEGORIES, BILL_STATUSES } from './vendorBill.model.js';
import { RECONCILIATION_STATUSES } from './bankTransaction.model.js';

export const createExpenseValidation = {
  body: z.object({
    title: z.string().trim().min(3).max(160),
    category: z.enum(EXPENSE_CATEGORIES).default('other'),
    amount: z.coerce.number().positive().max(10000000),
    currency: z.string().trim().min(3).max(10).default('USD'),
    expenseDate: z.string().trim().min(4),
    description: z.string().trim().max(1000).optional().default(''),
    receiptRef: z.string().trim().max(200).optional().default(''),
    departmentId: objectIdSchema.optional(),
  }),
};

export const listExpensesValidation = {
  query: z.object({
    page: paginationQuerySchema.page,
    limit: paginationQuerySchema.limit,
    status: z.enum(EXPENSE_STATUSES).optional(),
    category: z.enum(EXPENSE_CATEGORIES).optional(),
    departmentId: objectIdSchema.optional(),
  }),
};

export const updateExpenseStatusValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    status: z.enum(EXPENSE_STATUSES),
    reviewComment: z.string().trim().max(500).optional().default(''),
  }),
};

export const upsertBudgetValidation = {
  body: z.object({
    departmentId: objectIdSchema,
    fiscalYear: z.coerce.number().int().min(2020).max(2100),
    quarter: z.enum(['Q1', 'Q2', 'Q3', 'Q4', 'ANNUAL']).default('ANNUAL'),
    allocatedAmount: z.coerce.number().min(0).max(100000000),
    currency: z.string().trim().min(3).max(10).default('USD'),
    notes: z.string().trim().max(500).optional().default(''),
  }),
};

export const listBudgetsValidation = {
  query: z.object({
    fiscalYear: z.coerce.number().int().min(2020).max(2100).optional(),
    departmentId: objectIdSchema.optional(),
  }),
};

export const createInvoiceValidation = {
  body: z.object({
    clientName: z.string().trim().min(2).max(160),
    clientEmail: z.string().trim().email().or(z.literal('')).optional().default(''),
    departmentId: objectIdSchema.optional().nullable(),
    issueDate: z.string().trim().min(4),
    dueDate: z.string().trim().min(4),
    taxRate: z.coerce.number().min(0).max(50).default(0),
    currency: z.string().trim().min(3).max(10).default('USD'),
    status: z.enum(INVOICE_STATUSES).default('draft'),
    isRecurring: z.boolean().optional().default(false),
    recurrenceInterval: z.enum(['monthly', 'quarterly', 'yearly', 'none']).optional().default('none'),
    notes: z.string().trim().max(500).optional().default(''),
    items: z
      .array(
        z.object({
          description: z.string().trim().min(1).max(200),
          quantity: z.coerce.number().min(1).max(100000),
          unitPrice: z.coerce.number().min(0).max(10000000),
        })
      )
      .min(1),
  }),
};

export const listInvoicesValidation = {
  query: z.object({
    page: paginationQuerySchema.page,
    limit: paginationQuerySchema.limit,
    status: z.enum(INVOICE_STATUSES).optional(),
  }),
};

export const updateInvoiceStatusValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    status: z.enum(INVOICE_STATUSES),
  }),
};

export const invoiceIdValidation = {
  params: z.object({ id: objectIdSchema }),
};

export const createLedgerAccountValidation = {
  body: z.object({
    code: z.string().trim().min(2).max(20),
    name: z.string().trim().min(2).max(120),
    type: z.enum(ACCOUNT_TYPES),
    description: z.string().trim().max(300).optional().default(''),
  }),
};

export const createJournalEntryValidation = {
  body: z.object({
    entryDate: z.string().trim().min(4),
    reference: z.string().trim().max(80).optional().default(''),
    description: z.string().trim().min(2).max(300),
    lines: z
      .array(
        z.object({
          accountId: objectIdSchema,
          debit: z.coerce.number().min(0).default(0),
          credit: z.coerce.number().min(0).default(0),
        })
      )
      .min(2),
  }),
};

export const createPaymentLinkValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      gateway: z.enum(['stripe', 'razorpay', 'manual']).default('stripe'),
    })
    .optional()
    .default({}),
};

export const recordPaymentValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    gateway: z.enum(['stripe', 'razorpay', 'manual']).default('stripe'),
    paymentReference: z.string().trim().min(2).max(120),
  }),
};

export const createVendorBillValidation = {
  body: z.object({
    vendorName: z.string().trim().min(2).max(160),
    vendorEmail: z.string().trim().email().or(z.literal('')).optional().default(''),
    category: z.enum(BILL_CATEGORIES).default('software'),
    departmentId: objectIdSchema.optional().nullable(),
    issueDate: z.string().trim().min(4),
    dueDate: z.string().trim().min(4),
    subtotal: z.coerce.number().min(0).max(10000000),
    taxRate: z.coerce.number().min(0).max(50).default(0),
    currency: z.string().trim().min(3).max(10).default('USD'),
    notes: z.string().trim().max(500).optional().default(''),
  }),
};

export const updateVendorBillStatusValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    status: z.enum(BILL_STATUSES),
  }),
};

export const importBankCsvValidation = {
  body: z.object({
    csvText: z.string().trim().min(5).max(500000),
    currency: z.string().trim().min(3).max(10).default('USD'),
  }),
};

export const reconcileBankTxValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    status: z.enum(RECONCILIATION_STATUSES),
    matchedType: z.enum(['invoice', 'bill', 'expense']).optional().nullable(),
    matchedId: objectIdSchema.optional().nullable(),
    matchedLabel: z.string().trim().max(160).optional(),
  }),
};
