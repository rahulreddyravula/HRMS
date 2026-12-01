import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import departmentController from './department.controller.js';
import {
  assignDepartmentHeadValidation,
  createDepartmentValidation,
  departmentEmployeesValidation,
  departmentIdValidation,
  listDepartmentsValidation,
  updateDepartmentValidation,
} from './department.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listDepartmentsValidation), departmentController.listDepartments);
router.post(
  '/',
  authorize('admin', 'hr'),
  validate(createDepartmentValidation),
  departmentController.createDepartment
);
router.get('/:id', validate(departmentIdValidation), departmentController.getDepartmentById);
router.patch(
  '/:id',
  authorize('admin', 'hr'),
  validate(updateDepartmentValidation),
  departmentController.updateDepartment
);
router.patch(
  '/:id/head',
  authorize('admin', 'hr'),
  validate(assignDepartmentHeadValidation),
  departmentController.assignDepartmentHead
);
router.delete(
  '/:id',
  authorize('admin', 'hr'),
  validate(departmentIdValidation),
  departmentController.deactivateDepartment
);
router.get(
  '/:id/employees',
  authorize('admin', 'hr', 'manager'),
  validate(departmentEmployeesValidation),
  departmentController.getDepartmentEmployees
);

export default router;
