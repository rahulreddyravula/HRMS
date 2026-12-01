import { z } from 'zod';
import { ATTENDANCE_STATUSES } from './attendance.model.js';
import {
  dateKeySchema,
  objectIdSchema,
  paginationQuerySchema,
} from '../../utils/commonSchemas.js';

export const checkInValidation = {
  body: z
    .object({
      notes: z.string().trim().max(500).optional(),
    })
    .strict()
    .optional()
    .default({}),
};

export const checkOutValidation = {
  body: z
    .object({
      notes: z.string().trim().max(500).optional(),
    })
    .strict()
    .optional()
    .default({}),
};

export const attendanceIdValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const correctAttendanceValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      checkIn: z.coerce.date().optional(),
      checkOut: z.coerce.date().nullable().optional(),
      status: z.enum(ATTENDANCE_STATUSES).optional(),
      notes: z.string().trim().max(500).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for attendance correction',
    }),
};

export const listAttendanceValidation = {
  query: z.object({
    ...paginationQuerySchema,
    employeeId: objectIdSchema.optional(),
    departmentId: objectIdSchema.optional(),
    dateKey: dateKeySchema.optional(),
    startDate: dateKeySchema.optional(),
    endDate: dateKeySchema.optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    status: z.enum(ATTENDANCE_STATUSES).optional(),
  }),
};
