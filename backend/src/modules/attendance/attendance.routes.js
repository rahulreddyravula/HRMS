import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import attendanceController from './attendance.controller.js';
import {
  attendanceIdValidation,
  checkInValidation,
  checkOutValidation,
  correctAttendanceValidation,
  listAttendanceValidation,
  updatePolicyValidation,
} from './attendance.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/policy',
  authorize('admin', 'hr', 'manager'),
  attendanceController.getPolicy
);
router.put(
  '/policy',
  authorize('admin', 'hr'),
  validate(updatePolicyValidation),
  attendanceController.updatePolicy
);
router.post('/check-in', validate(checkInValidation), attendanceController.checkIn);
router.patch('/check-out', validate(checkOutValidation), attendanceController.checkOut);
router.get('/my', validate(listAttendanceValidation), attendanceController.getMyAttendance);
router.get(
  '/',
  authorize('admin', 'hr', 'manager'),
  validate(listAttendanceValidation),
  attendanceController.listAttendance
);
router.get('/:id', validate(attendanceIdValidation), attendanceController.getAttendanceById);
router.patch(
  '/:id',
  authorize('admin', 'hr'),
  validate(correctAttendanceValidation),
  attendanceController.correctAttendance
);

export default router;
