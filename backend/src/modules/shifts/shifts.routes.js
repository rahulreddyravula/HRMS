import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import shiftsController from './shifts.controller.js';
import {
  assignShiftValidation,
  createHolidayValidation,
  createShiftValidation,
  holidayIdValidation,
} from './shifts.validation.js';

const router = Router();
router.use(authenticate);

router.get('/holidays', shiftsController.listHolidays);
router.post(
  '/holidays',
  authorize('admin', 'hr'),
  validate(createHolidayValidation),
  shiftsController.createHoliday
);
router.delete(
  '/holidays/:id',
  authorize('admin', 'hr'),
  validate(holidayIdValidation),
  shiftsController.deleteHoliday
);

router.get('/', shiftsController.listShifts);
router.post(
  '/',
  authorize('admin', 'hr', 'manager'),
  validate(createShiftValidation),
  shiftsController.createShift
);
router.patch(
  '/:id/assign',
  authorize('admin', 'hr', 'manager'),
  validate(assignShiftValidation),
  shiftsController.assignShiftEmployees
);

export default router;
