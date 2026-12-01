import { z } from 'zod';
import { dateKeySchema, objectIdSchema } from '../../utils/commonSchemas.js';
import { EMPLOYMENT_STATUSES } from '../employees/employee.model.js';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../leaves/leave.model.js';

export const attendanceReportValidation = {
  query: z.object({
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    startDate: dateKeySchema.optional(),
    endDate: dateKeySchema.optional(),
    departmentId: objectIdSchema.optional(),
    employeeId: objectIdSchema.optional(),
  }),
};

export const employeesReportValidation = {
  query: z.object({
    departmentId: objectIdSchema.optional(),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  }),
};

export const leavesReportValidation = {
  query: z.object({
    startDate: dateKeySchema.optional(),
    endDate: dateKeySchema.optional(),
    status: z.enum(LEAVE_STATUSES).optional(),
    leaveType: z.enum(LEAVE_TYPES).optional(),
    departmentId: objectIdSchema.optional(),
  }),
};
