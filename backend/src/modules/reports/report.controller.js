import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import reportService from './report.service.js';

export const reportController = {
  getAttendanceReport: asyncHandler(async (req, res) => {
    const report = await reportService.getAttendanceReport({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Attendance report generated successfully', report);
  }),

  getEmployeesReport: asyncHandler(async (req, res) => {
    const report = await reportService.getEmployeesReport({
      query: req.validatedQuery || req.query,
    });
    return ApiResponse.send(res, 200, 'Employees report generated successfully', report);
  }),

  getLeavesReport: asyncHandler(async (req, res) => {
    const report = await reportService.getLeavesReport({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Leaves report generated successfully', report);
  }),
};

export default reportController;
