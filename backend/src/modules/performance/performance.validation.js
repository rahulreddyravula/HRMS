import { z } from 'zod';
import { objectIdSchema, paginationQuerySchema } from '../../utils/commonSchemas.js';
import { GOAL_CATEGORIES, GOAL_STATUSES } from './goal.model.js';
import { REVIEW_STATUSES } from './performanceReview.model.js';

export const createGoalValidation = {
  body: z.object({
    employeeId: objectIdSchema.optional(),
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().max(1000).optional().default(''),
    category: z.enum(GOAL_CATEGORIES).default('delivery'),
    period: z.string().trim().min(2).max(40),
    targetValue: z.coerce.number().min(1).max(1000000).default(100),
    currentValue: z.coerce.number().min(0).max(1000000).default(0),
    unit: z.string().trim().max(20).default('%'),
    status: z.enum(GOAL_STATUSES).optional(),
    dueDate: z.string().optional().nullable(),
  }),
};

export const listGoalsValidation = {
  query: z.object({
    page: paginationQuerySchema.page,
    limit: paginationQuerySchema.limit,
    employeeId: objectIdSchema.optional(),
    period: z.string().trim().max(40).optional(),
    status: z.enum(GOAL_STATUSES).optional(),
  }),
};

export const updateGoalValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().max(1000).optional(),
    currentValue: z.coerce.number().min(0).max(1000000).optional(),
    targetValue: z.coerce.number().min(1).max(1000000).optional(),
    status: z.enum(GOAL_STATUSES).optional(),
  }),
};

export const createReviewValidation = {
  body: z.object({
    employeeId: objectIdSchema,
    period: z.string().trim().min(2).max(40),
    selfRating: z.coerce.number().min(1).max(5).optional().nullable(),
    managerRating: z.coerce.number().min(1).max(5).optional().nullable(),
    finalRating: z.coerce.number().min(1).max(5).optional().nullable(),
    strengths: z.string().trim().max(2000).optional().default(''),
    improvements: z.string().trim().max(2000).optional().default(''),
    summary: z.string().trim().max(2000).optional().default(''),
    status: z.enum(REVIEW_STATUSES).default('submitted'),
  }),
};

export const listReviewsValidation = {
  query: z.object({
    page: paginationQuerySchema.page,
    limit: paginationQuerySchema.limit,
    employeeId: objectIdSchema.optional(),
    period: z.string().trim().max(40).optional(),
    status: z.enum(REVIEW_STATUSES).optional(),
  }),
};

export const updateReviewValidation = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    selfRating: z.coerce.number().min(1).max(5).optional().nullable(),
    managerRating: z.coerce.number().min(1).max(5).optional().nullable(),
    finalRating: z.coerce.number().min(1).max(5).optional().nullable(),
    strengths: z.string().trim().max(2000).optional(),
    improvements: z.string().trim().max(2000).optional(),
    summary: z.string().trim().max(2000).optional(),
    status: z.enum(REVIEW_STATUSES).optional(),
  }),
};

export const createPeerFeedbackValidation = {
  body: z.object({
    toEmployeeId: objectIdSchema,
    relationship: z.enum(['peer', 'mentor', 'cross_team', 'direct_report']).default('peer'),
    period: z.string().trim().min(2).max(40),
    rating: z.coerce.number().min(1).max(5),
    strengths: z.string().trim().min(3).max(1500),
    growthAreas: z.string().trim().max(1500).optional().default(''),
  }),
};

export const upsertSkillValidation = {
  body: z.object({
    employeeId: objectIdSchema.optional(),
    skillName: z.string().trim().min(2).max(80),
    category: z.enum(['technical', 'leadership', 'domain', 'communication', 'tools']).default('technical'),
    proficiency: z.coerce.number().int().min(1).max(5),
    targetProficiency: z.coerce.number().int().min(1).max(5).default(5),
    certified: z.boolean().default(false),
  }),
};

export const createCareerEventValidation = {
  body: z.object({
    employeeId: objectIdSchema,
    eventType: z.enum(['hired', 'promotion', 'transfer', 'salary_revision', 'award']),
    title: z.string().trim().min(2).max(160),
    details: z.string().trim().max(500).optional().default(''),
    effectiveDate: z.string().trim().min(4),
  }),
};

export const upsertSuccessionValidation = {
  body: z.object({
    employeeId: objectIdSchema,
    targetRole: z.string().trim().min(2).max(140),
    performanceScore: z.coerce.number().int().min(1).max(3),
    potentialScore: z.coerce.number().int().min(1).max(3),
    readiness: z
      .enum(['ready_now', 'ready_1_year', 'ready_2_years', 'developing'])
      .default('ready_1_year'),
    retentionRisk: z.enum(['low', 'medium', 'high']).default('low'),
    mentorId: objectIdSchema.optional().nullable(),
    notes: z.string().trim().max(600).optional().default(''),
  }),
};
