import User from './user.model.js';
import userRepository from './user.repository.js';
import Employee from '../employees/employee.model.js';
import ApiError from '../../utils/ApiError.js';
import { runInTransaction, withSessionOption } from '../../utils/transaction.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import { notificationService } from '../notifications/notification.service.js';

export const userService = {
  listUsers: async (query) => {
    const { page, limit, sortBy = 'createdAt', sortOrder, role, isActive, search } = query;
    const filter = {};
    if (role) filter.role = role;
    if (typeof isActive === 'boolean') filter.isActive = isActive;
    if (search) {
      filter.email = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }

    const allowedSortFields = new Set(['createdAt', 'email', 'role', 'isActive']);
    const safeSortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
    const sort = { [safeSortField]: sortOrder === 'asc' ? 1 : -1 };

    const { items, total } = await userRepository.findPaginated({ filter, sort, page, limit });
    return {
      users: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  getUserById: async (userId) => {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new ApiError(404, 'User account not found.');
    }
    const employee = await Employee.findOne({ userId: user._id })
      .populate('departmentId', 'name')
      .lean();
    return { user, employee };
  },

  updateUserStatus: async ({ targetUserId, isActive, actorUser, req }) => {
    if (String(targetUserId) === String(actorUser._id) && !isActive) {
      throw new ApiError(400, 'You cannot deactivate your own account.');
    }

    const targetUser = await userRepository.findById(targetUserId);
    if (!targetUser) {
      throw new ApiError(404, 'User account not found.');
    }

    if (actorUser.role === 'hr' && targetUser.role === 'admin') {
      throw new ApiError(403, 'HR users cannot modify administrator account status.');
    }

    if (targetUser.role === 'admin' && targetUser.isActive && !isActive) {
      const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdminCount <= 1) {
        throw new ApiError(409, 'Cannot deactivate the last active administrator account.');
      }
    }

    const updatedUser = await runInTransaction(async (session) => {
      const saved = await userRepository.updateById(targetUserId, { isActive }, session);
      await Employee.findOneAndUpdate(
        { userId: targetUserId },
        { employmentStatus: isActive ? 'active' : 'inactive' },
        withSessionOption(session)
      );
      return saved;
    });

    await notificationService.createNotification({
      recipientId: updatedUser._id,
      title: isActive ? 'Account Activated' : 'Account Deactivated',
      message: isActive
        ? 'Your PeopleHub account has been activated.'
        : 'Your PeopleHub account has been deactivated by an administrator.',
      type: 'account_updated',
    });

    await recordAuditLog({
      actorId: actorUser._id,
      action: isActive ? 'USER_ACTIVATE' : 'USER_DEACTIVATE',
      targetType: 'User',
      targetId: updatedUser._id,
      details: { email: updatedUser.email, isActive },
      req,
    });

    return updatedUser;
  },

  updateUserRole: async ({ targetUserId, role, actorUser, req }) => {
    if (String(targetUserId) === String(actorUser._id) && role !== 'admin') {
      throw new ApiError(400, 'Administrators cannot demote their own role.');
    }

    const targetUser = await userRepository.findById(targetUserId);
    if (!targetUser) {
      throw new ApiError(404, 'User account not found.');
    }

    if (targetUser.role === 'admin' && role !== 'admin') {
      const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdminCount <= 1) {
        throw new ApiError(409, 'Cannot demote the last active administrator account.');
      }
    }

    const updatedUser = await userRepository.updateById(targetUserId, { role });

    await notificationService.createNotification({
      recipientId: updatedUser._id,
      title: 'Account Role Updated',
      message: `Your PeopleHub role has been updated to ${role}.`,
      type: 'account_updated',
    });

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'USER_ROLE_CHANGE',
      targetType: 'User',
      targetId: updatedUser._id,
      details: { email: updatedUser.email, role },
      req,
    });

    return updatedUser;
  },
};

export default userService;
