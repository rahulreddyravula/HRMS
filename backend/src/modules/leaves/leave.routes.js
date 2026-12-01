import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import leaveController from './leave.controller.js';
import {
  applyLeaveValidation,
  leaveIdValidation,
  listLeavesValidation,
  reviewLeaveValidation,
} from './leave.validation.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(applyLeaveValidation), leaveController.applyLeave);
router.get('/my', validate(listLeavesValidation), leaveController.getMyLeaves);
router.get(
  '/',
  authorize('admin', 'hr', 'manager'),
  validate(listLeavesValidation),
  leaveController.listLeaves
);
router.get('/:id', validate(leaveIdValidation), leaveController.getLeaveById);
router.patch(
  '/:id/approve',
  authorize('admin', 'hr', 'manager'),
  validate(reviewLeaveValidation),
  leaveController.approveLeave
);
router.patch(
  '/:id/reject',
  authorize('admin', 'hr', 'manager'),
  validate(reviewLeaveValidation),
  leaveController.rejectLeave
);
router.patch('/:id/cancel', validate(leaveIdValidation), leaveController.cancelLeave);

export default router;
