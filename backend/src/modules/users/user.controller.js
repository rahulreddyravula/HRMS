import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import userService from './user.service.js';

export const userController = {
  listUsers: asyncHandler(async (req, res) => {
    const result = await userService.listUsers(req.validatedQuery || req.query);
    return ApiResponse.send(res, 200, 'Users retrieved successfully', result);
  }),

  getUserById: asyncHandler(async (req, res) => {
    const result = await userService.getUserById(req.params.id);
    return ApiResponse.send(res, 200, 'User retrieved successfully', result);
  }),

  updateUserStatus: asyncHandler(async (req, res) => {
    const user = await userService.updateUserStatus({
      targetUserId: req.params.id,
      isActive: req.body.isActive,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(
      res,
      200,
      `User account ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      { user }
    );
  }),

  updateUserRole: asyncHandler(async (req, res) => {
    const user = await userService.updateUserRole({
      targetUserId: req.params.id,
      role: req.body.role,
      actorUser: req.user,
      req,
    });
    return ApiResponse.send(res, 200, 'User role updated successfully', { user });
  }),
};

export default userController;
