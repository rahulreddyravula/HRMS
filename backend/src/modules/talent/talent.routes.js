import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validate from '../../middleware/validate.js';
import talentController from './talent.controller.js';
import {
  assignAssetValidation,
  assignEnrollmentValidation,
  createAssetValidation,
  createCandidateValidation,
  createChecklistValidation,
  createCourseValidation,
  createJobValidation,
  toggleChecklistItemValidation,
  updateCandidateStageValidation,
  updateEnrollmentValidation,
} from './talent.validation.js';

const router = Router();
router.use(authenticate);

router.get('/jobs', talentController.listJobs);
router.post(
  '/jobs',
  authorize('admin', 'hr'),
  validate(createJobValidation),
  talentController.createJob
);

router.get(
  '/candidates',
  authorize('admin', 'hr', 'manager'),
  talentController.listCandidates
);
router.post(
  '/candidates',
  authorize('admin', 'hr', 'manager'),
  validate(createCandidateValidation),
  talentController.createCandidate
);
router.patch(
  '/candidates/:id/stage',
  authorize('admin', 'hr', 'manager'),
  validate(updateCandidateStageValidation),
  talentController.updateCandidateStage
);

router.get('/checklists', talentController.listChecklists);
router.post(
  '/checklists',
  authorize('admin', 'hr'),
  validate(createChecklistValidation),
  talentController.createChecklist
);
router.patch(
  '/checklists/:id/items/:itemId/toggle',
  validate(toggleChecklistItemValidation),
  talentController.toggleChecklistItem
);

router.get('/courses', talentController.listCourses);
router.post(
  '/courses',
  authorize('admin', 'hr'),
  validate(createCourseValidation),
  talentController.createCourse
);
router.get('/enrollments', talentController.listEnrollments);
router.post(
  '/enrollments',
  validate(assignEnrollmentValidation),
  talentController.assignOrEnrollCourse
);
router.patch(
  '/enrollments/:id',
  validate(updateEnrollmentValidation),
  talentController.updateEnrollmentProgress
);

router.get('/assets', talentController.listAssets);
router.post(
  '/assets',
  authorize('admin', 'hr'),
  validate(createAssetValidation),
  talentController.createAsset
);
router.patch(
  '/assets/:id/assign',
  authorize('admin', 'hr'),
  validate(assignAssetValidation),
  talentController.assignAsset
);

export default router;
