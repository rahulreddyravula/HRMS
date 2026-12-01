import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../utils/commonSchemas.js';

export const createDepartmentValidation = {
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, 'Department name must be at least 2 characters')
        .max(100, 'Department name cannot exceed 100 characters'),
      description: z.string().trim().max(500).optional().default(''),
      departmentHead: objectIdSchema.nullable().optional(),
      isActive: z.boolean().optional().default(true),
    })
    .strict(),
};

export const updateDepartmentValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().max(500).optional(),
      departmentHead: objectIdSchema.nullable().optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const assignDepartmentHeadValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      departmentHead: objectIdSchema.nullable(),
    })
    .strict(),
};

export const departmentIdValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listDepartmentsValidation = {
  query: z.object({
    ...paginationQuerySchema,
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
    search: z.string().trim().max(64).optional(),
    isActive: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
  }),
};

export const departmentEmployeesValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  query: z.object({
    ...paginationQuerySchema,
    employmentStatus: z
      .enum(['active', 'on_leave', 'probation', 'inactive', 'terminated'])
      .optional(),
  }),
};
