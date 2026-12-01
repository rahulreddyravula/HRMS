import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import dashboardService from './dashboard.service.js';

export const dashboardController = {
  getAdminDashboard: asyncHandler(async (req, res) => {
    const data = await dashboardService.getAdminDashboard();
    return ApiResponse.send(res, 200, 'Admin dashboard retrieved successfully', data);
  }),

  getHrDashboard: asyncHandler(async (req, res) => {
    const data = await dashboardService.getHrDashboard();
    return ApiResponse.send(res, 200, 'HR dashboard retrieved successfully', data);
  }),

  getManagerDashboard: asyncHandler(async (req, res) => {
    const data = await dashboardService.getManagerDashboard({
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Manager dashboard retrieved successfully', data);
  }),

  getEmployeeDashboard: asyncHandler(async (req, res) => {
    const data = await dashboardService.getEmployeeDashboard({
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Employee dashboard retrieved successfully', data);
  }),
};

export default dashboardController;
