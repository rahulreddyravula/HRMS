import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../utils/commonSchemas.js';

export const listNotificationsValidation = {
  query: z.object({
    page: paginationQuerySchema.page,
    limit: paginationQuerySchema.limit,
    isRead: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};

export const markNotificationReadValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
};
