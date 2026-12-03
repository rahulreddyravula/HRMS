import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import performanceController from './performance.controller.js';
import {
  createCareerEventValidation,
  createGoalValidation,
  createPeerFeedbackValidation,
  createReviewValidation,
  listGoalsValidation,
  listReviewsValidation,
  updateGoalValidation,
  updateReviewValidation,
  upsertSkillValidation,
  upsertSuccessionValidation,
} from './performance.validation.js';

const router = Router();

router.use(authenticate);

router.get('/org-chart', performanceController.getOrgChart);

router.get('/goals', validate(listGoalsValidation), performanceController.listGoals);
router.post('/goals', validate(createGoalValidation), performanceController.createGoal);
router.patch('/goals/:id', validate(updateGoalValidation), performanceController.updateGoal);

router.get('/reviews', validate(listReviewsValidation), performanceController.listReviews);
router.post(
  '/reviews',
  authorize('admin', 'hr', 'manager'),
  validate(createReviewValidation),
  performanceController.createReview
);
router.patch('/reviews/:id', validate(updateReviewValidation), performanceController.updateReview);

router.get('/feedback', performanceController.listPeerFeedback);
router.post('/feedback', validate(createPeerFeedbackValidation), performanceController.createPeerFeedback);

router.get('/skills', performanceController.listSkills);
router.put('/skills', validate(upsertSkillValidation), performanceController.upsertSkill);

router.get('/career-events', performanceController.listCareerEvents);
router.post(
  '/career-events',
  authorize('admin', 'hr'),
  validate(createCareerEventValidation),
  performanceController.createCareerEvent
);

router.get(
  '/succession',
  authorize('admin', 'hr', 'manager'),
  performanceController.listSuccessionPlans
);
router.put(
  '/succession',
  authorize('admin', 'hr', 'manager'),
  validate(upsertSuccessionValidation),
  performanceController.upsertSuccessionPlan
);

export default router;
