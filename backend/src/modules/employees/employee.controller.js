import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import employeeService from './employee.service.js';

export const employeeController = {
  listEmployees: asyncHandler(async (req, res) => {
    const result = await employeeService.listEmployees({
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Employees retrieved successfully', result);
  }),

  createEmployee: asyncHandler(async (req, res) => {
    const employee = await employeeService.createEmployee({
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 201, 'Employee created successfully', { employee });
  }),

  getEmployeeById: asyncHandler(async (req, res) => {
    const employee = await employeeService.getEmployeeById({
      id: req.params.id,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Employee details retrieved successfully', { employee });
  }),

  updateEmployee: asyncHandler(async (req, res) => {
    const employee = await employeeService.updateEmployee({
      id: req.params.id,
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Employee updated successfully', { employee });
  }),

  deactivateEmployee: asyncHandler(async (req, res) => {
    const permanent = req.query.permanent === 'true';
    const result = await employeeService.deactivateEmployee({
      id: req.params.id,
      permanent,
      actorUser: req.user,
      req,
    });
    const message = result.deleted
      ? 'Employee deleted permanently'
      : 'Employee deactivated successfully';
    return ApiResponse.send(res, 200, message, result);
  }),
};

export default employeeController;
