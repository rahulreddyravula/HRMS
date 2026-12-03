import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import { buildPayslipPdf } from '../../utils/pdfGenerator.js';
import payrollService from './payroll.service.js';

export const payrollController = {
  listSalaryStructures: asyncHandler(async (req, res) => {
    const structures = await payrollService.listSalaryStructures();
    return ApiResponse.send(res, 200, 'Salary structures retrieved successfully', {
      structures,
    });
  }),

  upsertSalaryStructure: asyncHandler(async (req, res) => {
    const structure = await payrollService.upsertSalaryStructure({
      employeeId: req.params.employeeId,
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Salary structure saved successfully', {
      structure,
    });
  }),

  runMonthlyPayroll: asyncHandler(async (req, res) => {
    const result = await payrollService.runMonthlyPayroll({
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 201, 'Payroll run completed successfully', result);
  }),

  listMyPayslips: asyncHandler(async (req, res) => {
    const result = await payrollService.listMyPayslips({
      actorEmployee: req.employee,
      query: req.validatedQuery || req.query,
    });
    return ApiResponse.send(res, 200, 'Personal payslips retrieved successfully', result);
  }),

  listPayslips: asyncHandler(async (req, res) => {
    const result = await payrollService.listPayslips({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Payslips retrieved successfully', result);
  }),

  getPayslipById: asyncHandler(async (req, res) => {
    const payslip = await payrollService.getPayslipById({
      id: req.params.id,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Payslip retrieved successfully', { payslip });
  }),

  downloadPayslipPdf: asyncHandler(async (req, res) => {
    const payslip = await payrollService.getPayslipById({
      id: req.params.id,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    const pdfBuffer = buildPayslipPdf(payslip);
    const filename = `payslip-${payslip.year}-${String(payslip.month).padStart(2, '0')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(pdfBuffer);
  }),

  updatePayslipStatus: asyncHandler(async (req, res) => {
    const payslip = await payrollService.updatePayslipStatus({
      id: req.params.id,
      status: req.body.status,
      notes: req.body.notes,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Payslip status updated successfully', { payslip });
  }),

  lockPayrollBatch: asyncHandler(async (req, res) => {
    const result = await payrollService.lockPayrollBatch({
      month: req.body.month,
      year: req.body.year,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Payroll batch locked successfully', result);
  }),

  rollbackPayrollBatch: asyncHandler(async (req, res) => {
    const result = await payrollService.rollbackPayrollBatch({
      month: req.body.month,
      year: req.body.year,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Payroll batch rolled back successfully', result);
  }),

  exportBankPayoutCsv: asyncHandler(async (req, res) => {
    const q = req.validatedQuery || req.query;
    const csv = await payrollService.exportBankPayoutCsv({
      month: Number(q.month),
      year: Number(q.year),
    });
    const filename = `bank-payout-${q.year}-${String(q.month).padStart(2, '0')}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(csv);
  }),
};

export default payrollController;
