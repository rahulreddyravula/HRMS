import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import { buildInvoicePdf } from '../../utils/pdfGenerator.js';
import financeService from './finance.service.js';

export const financeController = {
  getFinancialSummary: asyncHandler(async (req, res) => {
    const year = req.query.fiscalYear ? Number(req.query.fiscalYear) : undefined;
    const summary = await financeService.getFinancialSummary({ fiscalYear: year });
    return ApiResponse.send(res, 200, 'Financial summary retrieved successfully', summary);
  }),

  createExpense: asyncHandler(async (req, res) => {
    const expense = await financeService.createExpense({
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 201, 'Expense claim submitted successfully', { expense });
  }),

  listMyExpenses: asyncHandler(async (req, res) => {
    const result = await financeService.listMyExpenses({
      actorEmployee: req.employee,
      query: req.validatedQuery || req.query,
    });
    return ApiResponse.send(res, 200, 'Personal expenses retrieved successfully', result);
  }),

  listExpenses: asyncHandler(async (req, res) => {
    const result = await financeService.listExpenses({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Expense claims retrieved successfully', result);
  }),

  updateExpenseStatus: asyncHandler(async (req, res) => {
    const expense = await financeService.updateExpenseStatus({
      id: req.params.id,
      status: req.body.status,
      reviewComment: req.body.reviewComment,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Expense claim updated successfully', { expense });
  }),

  upsertBudget: asyncHandler(async (req, res) => {
    const budget = await financeService.upsertBudget({
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Department budget saved successfully', { budget });
  }),

  listBudgets: asyncHandler(async (req, res) => {
    const result = await financeService.listBudgets({
      query: req.validatedQuery || req.query,
    });
    return ApiResponse.send(res, 200, 'Budgets retrieved successfully', result);
  }),

  createInvoice: asyncHandler(async (req, res) => {
    const invoice = await financeService.createInvoice({
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 201, 'Invoice created successfully', { invoice });
  }),

  listInvoices: asyncHandler(async (req, res) => {
    const result = await financeService.listInvoices({
      query: req.validatedQuery || req.query,
    });
    return ApiResponse.send(res, 200, 'Invoices retrieved successfully', result);
  }),

  updateInvoiceStatus: asyncHandler(async (req, res) => {
    const invoice = await financeService.updateInvoiceStatus({
      id: req.params.id,
      status: req.body.status,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Invoice status updated successfully', { invoice });
  }),

  downloadInvoicePdf: asyncHandler(async (req, res) => {
    const invoice = await financeService.getInvoiceById({ id: req.params.id });
    const pdfBuffer = buildInvoicePdf(invoice);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${invoice.invoiceNumber}.pdf"`
    );
    return res.send(pdfBuffer);
  }),

  processRecurringInvoices: asyncHandler(async (req, res) => {
    const result = await financeService.processRecurringInvoices({ actorUser: req.user });
    return ApiResponse.send(res, 200, 'Recurring invoices processed', result);
  }),

  listLedgerAccounts: asyncHandler(async (req, res) => {
    const result = await financeService.listLedgerAccounts();
    return ApiResponse.send(res, 200, 'Ledger accounts retrieved', result);
  }),

  createLedgerAccount: asyncHandler(async (req, res) => {
    const account = await financeService.createLedgerAccount({ payload: req.body });
    return ApiResponse.send(res, 201, 'Ledger account created', { account });
  }),

  createJournalEntry: asyncHandler(async (req, res) => {
    const entry = await financeService.createJournalEntry({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Journal entry posted', { entry });
  }),

  getLedgerStatements: asyncHandler(async (req, res) => {
    const result = await financeService.getLedgerStatements();
    return ApiResponse.send(res, 200, 'Financial statements retrieved', result);
  }),

  createInvoicePaymentLink: asyncHandler(async (req, res) => {
    const link = await financeService.createInvoicePaymentLink({
      id: req.params.id,
      gateway: req.body?.gateway || 'stripe',
    });
    return ApiResponse.send(res, 200, 'Payment link generated', link);
  }),

  recordInvoicePayment: asyncHandler(async (req, res) => {
    const invoice = await financeService.recordInvoicePayment({
      id: req.params.id,
      gateway: req.body.gateway,
      paymentReference: req.body.paymentReference,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Invoice payment recorded & posted to ledger', {
      invoice,
    });
  }),

  handlePaymentWebhook: asyncHandler(async (req, res) => {
    const invoice = await financeService.handlePaymentWebhook({
      paymentToken: req.body?.paymentToken,
      invoiceNumber: req.body?.invoiceNumber,
      paymentReference: req.body?.paymentReference,
      gateway: req.body?.gateway || 'stripe',
      signature: req.headers['x-webhook-signature'] || '',
      rawPayload: req.body,
    });
    return ApiResponse.send(res, 200, 'Webhook payment reconciled', { invoice });
  }),

  listVendorBills: asyncHandler(async (req, res) => {
    const result = await financeService.listVendorBills();
    return ApiResponse.send(res, 200, 'Vendor bills retrieved', result);
  }),

  createVendorBill: asyncHandler(async (req, res) => {
    const bill = await financeService.createVendorBill({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Vendor bill recorded', { bill });
  }),

  updateVendorBillStatus: asyncHandler(async (req, res) => {
    const bill = await financeService.updateVendorBillStatus({
      id: req.params.id,
      status: req.body.status,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 200, 'Vendor bill status updated', { bill });
  }),

  listBankTransactions: asyncHandler(async (req, res) => {
    const result = await financeService.listBankTransactions();
    return ApiResponse.send(res, 200, 'Bank transactions retrieved', result);
  }),

  importBankCsv: asyncHandler(async (req, res) => {
    const result = await financeService.importAndAutoReconcileBankCsv({
      csvText: req.body.csvText,
      currency: req.body.currency,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Bank statement imported & auto-matched', result);
  }),

  reconcileBankTx: asyncHandler(async (req, res) => {
    const transaction = await financeService.reconcileBankTransaction({
      id: req.params.id,
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 200, 'Bank transaction updated', { transaction });
  }),

  getTaxSummary: asyncHandler(async (req, res) => {
    const year = req.query.fiscalYear ? Number(req.query.fiscalYear) : undefined;
    const summary = await financeService.getTaxSummary({ fiscalYear: year });
    return ApiResponse.send(res, 200, 'Tax summary retrieved', summary);
  }),
};

export default financeController;
