import ApiError from '../utils/ApiError.js';
import { recordAuditLog } from '../modules/audit/auditLog.service.js';

/**
 * Role-Based Access Control middleware.
 * Must be placed after authenticate middleware.
 */
export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required.'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      recordAuditLog({
        actorId: req.user._id,
        action: 'ACCESS_DENIED_RBAC',
        targetType: 'Route',
        details: {
          method: req.method,
          path: req.originalUrl,
          userRole: req.user.role,
          allowedRoles,
        },
        req,
      });

      return next(
        new ApiError(
          403,
          'You do not have permission to perform this action.'
        )
      );
    }

    return next();
  };
};

export default authorize;
