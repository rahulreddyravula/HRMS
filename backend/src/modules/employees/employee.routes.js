import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import employeeController from './employee.controller.js';
import {
  createEmployeeValidation,
  employeeIdValidation,
  listEmployeesValidation,
  updateEmployeeValidation,
} from './employee.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('admin', 'hr', 'manager'),
  validate(listEmployeesValidation),
  employeeController.listEmployees
);
router.post(
  '/',
  authorize('admin', 'hr'),
  validate(createEmployeeValidation),
  employeeController.createEmployee
);
router.get('/:id', validate(employeeIdValidation), employeeController.getEmployeeById);
router.patch(
  '/:id',
  authorize('admin', 'hr'),
  validate(updateEmployeeValidation),
  employeeController.updateEmployee
);
router.delete(
  '/:id',
  authorize('admin', 'hr'),
  validate(employeeIdValidation),
  employeeController.deactivateEmployee
);

export default router;
