import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import reportController from './report.controller.js';
import {
  attendanceReportValidation,
  employeesReportValidation,
  leavesReportValidation,
} from './report.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/attendance',
  authorize('admin', 'hr', 'manager'),
  validate(attendanceReportValidation),
  reportController.getAttendanceReport
);
router.get(
  '/employees',
  authorize('admin', 'hr'),
  validate(employeesReportValidation),
  reportController.getEmployeesReport
);
router.get(
  '/leaves',
  authorize('admin', 'hr', 'manager'),
  validate(leavesReportValidation),
  reportController.getLeavesReport
);

export default router;
