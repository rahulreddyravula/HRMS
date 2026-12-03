import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import radarService from './radar.service.js';

export const radarController = {
  getRadarOverview: asyncHandler(async (req, res) => {
    const query = req.validatedQuery || req.query;
    const data = await radarService.getBurnoutAndConflictRadar({
      windowDays: query.windowDays,
      lookaheadDays: query.lookaheadDays,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Workforce radar analysis retrieved successfully', data);
  }),

  sendWellnessNudge: asyncHandler(async (req, res) => {
    const result = await radarService.sendWellnessNudge({
      employeeId: req.params.employeeId,
      message: req.body.message,
      actorUser: req.user,
      actorEmployee: req.employee,
      req,
    });
    return ApiResponse.send(res, 200, 'Wellness check-in sent successfully', result);
  }),

  rebalanceWorkload: asyncHandler(async (req, res) => {
    const result = await radarService.rebalanceWorkload({
      ...req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
      req,
    });
    return ApiResponse.send(res, 200, 'Workload rebalanced successfully', result);
  }),
};

export default radarController;
