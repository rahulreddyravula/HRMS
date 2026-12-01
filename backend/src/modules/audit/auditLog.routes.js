import { Router } from 'express';
import { z } from 'zod';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import { noCacheHeaders } from '../../middleware/security.js';
import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import { objectIdSchema, paginationQuerySchema } from '../../utils/commonSchemas.js';
import AuditLog from './auditLog.model.js';

const router = Router();

const listAuditLogsValidation = {
  query: z.object({
    page: paginationQuerySchema.page,
    limit: paginationQuerySchema.limit,
    action: z.string().trim().max(80).optional(),
    actorId: objectIdSchema.optional(),
  }),
};

router.use(authenticate, authorize('admin'), noCacheHeaders);

router.get(
  '/',
  validate(listAuditLogsValidation),
  asyncHandler(async (req, res) => {
    const { page, limit, action, actorId } = req.validatedQuery || req.query;
    const filter = {};
    if (action) filter.action = action;
    if (actorId) filter.actorId = actorId;

    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('actorId', 'email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return ApiResponse.send(res, 200, 'Audit logs retrieved successfully', {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  })
);

export default router;
