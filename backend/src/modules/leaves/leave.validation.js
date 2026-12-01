import { z } from 'zod';
import { LEAVE_STATUSES, LEAVE_TYPES } from './leave.model.js';
import {
  dateKeySchema,
  objectIdSchema,
  paginationQuerySchema,
} from '../../utils/commonSchemas.js';

export const applyLeaveValidation = {
  body: z
    .object({
      leaveType: z.enum(LEAVE_TYPES),
      startDateKey: dateKeySchema,
      endDateKey: dateKeySchema,
      reason: z
        .string()
        .trim()
        .min(3, 'Reason must be at least 3 characters long')
        .max(1000, 'Reason cannot exceed 1000 characters'),
    })
    .strict()
    .refine((data) => data.endDateKey >= data.startDateKey, {
      message: 'End date cannot be earlier than start date',
      path: ['endDateKey'],
    }),
};

export const leaveIdValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const reviewLeaveValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      reviewComment: z.string().trim().max(500).optional().default(''),
    })
    .strict()
    .optional()
    .default({ reviewComment: '' }),
};

export const listLeavesValidation = {
  query: z.object({
    ...paginationQuerySchema,
    status: z.enum(LEAVE_STATUSES).optional(),
    leaveType: z.enum(LEAVE_TYPES).optional(),
    employeeId: objectIdSchema.optional(),
    departmentId: objectIdSchema.optional(),
    startDate: dateKeySchema.optional(),
    endDate: dateKeySchema.optional(),
  }),
};
