import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getFinancialSummary = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.SUMMARY, { params });
  return data;
};

export const createExpense = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.FINANCE.EXPENSES, payload);
  return data;
};

export const getMyExpenses = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.MY_EXPENSES, { params });
  return data;
};

export const getExpenses = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.EXPENSES, { params });
  return data;
};

export const updateExpenseStatus = async (id, payload) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.FINANCE.EXPENSE_STATUS(id), payload);
  return data;
};

export const getBudgets = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.BUDGETS, { params });
  return data;
};

export const upsertBudget = async (payload) => {
  const { data } = await apiClient.put(API_ENDPOINTS.FINANCE.BUDGETS, payload);
  return data;
};

export const getInvoices = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.INVOICES, { params });
  return data;
};

export const createInvoice = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.FINANCE.INVOICES, payload);
  return data;
};

export const updateInvoiceStatus = async (id, payload) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.FINANCE.INVOICE_STATUS(id), payload);
  return data;
};

export const downloadInvoicePdf = async (id, invoiceNumber = 'invoice') => {
  const response = await apiClient.get(API_ENDPOINTS.FINANCE.INVOICE_PDF(id), {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${invoiceNumber}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const processRecurringInvoices = async () => {
  const { data } = await apiClient.post(API_ENDPOINTS.FINANCE.PROCESS_RECURRING);
  return data;
};

export const getLedgerStatements = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.LEDGER_STATEMENTS);
  return data;
};

export const createJournalEntry = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.FINANCE.JOURNAL_ENTRIES, payload);
  return data;
};

export const createInvoicePaymentLink = async (id, gateway = 'stripe') => {
  const { data } = await apiClient.post(API_ENDPOINTS.FINANCE.INVOICE_PAYMENT_LINK(id), {
    gateway,
  });
  return data;
};

export const recordInvoicePayment = async (id, payload) => {
  const { data } = await apiClient.post(
    API_ENDPOINTS.FINANCE.INVOICE_RECORD_PAYMENT(id),
    payload
  );
  return data;
};

export const getVendorBills = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.BILLS);
  return data;
};

export const createVendorBill = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.FINANCE.BILLS, payload);
  return data;
};

export const updateVendorBillStatus = async (id, status) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.FINANCE.BILL_STATUS(id), { status });
  return data;
};

export const getBankTransactions = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.BANK_TRANSACTIONS);
  return data;
};

export const importBankCsv = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.FINANCE.BANK_IMPORT, payload);
  return data;
};

export const reconcileBankTx = async (id, payload) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.FINANCE.BANK_RECONCILE(id), payload);
  return data;
};

export const getTaxSummary = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.FINANCE.TAX_SUMMARY, { params });
  return data;
};
