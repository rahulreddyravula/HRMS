import { z } from 'zod';
import { dateKeySchema, objectIdSchema } from '../../utils/commonSchemas.js';
import { HOLIDAY_TYPES } from './holiday.model.js';

export const createHolidayValidation = {
  body: z.object({
    name: z.string().trim().min(2).max(120),
    dateKey: dateKeySchema,
    type: z.enum(HOLIDAY_TYPES).default('public'),
    description: z.string().trim().max(300).optional().default(''),
  }),
};

export const holidayIdValidation = {
  params: z.object({ id: objectIdSchema }),
};

export const createShiftValidation = {
  body: z.object({
    name: z.string().trim().min(2).max(100),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
    graceMinutes: z.coerce.number().int().min(0).max(120).default(15),
    workDays: z.array(z.string().trim().min(2).max(10)).min(1).default(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']),
    departmentId: objectIdSchema.optional().nullable(),
    assignedEmployees: z.array(objectIdSchema).optional().default([]),
  }),
};

export const assignShiftValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    assignedEmployees: z.array(objectIdSchema),
  }),
};
