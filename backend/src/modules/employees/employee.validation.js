import { z } from 'zod';
import { EMPLOYMENT_STATUSES } from './employee.model.js';
import { USER_ROLES } from '../users/user.model.js';
import {
  objectIdSchema,
  paginationQuerySchema,
  safeImageUrlSchema,
  strongPasswordSchema,
} from '../../utils/commonSchemas.js';

export const createEmployeeValidation = {
  body: z
    .object({
      employeeCode: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9-]{3,20}$/, 'Employee code must be 3-20 alphanumeric/hyphen characters')
        .optional(),
      email: z.string().trim().email('Valid email is required').max(254).toLowerCase(),
      password: strongPasswordSchema,
      role: z.enum(USER_ROLES).default('employee'),
      firstName: z.string().trim().min(1, 'First name is required').max(60),
      lastName: z.string().trim().min(1, 'Last name is required').max(60),
      phone: z.string().trim().max(25).optional().default(''),
      departmentId: objectIdSchema,
      designation: z.string().trim().min(2, 'Designation is required').max(100),
      reportingManagerId: objectIdSchema.nullable().optional(),
      joiningDate: z.coerce.date(),
      employmentStatus: z.enum(EMPLOYMENT_STATUSES).default('active'),
      profileImage: safeImageUrlSchema.nullable().optional(),
      leaveBalance: z
        .object({
          casual: z.number().int().min(0).max(60).optional(),
          sick: z.number().int().min(0).max(60).optional(),
          earned: z.number().int().min(0).max(120).optional(),
        })
        .strict()
        .optional(),
    })
    .strict(),
};

export const updateEmployeeValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      firstName: z.string().trim().min(1).max(60).optional(),
      lastName: z.string().trim().min(1).max(60).optional(),
      phone: z.string().trim().max(25).optional(),
      departmentId: objectIdSchema.optional(),
      designation: z.string().trim().min(2).max(100).optional(),
      reportingManagerId: objectIdSchema.nullable().optional(),
      joiningDate: z.coerce.date().optional(),
      employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
      profileImage: safeImageUrlSchema.nullable().optional(),
      leaveBalance: z
        .object({
          casual: z.number().int().min(0).max(60).optional(),
          sick: z.number().int().min(0).max(60).optional(),
          earned: z.number().int().min(0).max(120).optional(),
        })
        .strict()
        .optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};

export const employeeIdValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listEmployeesValidation = {
  query: z.object({
    ...paginationQuerySchema,
    search: z.string().trim().max(64).optional(),
    departmentId: objectIdSchema.optional(),
    designation: z.string().trim().max(64).optional(),
    employmentStatus: z.enum(EMPLOYMENT_STATUSES).optional(),
  }),
};
