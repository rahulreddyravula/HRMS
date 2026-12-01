import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import departmentService from './department.service.js';

export const departmentController = {
  createDepartment: asyncHandler(async (req, res) => {
    const department = await departmentService.createDepartment({
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 201, 'Department created successfully', { department });
  }),

  listDepartments: asyncHandler(async (req, res) => {
    const result = await departmentService.listDepartments(req.validatedQuery || req.query);
    return ApiResponse.send(res, 200, 'Departments retrieved successfully', result);
  }),

  getDepartmentById: asyncHandler(async (req, res) => {
    const department = await departmentService.getDepartmentById(req.params.id);
    return ApiResponse.send(res, 200, 'Department retrieved successfully', { department });
  }),

  updateDepartment: asyncHandler(async (req, res) => {
    const department = await departmentService.updateDepartment({
      id: req.params.id,
      payload: req.body,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Department updated successfully', { department });
  }),

  assignDepartmentHead: asyncHandler(async (req, res) => {
    const department = await departmentService.updateDepartment({
      id: req.params.id,
      payload: { departmentHead: req.body.departmentHead },
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Department head updated successfully', { department });
  }),

  deactivateDepartment: asyncHandler(async (req, res) => {
    const department = await departmentService.deactivateDepartment({
      id: req.params.id,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'Department deactivated successfully', { department });
  }),

  getDepartmentEmployees: asyncHandler(async (req, res) => {
    const result = await departmentService.getDepartmentEmployees({
      id: req.params.id,
      query: req.validatedQuery || req.query,
      actorUser: req.user,
      actorEmployee: req.employee,
    });
    return ApiResponse.send(res, 200, 'Department employees retrieved successfully', result);
  }),
};

export default departmentController;
