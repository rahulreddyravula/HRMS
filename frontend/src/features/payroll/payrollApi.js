import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getSalaryStructures = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.PAYROLL.STRUCTURES);
  return data;
};

export const upsertSalaryStructure = async (employeeId, payload) => {
  const { data } = await apiClient.put(
    API_ENDPOINTS.PAYROLL.STRUCTURE_BY_EMPLOYEE(employeeId),
    payload
  );
  return data;
};

export const runMonthlyPayroll = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.PAYROLL.RUN, payload);
  return data;
};

export const lockPayrollBatch = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.PAYROLL.LOCK_BATCH, payload);
  return data;
};

export const rollbackPayrollBatch = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.PAYROLL.ROLLBACK_BATCH, payload);
  return data;
};

export const downloadBankPayoutCsv = async ({ month, year }) => {
  const response = await apiClient.get(API_ENDPOINTS.PAYROLL.BANK_EXPORT, {
    params: { month, year },
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bank-payout-${year}-${String(month).padStart(2, '0')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const getMyPayslips = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.PAYROLL.MY_PAYSLIPS, { params });
  return data;
};

export const getPayslips = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.PAYROLL.PAYSLIPS, { params });
  return data;
};

export const getPayslipById = async (id) => {
  const { data } = await apiClient.get(API_ENDPOINTS.PAYROLL.PAYSLIP_BY_ID(id));
  return data;
};

export const updatePayslipStatus = async (id, payload) => {
  const { data } = await apiClient.patch(
    API_ENDPOINTS.PAYROLL.PAYSLIP_STATUS(id),
    payload
  );
  return data;
};

export const downloadPayslipPdf = async (id, filename = 'payslip.pdf') => {
  const response = await apiClient.get(API_ENDPOINTS.PAYROLL.PAYSLIP_PDF(id), {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
