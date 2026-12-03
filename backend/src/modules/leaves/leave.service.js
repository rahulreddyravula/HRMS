import ApiError from '../../utils/ApiError.js';
import { calculateInclusiveDays, formatDateKey } from '../../utils/dateUtils.js';
import { runInTransaction, withSessionOption } from '../../utils/transaction.js';
import Employee from '../employees/employee.model.js';
import userRepository from '../users/user.repository.js';
import { LEAVE_BALANCE_FIELD_MAP } from './leave.model.js';
import leaveRepository from './leave.repository.js';
import { notificationService } from '../notifications/notification.service.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import redisManager from '../../utils/redisClient.js';
import realtimeHub from '../../utils/realtimeHub.js';

const MAX_LEAVE_DAYS_PER_REQUEST = 60;

const requireActiveEmployee = async (actorEmployee) => {
  if (!actorEmployee) {
    throw new ApiError(
      400,
      'Your user account is not linked to an employee profile. Contact HR/Admin.'
    );
  }
  const employee = await Employee.findById(actorEmployee._id);
  if (!employee) {
    throw new ApiError(404, 'Employee profile not found.');
  }
  if (['inactive', 'terminated'].includes(employee.employmentStatus)) {
    throw new ApiError(403, 'Inactive employees cannot submit leave requests.');
  }
  return employee;
};

const assertCanReviewLeave = ({ leave, actorUser, actorEmployee }) => {
  const employeeDoc = leave.employeeId;
  const leaveEmpId = String(employeeDoc?._id || leave.employeeId);

  if (actorEmployee && String(actorEmployee._id) === leaveEmpId) {
    throw new ApiError(403, 'You cannot approve or reject your own leave request.');
  }

  if (actorUser.role === 'manager') {
    const managerId = employeeDoc?.reportingManagerId
      ? String(employeeDoc.reportingManagerId)
      : null;
    if (!actorEmployee || managerId !== String(actorEmployee._id)) {
      throw new ApiError(
        403,
        'Managers can only review leave requests for their assigned direct reports.'
      );
    }
  }
};

export const leaveService = {
  applyLeave: async ({ payload, actorUser, actorEmployee }) => {
    const employee = await requireActiveEmployee(actorEmployee);
    const { leaveType, startDateKey, endDateKey, reason } = payload;

    const totalDays = calculateInclusiveDays(startDateKey, endDateKey);
    if (!totalDays || totalDays < 1) {
      throw new ApiError(400, 'End date cannot be earlier than start date.');
    }
    if (totalDays > MAX_LEAVE_DAYS_PER_REQUEST) {
      throw new ApiError(
        400,
        `Single leave request cannot exceed ${MAX_LEAVE_DAYS_PER_REQUEST} days.`
      );
    }

    const balanceField = LEAVE_BALANCE_FIELD_MAP[leaveType];
    const availableBalance = employee.leaveBalance?.[balanceField] ?? 0;
    if (availableBalance < totalDays) {
      throw new ApiError(
        400,
        `Insufficient ${leaveType} balance. Available: ${availableBalance} day(s), requested: ${totalDays} day(s).`
      );
    }

    const overlapping = await leaveRepository.findOverlapping({
      employeeId: employee._id,
      startDateKey,
      endDateKey,
    });
    if (overlapping) {
      throw new ApiError(
        409,
        `You already have a ${overlapping.status} leave request (${overlapping.startDateKey} to ${overlapping.endDateKey}) overlapping these dates.`
      );
    }

    const leave = await leaveRepository.create({
      employeeId: employee._id,
      leaveType,
      startDateKey,
      endDateKey,
      totalDays,
      reason,
      status: 'pending',
    });

    const recipientUserIds = [];
    if (employee.reportingManagerId) {
      const managerEmp = await Employee.findById(employee.reportingManagerId)
        .select('userId')
        .lean();
      if (managerEmp?.userId) {
        recipientUserIds.push(managerEmp.userId);
      }
    }
    const hrAndAdmins = await userRepository.findActiveByRoles(['admin', 'hr']);
    for (const u of hrAndAdmins) {
      if (String(u._id) !== String(actorUser._id)) {
        recipientUserIds.push(u._id);
      }
    }

    await notificationService.notifyMany(recipientUserIds, {
      title: 'New Leave Request Submitted',
      message: `${employee.firstName} ${employee.lastName} (${employee.employeeCode}) requested ${totalDays} day(s) of ${leaveType} (${startDateKey} to ${endDateKey}).`,
      type: 'leave_submitted',
      metadata: {
        leaveId: leave._id,
        employeeId: employee._id,
        leaveType,
        startDateKey,
        endDateKey,
      },
    });

    await Promise.all([
      redisManager.cacheInvalidatePrefix('dashboard:'),
      redisManager.cacheInvalidatePrefix('radar:'),
    ]);
    realtimeHub.emitDomainUpdate('leaves', { action: 'applied', leaveId: leave._id });

    return leaveRepository.findById(leave._id);
  },

  getMyLeaves: async ({ actorEmployee, query }) => {
    const employee = await requireActiveEmployee(actorEmployee);
    const { page, limit, sortOrder, status, leaveType, startDate, endDate } = query;

    const filter = { employeeId: employee._id };
    if (status) filter.status = status;
    if (leaveType) filter.leaveType = leaveType;
    if (startDate || endDate) {
      if (startDate && endDate && endDate < startDate) {
        throw new ApiError(400, 'endDate cannot be earlier than startDate.');
      }
      if (startDate) filter.endDateKey = { $gte: startDate };
      if (endDate) filter.startDateKey = { $lte: endDate };
    }

    const sort = { createdAt: sortOrder === 'asc' ? 1 : -1 };
    const { items, total } = await leaveRepository.findPaginated({
      filter,
      sort,
      page,
      limit,
    });

    return {
      leaveBalance: employee.leaveBalance,
      leaves: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  listLeaves: async ({ query, actorUser, actorEmployee }) => {
    const {
      page,
      limit,
      sortOrder,
      status,
      leaveType,
      employeeId,
      departmentId,
      startDate,
      endDate,
    } = query;

    const filter = {};
    if (status) filter.status = status;
    if (leaveType) filter.leaveType = leaveType;
    if (startDate && endDate && endDate < startDate) {
      throw new ApiError(400, 'endDate cannot be earlier than startDate.');
    }
    if (startDate) filter.endDateKey = { $gte: startDate };
    if (endDate) filter.startDateKey = { $lte: endDate };

    if (actorUser.role === 'manager') {
      if (!actorEmployee) {
        return {
          leaves: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        };
      }
      const teamEmployees = await Employee.find({
        reportingManagerId: actorEmployee._id,
      })
        .select('_id')
        .lean();
      const teamIds = teamEmployees.map((e) => e._id);
      const teamIdSet = new Set(teamIds.map(String));

      if (employeeId) {
        if (!teamIdSet.has(String(employeeId))) {
          throw new ApiError(
            403,
            'Managers can only view leave requests for their direct reports.'
          );
        }
        filter.employeeId = employeeId;
      } else {
        filter.employeeId = { $in: teamIds };
      }
    } else if (employeeId) {
      filter.employeeId = employeeId;
    }

    if (departmentId) {
      const deptEmployees = await Employee.find({ departmentId })
        .select('_id')
        .lean();
      const deptIds = deptEmployees.map((e) => e._id);
      if (filter.employeeId && typeof filter.employeeId === 'object' && filter.employeeId.$in) {
        const deptSet = new Set(deptIds.map(String));
        filter.employeeId = {
          $in: filter.employeeId.$in.filter((id) => deptSet.has(String(id))),
        };
      } else if (filter.employeeId) {
        if (!deptIds.some((id) => String(id) === String(filter.employeeId))) {
          return {
            leaves: [],
            pagination: { page, limit, total: 0, totalPages: 1 },
          };
        }
      } else {
        filter.employeeId = { $in: deptIds };
      }
    }

    const sort = { createdAt: sortOrder === 'asc' ? 1 : -1 };
    const { items, total } = await leaveRepository.findPaginated({
      filter,
      sort,
      page,
      limit,
    });

    return {
      leaves: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  getLeaveById: async ({ id, actorUser, actorEmployee }) => {
    const leave = await leaveRepository.findById(id);
    if (!leave) {
      throw new ApiError(404, 'Leave request not found.');
    }

    const leaveEmpId = String(leave.employeeId?._id || leave.employeeId);
    const isOwner = actorEmployee && String(actorEmployee._id) === leaveEmpId;
    const isDirectManager =
      actorUser.role === 'manager' &&
      actorEmployee &&
      leave.employeeId?.reportingManagerId &&
      String(leave.employeeId.reportingManagerId) === String(actorEmployee._id);

    if (actorUser.role === 'employee' && !isOwner) {
      throw new ApiError(403, 'You are not authorized to view another employee leave request.');
    }

    if (actorUser.role === 'manager' && !isOwner && !isDirectManager) {
      throw new ApiError(403, 'Managers can only view leave requests for direct reports.');
    }

    return leave;
  },

  approveLeave: async ({ id, reviewComment = '', actorUser, actorEmployee, req }) => {
    const leave = await leaveRepository.findById(id);
    if (!leave) {
      throw new ApiError(404, 'Leave request not found.');
    }

    assertCanReviewLeave({ leave, actorUser, actorEmployee });

    if (leave.status === 'approved') {
      throw new ApiError(409, 'This leave request has already been approved.');
    }
    if (leave.status !== 'pending') {
      throw new ApiError(
        409,
        `Cannot approve a leave request with status "${leave.status}".`
      );
    }

    const balanceField = LEAVE_BALANCE_FIELD_MAP[leave.leaveType];
    const balanceKey = `leaveBalance.${balanceField}`;

    await runInTransaction(async (session) => {
      const updatedLeave = await leaveRepository.transitionPendingStatus({
        id: leave._id,
        expectedStatus: 'pending',
        updateFields: {
          status: 'approved',
          reviewedBy: actorUser._id,
          reviewedAt: new Date(),
          reviewComment,
          balanceDeducted: true,
        },
        session,
      });

      if (!updatedLeave) {
        throw new ApiError(409, 'Leave request was already processed.');
      }

      const updatedEmployee = await Employee.findOneAndUpdate(
        {
          _id: leave.employeeId._id,
          [balanceKey]: { $gte: leave.totalDays },
        },
        {
          $inc: { [balanceKey]: -leave.totalDays },
        },
        { new: true, ...withSessionOption(session) }
      );

      if (!updatedEmployee) {
        if (!session) {
          // Non-transactional fallback: revert leave status cleanly if balance check failed concurrently
          await leaveRepository.transitionPendingStatus({
            id: leave._id,
            expectedStatus: 'approved',
            updateFields: {
              status: 'pending',
              reviewedBy: null,
              reviewedAt: null,
              reviewComment: '',
              balanceDeducted: false,
            },
          });
        }
        throw new ApiError(
          400,
          `Insufficient ${leave.leaveType} balance to approve this request.`
        );
      }
    });

    const updated = await leaveRepository.findById(id);

    if (leave.employeeId?.userId) {
      await notificationService.createNotification({
        recipientId: leave.employeeId.userId,
        title: 'Leave Request Approved',
        message: `Your ${leave.leaveType} request (${leave.startDateKey} to ${leave.endDateKey}) has been approved.`,
        type: 'leave_approved',
        metadata: { leaveId: leave._id },
      });
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'LEAVE_APPROVE',
      targetType: 'Leave',
      targetId: leave._id,
      details: {
        employeeId: leave.employeeId?._id,
        leaveType: leave.leaveType,
        totalDays: leave.totalDays,
      },
      req,
    });

    await Promise.all([
      redisManager.cacheInvalidatePrefix('dashboard:'),
      redisManager.cacheInvalidatePrefix('radar:'),
    ]);
    realtimeHub.emitDomainUpdate('leaves', { action: 'approved', leaveId: leave._id });

    return updated;
  },

  rejectLeave: async ({ id, reviewComment = '', actorUser, actorEmployee, req }) => {
    const leave = await leaveRepository.findById(id);
    if (!leave) {
      throw new ApiError(404, 'Leave request not found.');
    }

    assertCanReviewLeave({ leave, actorUser, actorEmployee });

    if (leave.status !== 'pending') {
      throw new ApiError(
        409,
        `Cannot reject a leave request with status "${leave.status}".`
      );
    }

    const transitioned = await leaveRepository.transitionPendingStatus({
      id: leave._id,
      expectedStatus: 'pending',
      updateFields: {
        status: 'rejected',
        reviewedBy: actorUser._id,
        reviewedAt: new Date(),
        reviewComment,
      },
    });

    if (!transitioned) {
      throw new ApiError(409, 'Leave request was already processed.');
    }

    const updated = await leaveRepository.findById(id);

    if (leave.employeeId?.userId) {
      await notificationService.createNotification({
        recipientId: leave.employeeId.userId,
        title: 'Leave Request Rejected',
        message: `Your ${leave.leaveType} request (${leave.startDateKey} to ${leave.endDateKey}) was rejected.${reviewComment ? ` Reason: ${reviewComment}` : ''}`,
        type: 'leave_rejected',
        metadata: { leaveId: leave._id },
      });
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'LEAVE_REJECT',
      targetType: 'Leave',
      targetId: leave._id,
      details: {
        employeeId: leave.employeeId?._id,
        leaveType: leave.leaveType,
        reviewComment,
      },
      req,
    });

    await Promise.all([
      redisManager.cacheInvalidatePrefix('dashboard:'),
      redisManager.cacheInvalidatePrefix('radar:'),
    ]);
    realtimeHub.emitDomainUpdate('leaves', { action: 'rejected', leaveId: leave._id });

    return updated;
  },

  cancelLeave: async ({ id, actorUser, actorEmployee, req }) => {
    const leave = await leaveRepository.findById(id);
    if (!leave) {
      throw new ApiError(404, 'Leave request not found.');
    }

    const leaveEmpId = String(leave.employeeId?._id || leave.employeeId);
    const isOwner = actorEmployee && String(actorEmployee._id) === leaveEmpId;
    const isHrOrAdmin = ['admin', 'hr'].includes(actorUser.role);

    if (!isOwner && !isHrOrAdmin) {
      throw new ApiError(403, 'You are not authorized to cancel this leave request.');
    }

    if (!['pending', 'approved'].includes(leave.status)) {
      throw new ApiError(
        409,
        `Cannot cancel a leave request with status "${leave.status}".`
      );
    }

    const todayKey = formatDateKey(new Date());
    if (leave.status === 'approved' && !isHrOrAdmin && leave.startDateKey < todayKey) {
      throw new ApiError(
        400,
        'Approved leave that has already started cannot be self-cancelled. Contact HR/Admin.'
      );
    }

    const previousStatus = leave.status;
    const shouldRestoreBalance = previousStatus === 'approved' && leave.balanceDeducted;
    const balanceField = LEAVE_BALANCE_FIELD_MAP[leave.leaveType];
    const balanceKey = `leaveBalance.${balanceField}`;

    await runInTransaction(async (session) => {
      const transitioned = await leaveRepository.transitionPendingStatus({
        id: leave._id,
        expectedStatus: previousStatus,
        updateFields: {
          status: 'cancelled',
          cancelledBy: actorUser._id,
          cancelledAt: new Date(),
          balanceDeducted: false,
        },
        session,
      });

      if (!transitioned) {
        throw new ApiError(409, 'Leave request status changed concurrently.');
      }

      if (shouldRestoreBalance) {
        await Employee.findByIdAndUpdate(
          leave.employeeId._id,
          { $inc: { [balanceKey]: leave.totalDays } },
          withSessionOption(session)
        );
      }
    });

    const updated = await leaveRepository.findById(id);

    if (leave.employeeId?.userId && !isOwner) {
      await notificationService.createNotification({
        recipientId: leave.employeeId.userId,
        title: 'Leave Request Cancelled',
        message: `Your ${leave.leaveType} (${leave.startDateKey} to ${leave.endDateKey}) was cancelled by HR/Admin.`,
        type: 'leave_cancelled',
        metadata: { leaveId: leave._id, balanceRestored: shouldRestoreBalance },
      });
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'LEAVE_CANCEL',
      targetType: 'Leave',
      targetId: leave._id,
      details: {
        previousStatus,
        balanceRestored: shouldRestoreBalance,
        totalDays: leave.totalDays,
      },
      req,
    });

    await Promise.all([
      redisManager.cacheInvalidatePrefix('dashboard:'),
      redisManager.cacheInvalidatePrefix('radar:'),
    ]);
    realtimeHub.emitDomainUpdate('leaves', { action: 'cancelled', leaveId: leave._id });

    return updated;
  },
};

export default leaveService;
