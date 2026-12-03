import { z } from 'zod';
import { objectIdSchema } from '../../utils/commonSchemas.js';
import { CANDIDATE_STAGES } from './candidate.model.js';
import { EMPLOYMENT_TYPES, JOB_STATUSES } from './jobPosting.model.js';
import { COURSE_CATEGORIES } from './course.model.js';
import { ENROLLMENT_STATUSES } from './enrollment.model.js';
import { ASSET_CATEGORIES, ASSET_STATUSES } from './asset.model.js';

export const createJobValidation = {
  body: z.object({
    title: z.string().trim().min(2).max(160),
    departmentId: objectIdSchema,
    location: z.string().trim().max(120).default('Remote / Hybrid'),
    employmentType: z.enum(EMPLOYMENT_TYPES).default('full_time'),
    openings: z.coerce.number().int().min(1).max(100).default(1),
    salaryRange: z.string().trim().max(80).optional().default(''),
    description: z.string().trim().max(2000).optional().default(''),
    status: z.enum(JOB_STATUSES).default('open'),
  }),
};

export const createCandidateValidation = {
  body: z.object({
    jobId: objectIdSchema,
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().toLowerCase(),
    phone: z.string().trim().max(30).optional().default(''),
    stage: z.enum(CANDIDATE_STAGES).default('applied'),
    rating: z.coerce.number().min(1).max(5).default(3),
    interviewDate: z.string().optional().nullable(),
    notes: z.string().trim().max(1000).optional().default(''),
  }),
};

export const updateCandidateStageValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    stage: z.enum(CANDIDATE_STAGES),
    rating: z.coerce.number().min(1).max(5).optional(),
    interviewDate: z.string().optional().nullable(),
    notes: z.string().trim().max(1000).optional(),
  }),
};

export const createChecklistValidation = {
  body: z.object({
    employeeId: objectIdSchema,
    type: z.enum(['onboarding', 'offboarding']),
    items: z
      .array(
        z.object({
          title: z.string().trim().min(2).max(200),
          category: z.enum(['hr', 'it', 'security', 'manager', 'payroll']).default('hr'),
        })
      )
      .optional(),
  }),
};

export const toggleChecklistItemValidation = {
  params: z.object({
    id: objectIdSchema,
    itemId: objectIdSchema,
  }),
};

export const createCourseValidation = {
  body: z.object({
    title: z.string().trim().min(2).max(160),
    category: z.enum(COURSE_CATEGORIES).default('compliance'),
    durationMinutes: z.coerce.number().int().min(5).max(5000).default(60),
    isMandatory: z.boolean().default(false),
    validityDays: z.coerce.number().int().min(0).max(3650).default(365),
    description: z.string().trim().max(1000).optional().default(''),
  }),
};

export const assignEnrollmentValidation = {
  body: z.object({
    courseId: objectIdSchema,
    employeeId: objectIdSchema.optional(),
  }),
};

export const updateEnrollmentValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    progressPct: z.coerce.number().min(0).max(100).optional(),
    status: z.enum(ENROLLMENT_STATUSES).optional(),
    certificateRef: z.string().trim().max(120).optional(),
  }),
};

export const createAssetValidation = {
  body: z.object({
    assetTag: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(140),
    category: z.enum(ASSET_CATEGORIES).default('laptop'),
    serialNumber: z.string().trim().max(80).optional().default(''),
    purchaseValue: z.coerce.number().min(0).max(1000000).default(0),
    assignedTo: objectIdSchema.optional().nullable(),
    notes: z.string().trim().max(400).optional().default(''),
  }),
};

export const assignAssetValidation = {
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    employeeId: objectIdSchema.nullable(),
    status: z.enum(ASSET_STATUSES).optional(),
  }),
};
