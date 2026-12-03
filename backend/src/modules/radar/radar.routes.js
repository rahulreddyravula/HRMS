import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import radarController from './radar.controller.js';
import {
  getRadarValidation,
  rebalanceWorkloadValidation,
  sendNudgeValidation,
} from './radar.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(getRadarValidation), radarController.getRadarOverview);
router.post(
  '/nudge/:employeeId',
  authorize('admin', 'hr', 'manager'),
  validate(sendNudgeValidation),
  radarController.sendWellnessNudge
);
router.post(
  '/rebalance',
  authorize('admin', 'hr', 'manager'),
  validate(rebalanceWorkloadValidation),
  radarController.rebalanceWorkload
);

export default router;
