import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import talentService from './talent.service.js';

export const talentController = {
  listJobs: asyncHandler(async (req, res) => {
    const result = await talentService.listJobs();
    return ApiResponse.send(res, 200, 'Job postings retrieved successfully', result);
  }),

  createJob: asyncHandler(async (req, res) => {
    const job = await talentService.createJob({ payload: req.body, actorUser: req.user });
    return ApiResponse.send(res, 201, 'Job posting created successfully', { job });
  }),

  listCandidates: asyncHandler(async (req, res) => {
    const result = await talentService.listCandidates({ jobId: req.query.jobId });
    return ApiResponse.send(res, 200, 'Candidates retrieved successfully', result);
  }),

  createCandidate: asyncHandler(async (req, res) => {
    const candidate = await talentService.createCandidate({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Candidate added to pipeline', { candidate });
  }),

  updateCandidateStage: asyncHandler(async (req, res) => {
    const candidate = await talentService.updateCandidateStage({
      id: req.params.id,
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 200, 'Candidate stage updated', { candidate });
  }),

  listChecklists: asyncHandler(async (req, res) => {
    const result = await talentService.listChecklists({
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Checklists retrieved successfully', result);
  }),

  createChecklist: asyncHandler(async (req, res) => {
    const checklist = await talentService.createChecklist({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Checklist created successfully', { checklist });
  }),

  toggleChecklistItem: asyncHandler(async (req, res) => {
    const checklist = await talentService.toggleChecklistItem({
      id: req.params.id,
      itemId: req.params.itemId,
    });
    return ApiResponse.send(res, 200, 'Checklist item updated', { checklist });
  }),

  listCourses: asyncHandler(async (req, res) => {
    const result = await talentService.listCourses();
    return ApiResponse.send(res, 200, 'Courses retrieved successfully', result);
  }),

  createCourse: asyncHandler(async (req, res) => {
    const course = await talentService.createCourse({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Course created successfully', { course });
  }),

  listEnrollments: asyncHandler(async (req, res) => {
    const result = await talentService.listEnrollments({
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Enrollments retrieved successfully', result);
  }),

  assignOrEnrollCourse: asyncHandler(async (req, res) => {
    const enrollment = await talentService.assignOrEnrollCourse({
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 201, 'Course enrollment saved', { enrollment });
  }),

  updateEnrollmentProgress: asyncHandler(async (req, res) => {
    const enrollment = await talentService.updateEnrollmentProgress({
      id: req.params.id,
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Enrollment updated', { enrollment });
  }),

  listAssets: asyncHandler(async (req, res) => {
    const result = await talentService.listAssets({
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Assets retrieved successfully', result);
  }),

  createAsset: asyncHandler(async (req, res) => {
    const asset = await talentService.createAsset({ payload: req.body });
    return ApiResponse.send(res, 201, 'Asset registered successfully', { asset });
  }),

  assignAsset: asyncHandler(async (req, res) => {
    const asset = await talentService.assignAsset({
      id: req.params.id,
      employeeId: req.body.employeeId,
      status: req.body.status,
    });
    return ApiResponse.send(res, 200, 'Asset assignment updated', { asset });
  }),
};

export default talentController;
