import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import payrollController from './payroll.controller.js';
import {
  bankExportValidation,
  batchMonthYearValidation,
  listPayslipsValidation,
  payslipIdValidation,
  runPayrollValidation,
  updatePayslipStatusValidation,
  upsertSalaryStructureValidation,
} from './payroll.validation.js';

const router = Router();

router.use(authenticate);

router.get(
  '/structures',
  authorize('admin', 'hr'),
  payrollController.listSalaryStructures
);
router.put(
  '/structures/:employeeId',
  authorize('admin', 'hr'),
  validate(upsertSalaryStructureValidation),
  payrollController.upsertSalaryStructure
);

router.post(
  '/run',
  authorize('admin', 'hr'),
  validate(runPayrollValidation),
  payrollController.runMonthlyPayroll
);
router.post(
  '/batch/lock',
  authorize('admin', 'hr'),
  validate(batchMonthYearValidation),
  payrollController.lockPayrollBatch
);
router.post(
  '/batch/rollback',
  authorize('admin', 'hr'),
  validate(batchMonthYearValidation),
  payrollController.rollbackPayrollBatch
);
router.get(
  '/bank-export',
  authorize('admin', 'hr'),
  validate(bankExportValidation),
  payrollController.exportBankPayoutCsv
);

router.get(
  '/payslips/my',
  validate(listPayslipsValidation),
  payrollController.listMyPayslips
);
router.get(
  '/payslips',
  authorize('admin', 'hr', 'manager'),
  validate(listPayslipsValidation),
  payrollController.listPayslips
);
router.get(
  '/payslips/:id/pdf',
  validate(payslipIdValidation),
  payrollController.downloadPayslipPdf
);
router.get(
  '/payslips/:id',
  validate(payslipIdValidation),
  payrollController.getPayslipById
);
router.patch(
  '/payslips/:id/status',
  authorize('admin', 'hr'),
  validate(updatePayslipStatusValidation),
  payrollController.updatePayslipStatus
);

export default router;
