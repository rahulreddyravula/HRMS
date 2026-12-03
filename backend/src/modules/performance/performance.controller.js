import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import performanceService from './performance.service.js';

export const performanceController = {
  getOrgChart: asyncHandler(async (req, res) => {
    const orgChart = await performanceService.getOrgChart();
    return ApiResponse.send(res, 200, 'Organization structure retrieved successfully', orgChart);
  }),

  createGoal: asyncHandler(async (req, res) => {
    const goal = await performanceService.createGoal({
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 201, 'Goal created successfully', { goal });
  }),

  listGoals: asyncHandler(async (req, res) => {
    const result = await performanceService.listGoals({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Goals retrieved successfully', result);
  }),

  updateGoal: asyncHandler(async (req, res) => {
    const goal = await performanceService.updateGoal({
      id: req.params.id,
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Goal updated successfully', { goal });
  }),

  createReview: asyncHandler(async (req, res) => {
    const review = await performanceService.createReview({
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
      req,
    });
    return ApiResponse.send(res, 201, 'Performance review saved successfully', { review });
  }),

  listReviews: asyncHandler(async (req, res) => {
    const result = await performanceService.listReviews({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Performance reviews retrieved successfully', result);
  }),

  updateReview: asyncHandler(async (req, res) => {
    const review = await performanceService.updateReview({
      id: req.params.id,
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
      req,
    });
    return ApiResponse.send(res, 200, 'Performance review updated successfully', { review });
  }),

  createPeerFeedback: asyncHandler(async (req, res) => {
    const feedback = await performanceService.createPeerFeedback({
      payload: req.body,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 201, '360 peer feedback submitted', { feedback });
  }),

  listPeerFeedback: asyncHandler(async (req, res) => {
    const result = await performanceService.listPeerFeedback({
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Peer feedback retrieved', result);
  }),

  upsertSkill: asyncHandler(async (req, res) => {
    const skill = await performanceService.upsertSkill({
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Skill matrix updated', { skill });
  }),

  listSkills: asyncHandler(async (req, res) => {
    const result = await performanceService.listSkills({
      actorUser: req.user,
      actorEmployee: req.employee,
      employeeId: req.query.employeeId,
    });
    return ApiResponse.send(res, 200, 'Skills retrieved', result);
  }),

  createCareerEvent: asyncHandler(async (req, res) => {
    const event = await performanceService.createCareerEvent({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Career milestone recorded', { event });
  }),

  listCareerEvents: asyncHandler(async (req, res) => {
    const result = await performanceService.listCareerEvents({
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Career timeline retrieved', result);
  }),

  listSuccessionPlans: asyncHandler(async (req, res) => {
    const result = await performanceService.listSuccessionPlans({
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Succession plans retrieved', result);
  }),

  upsertSuccessionPlan: asyncHandler(async (req, res) => {
    const plan = await performanceService.upsertSuccessionPlan({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 200, 'Succession plan saved', { plan });
  }),
};

export default performanceController;
