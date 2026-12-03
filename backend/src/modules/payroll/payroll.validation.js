import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../utils/commonSchemas.js';
import { PAYSLIP_STATUSES } from './payslip.model.js';

export const upsertSalaryStructureValidation = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z.object({
    baseSalary: z.coerce.number().min(0).max(10000000),
    hra: z.coerce.number().min(0).max(10000000).default(0),
    allowances: z.coerce.number().min(0).max(10000000).default(0),
    pfDeduction: z.coerce.number().min(0).max(1000000).default(0),
    taxRate: z.coerce.number().min(0).max(60).default(10),
    taxMode: z.enum(['progressive', 'flat']).default('progressive'),
    overtimeHourlyRate: z.coerce.number().min(0).max(100000).default(0),
    currency: z.string().trim().min(3).max(10).default('USD'),
    bankName: z.string().trim().max(100).optional().default(''),
    bankAccountNumber: z.string().trim().max(34).optional().default(''),
    ifscOrRoutingCode: z.string().trim().max(20).optional().default(''),
    bankAccountLast4: z
      .string()
      .trim()
      .regex(/^(\d{4})?$/, 'Must be 4 digits')
      .optional()
      .default(''),
  }),
};

export const batchMonthYearValidation = {
  body: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2020).max(2100),
  }),
};

export const bankExportValidation = {
  query: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2020).max(2100),
  }),
};

export const runPayrollValidation = {
  body: z.object({
    month: z.coerce.number().int().min(1).max(12),
    year: z.coerce.number().int().min(2020).max(2100),
    employeeId: objectIdSchema.optional(),
    bonus: z.coerce.number().min(0).max(10000000).default(0),
    otherDeductions: z.coerce.number().min(0).max(10000000).default(0),
    notes: z.string().trim().max(500).optional().default(''),
  }),
};

export const listPayslipsValidation = {
  query: z.object({
    page: paginationQuerySchema.page,
    limit: paginationQuerySchema.limit,
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2020).max(2100).optional(),
    status: z.enum(PAYSLIP_STATUSES).optional(),
    employeeId: objectIdSchema.optional(),
  }),
};

export const payslipIdValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const updatePayslipStatusValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    status: z.enum(PAYSLIP_STATUSES),
    notes: z.string().trim().max(500).optional(),
  }),
};
