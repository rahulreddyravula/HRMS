import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import leaveService from './leave.service.js';

export const leaveController = {
  applyLeave: asyncHandler(async (req, res) => {
    const leave = await leaveService.applyLeave({
      payload: req.body,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 201, 'Leave request submitted successfully', { leave });
  }),

  getMyLeaves: asyncHandler(async (req, res) => {
    const result = await leaveService.getMyLeaves({
      actorEmployee: req.employee,
      query: req.validatedQuery || req.query,
    });
    return ApiResponse.send(res, 200, 'Personal leave requests retrieved successfully', result);
  }),

  listLeaves: asyncHandler(async (req, res) => {
    const result = await leaveService.listLeaves({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Leave requests retrieved successfully', result);
  }),

  getLeaveById: asyncHandler(async (req, res) => {
    const leave = await leaveService.getLeaveById({
      id: req.params.id,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Leave request retrieved successfully', { leave });
  }),

  approveLeave: asyncHandler(async (req, res) => {
    const leave = await leaveService.approveLeave({
      id: req.params.id,
      reviewComment: req.body?.reviewComment || '',
      actorUser: req.user,
      actorEmployee: req.employee,
      req,
    });
    return ApiResponse.send(res, 200, 'Leave request approved successfully', { leave });
  }),

  rejectLeave: asyncHandler(async (req, res) => {
    const leave = await leaveService.rejectLeave({
      id: req.params.id,
      reviewComment: req.body?.reviewComment || '',
      actorUser: req.user,
      actorEmployee: req.employee,
      req,
    });
    return ApiResponse.send(res, 200, 'Leave request rejected successfully', { leave });
  }),

  cancelLeave: asyncHandler(async (req, res) => {
    const leave = await leaveService.cancelLeave({
      id: req.params.id,
      actorUser: req.user,
      actorEmployee: req.employee,
      req,
    });
    return ApiResponse.send(res, 200, 'Leave request cancelled successfully', { leave });
  }),
};

export default leaveController;
