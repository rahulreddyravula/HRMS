import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import shiftsService from './shifts.service.js';

export const shiftsController = {
  listHolidays: asyncHandler(async (req, res) => {
    const result = await shiftsService.listHolidays({ year: req.query.year });
    return ApiResponse.send(res, 200, 'Holidays retrieved successfully', result);
  }),

  createHoliday: asyncHandler(async (req, res) => {
    const holiday = await shiftsService.createHoliday({
      payload: req.body,
      actorUser: req.user,
    });
    return ApiResponse.send(res, 201, 'Holiday created successfully', { holiday });
  }),

  deleteHoliday: asyncHandler(async (req, res) => {
    await shiftsService.deleteHoliday({ id: req.params.id });
    return ApiResponse.send(res, 200, 'Holiday deleted successfully', {});
  }),

  listShifts: asyncHandler(async (req, res) => {
    const result = await shiftsService.listShifts();
    return ApiResponse.send(res, 200, 'Shifts retrieved successfully', result);
  }),

  createShift: asyncHandler(async (req, res) => {
    const shift = await shiftsService.createShift({ payload: req.body });
    return ApiResponse.send(res, 201, 'Shift created successfully', { shift });
  }),

  assignShiftEmployees: asyncHandler(async (req, res) => {
    const shift = await shiftsService.assignShiftEmployees({
      id: req.params.id,
      assignedEmployees: req.body.assignedEmployees,
    });
    return ApiResponse.send(res, 200, 'Shift roster updated successfully', { shift });
  }),
};

export default shiftsController;
