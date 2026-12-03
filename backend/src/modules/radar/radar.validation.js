import { z } from 'zod';
import { objectIdSchema } from '../../utils/commonSchemas.js';

export const getRadarValidation = {
  query: z.object({
    windowDays: z.coerce.number().int().min(7).max(90).default(30),
    lookaheadDays: z.coerce.number().int().min(7).max(90).default(30),
  }),
};

export const sendNudgeValidation = {
  params: z.object({
    employeeId: objectIdSchema,
  }),
  body: z.object({
    message: z
      .string()
      .trim()
      .min(5)
      .max(500)
      .default(
        'Your recent workload and hours look heavy. Consider taking a breather or scheduling time off.'
      ),
  }),
};

export const rebalanceWorkloadValidation = {
  body: z.object({
    fromEmployeeId: objectIdSchema,
    toEmployeeId: objectIdSchema,
    taskIds: z.array(objectIdSchema).max(20).optional().default([]),
    note: z.string().trim().max(300).optional().default(''),
  }),
};
