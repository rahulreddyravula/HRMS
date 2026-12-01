import { z } from 'zod';
import { USER_ROLES } from './user.model.js';
import { objectIdSchema, paginationQuerySchema } from '../../utils/commonSchemas.js';

export const listUsersValidation = {
  query: z.object({
    ...paginationQuerySchema,
    role: z.enum(USER_ROLES).optional(),
    isActive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    search: z.string().trim().max(64).optional(),
  }),
};

export const getUserByIdValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const updateUserStatusValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      isActive: z.boolean(),
    })
    .strict(),
};

export const updateUserRoleValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      role: z.enum(USER_ROLES),
    })
    .strict(),
};
