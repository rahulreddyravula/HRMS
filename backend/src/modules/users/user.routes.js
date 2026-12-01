import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import { sensitiveMutationLimiter } from '../../middleware/rateLimiter.js';
import { noCacheHeaders } from '../../middleware/security.js';
import userController from './user.controller.js';
import {
  getUserByIdValidation,
  listUsersValidation,
  updateUserRoleValidation,
  updateUserStatusValidation,
} from './user.validation.js';

const router = Router();

router.use(authenticate, noCacheHeaders);

router.get('/', authorize('admin', 'hr'), validate(listUsersValidation), userController.listUsers);
router.get('/:id', authorize('admin', 'hr'), validate(getUserByIdValidation), userController.getUserById);
router.patch(
  '/:id/status',
  authorize('admin', 'hr'),
  sensitiveMutationLimiter,
  validate(updateUserStatusValidation),
  userController.updateUserStatus
);
router.patch(
  '/:id/role',
  authorize('admin'),
  sensitiveMutationLimiter,
  validate(updateUserRoleValidation),
  userController.updateUserRole
);

export default router;
