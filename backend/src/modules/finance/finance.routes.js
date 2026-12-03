import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import financeController from './finance.controller.js';
import {
  createExpenseValidation,
  createInvoiceValidation,
  createJournalEntryValidation,
  createLedgerAccountValidation,
  createPaymentLinkValidation,
  createVendorBillValidation,
  importBankCsvValidation,
  invoiceIdValidation,
  listBudgetsValidation,
  listExpensesValidation,
  listInvoicesValidation,
  reconcileBankTxValidation,
  recordPaymentValidation,
  updateExpenseStatusValidation,
  updateInvoiceStatusValidation,
  updateVendorBillStatusValidation,
  upsertBudgetValidation,
} from './finance.validation.js';

const router = Router();

router.post('/webhooks/payment', financeController.handlePaymentWebhook);

router.use(authenticate);

router.get(
  '/summary',
  authorize('admin', 'hr'),
  financeController.getFinancialSummary
);

router.post(
  '/expenses',
  validate(createExpenseValidation),
  financeController.createExpense
);
router.get(
  '/expenses/my',
  validate(listExpensesValidation),
  financeController.listMyExpenses
);
router.get(
  '/expenses',
  authorize('admin', 'hr', 'manager'),
  validate(listExpensesValidation),
  financeController.listExpenses
);
router.patch(
  '/expenses/:id/status',
  authorize('admin', 'hr', 'manager'),
  validate(updateExpenseStatusValidation),
  financeController.updateExpenseStatus
);

router.get(
  '/budgets',
  authorize('admin', 'hr'),
  validate(listBudgetsValidation),
  financeController.listBudgets
);
router.put(
  '/budgets',
  authorize('admin', 'hr'),
  validate(upsertBudgetValidation),
  financeController.upsertBudget
);

router.get(
  '/invoices',
  authorize('admin', 'hr'),
  validate(listInvoicesValidation),
  financeController.listInvoices
);
router.post(
  '/invoices',
  authorize('admin', 'hr'),
  validate(createInvoiceValidation),
  financeController.createInvoice
);
router.patch(
  '/invoices/:id/status',
  authorize('admin', 'hr'),
  validate(updateInvoiceStatusValidation),
  financeController.updateInvoiceStatus
);
router.get(
  '/invoices/:id/pdf',
  authorize('admin', 'hr'),
  validate(invoiceIdValidation),
  financeController.downloadInvoicePdf
);
router.post(
  '/invoices/process-recurring',
  authorize('admin', 'hr'),
  financeController.processRecurringInvoices
);

router.get('/ledger/accounts', authorize('admin', 'hr'), financeController.listLedgerAccounts);
router.post(
  '/ledger/accounts',
  authorize('admin', 'hr'),
  validate(createLedgerAccountValidation),
  financeController.createLedgerAccount
);
router.post(
  '/ledger/entries',
  authorize('admin', 'hr'),
  validate(createJournalEntryValidation),
  financeController.createJournalEntry
);
router.get('/ledger/statements', authorize('admin', 'hr'), financeController.getLedgerStatements);

router.post(
  '/invoices/:id/payment-link',
  authorize('admin', 'hr'),
  validate(createPaymentLinkValidation),
  financeController.createInvoicePaymentLink
);
router.post(
  '/invoices/:id/record-payment',
  authorize('admin', 'hr'),
  validate(recordPaymentValidation),
  financeController.recordInvoicePayment
);

router.get('/bills', authorize('admin', 'hr'), financeController.listVendorBills);
router.post(
  '/bills',
  authorize('admin', 'hr'),
  validate(createVendorBillValidation),
  financeController.createVendorBill
);
router.patch(
  '/bills/:id/status',
  authorize('admin', 'hr'),
  validate(updateVendorBillStatusValidation),
  financeController.updateVendorBillStatus
);

router.get(
  '/bank-transactions',
  authorize('admin', 'hr'),
  financeController.listBankTransactions
);
router.post(
  '/bank-transactions/import',
  authorize('admin', 'hr'),
  validate(importBankCsvValidation),
  financeController.importBankCsv
);
router.patch(
  '/bank-transactions/:id/reconcile',
  authorize('admin', 'hr'),
  validate(reconcileBankTxValidation),
  financeController.reconcileBankTx
);

router.get('/tax-summary', authorize('admin', 'hr'), financeController.getTaxSummary);

export default router;
