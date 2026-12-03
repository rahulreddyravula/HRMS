import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import attendanceService from './attendance.service.js';

export const attendanceController = {
  getPolicy: asyncHandler(async (req, res) => {
    const policy = await attendanceService.getPolicy();
    return ApiResponse.send(res, 200, 'Attendance policy retrieved', { policy });
  }),

  updatePolicy: asyncHandler(async (req, res) => {
    const policy = await attendanceService.updatePolicy({
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Attendance policy updated', { policy });
  }),

  checkIn: asyncHandler(async (req, res) => {
    const attendance = await attendanceService.checkIn({
      actorEmployee: req.employee,
      notes: req.body?.notes || '',
      latitude: req.body?.latitude ?? null,
      longitude: req.body?.longitude ?? null,
      ipAddress: req.ip || '',
    });
    return ApiResponse.send(res, 201, 'Checked in successfully', { attendance });
  }),

  checkOut: asyncHandler(async (req, res) => {
    const attendance = await attendanceService.checkOut({
      actorEmployee: req.employee,
      notes: req.body?.notes,
    });
    return ApiResponse.send(res, 200, 'Checked out successfully', { attendance });
  }),

  getMyAttendance: asyncHandler(async (req, res) => {
    const result = await attendanceService.getMyAttendance({
      actorEmployee: req.employee,
      query: req.validatedQuery || req.query,
    });
    return ApiResponse.send(res, 200, 'Personal attendance retrieved successfully', result);
  }),

  listAttendance: asyncHandler(async (req, res) => {
    const result = await attendanceService.listAttendance({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Attendance records retrieved successfully', result);
  }),

  getAttendanceById: asyncHandler(async (req, res) => {
    const attendance = await attendanceService.getAttendanceById({
      id: req.params.id,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Attendance record retrieved successfully', {
      attendance,
    });
  }),

  correctAttendance: asyncHandler(async (req, res) => {
    const attendance = await attendanceService.correctAttendance({
      id: req.params.id,
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Attendance record updated successfully', {
      attendance,
    });
  }),
};

export default attendanceController;
