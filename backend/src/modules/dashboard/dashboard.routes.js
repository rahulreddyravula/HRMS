import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import dashboardController from './dashboard.controller.js';

const router = Router();

router.use(authenticate);

router.get('/admin', authorize('admin'), dashboardController.getAdminDashboard);
router.get('/hr', authorize('admin', 'hr'), dashboardController.getHrDashboard);
router.get('/manager', authorize('admin', 'hr', 'manager'), dashboardController.getManagerDashboard);
router.get('/employee', dashboardController.getEmployeeDashboard);

export default router;
