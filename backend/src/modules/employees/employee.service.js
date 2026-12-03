import employeeRepository, { formatEmployeeRecord } from './employee.repository.js';
import userRepository from '../users/user.repository.js';
import User from '../users/user.model.js';
import Department from '../departments/department.model.js';
import Employee from './employee.model.js';
import Attendance from '../attendance/attendance.model.js';
import Leave from '../leaves/leave.model.js';
import ApiError from '../../utils/ApiError.js';
import generateEmployeeCode from '../../utils/generateEmployeeCode.js';
import { runInTransaction, withSessionOption } from '../../utils/transaction.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import { notificationService } from '../notifications/notification.service.js';

const validateDepartmentReference = async (departmentId, session = null) => {
  const department = await Department.findById(departmentId, null, withSessionOption(session));
  if (!department) {
    throw new ApiError(400, 'Referenced department does not exist.');
  }
  if (!department.isActive) {
    throw new ApiError(400, 'Cannot assign employee to an inactive department.');
  }
  return department;
};

const validateManagerReference = async (managerId, employeeId = null, session = null) => {
  if (!managerId) return null;
  if (employeeId && String(managerId) === String(employeeId)) {
    throw new ApiError(400, 'An employee cannot be their own reporting manager.');
  }
  const manager = await Employee.findById(managerId, null, withSessionOption(session));
  if (!manager) {
    throw new ApiError(400, 'Referenced reporting manager does not exist.');
  }
  if (['inactive', 'terminated'].includes(manager.employmentStatus)) {
    throw new ApiError(400, 'Reporting manager must be an active employee.');
  }
  return manager;
};

export const employeeService = {
  createEmployee: async ({ payload, actorUser, req }) => {
    if (payload.role === 'admin' && actorUser.role !== 'admin') {
      throw new ApiError(403, 'Only administrators can create administrator accounts.');
    }

    if (payload.employeeCode && actorUser.role !== 'admin') {
      throw new ApiError(403, 'Only administrators can assign a manual employee ID.');
    }

    const existingUser = await userRepository.findByEmail(payload.email);
    if (existingUser) {
      throw new ApiError(409, 'An account with this email address already exists.');
    }

    if (payload.employeeCode) {
      const existingCode = await employeeRepository.findByCode(payload.employeeCode);
      if (existingCode) {
        throw new ApiError(409, `Employee code "${payload.employeeCode}" already exists.`);
      }
    }

    const createdEmployee = await runInTransaction(async (session) => {
      await validateDepartmentReference(payload.departmentId, session);
      if (payload.reportingManagerId) {
        await validateManagerReference(payload.reportingManagerId, null, session);
      }

      const employeeCode =
        payload.employeeCode || (await generateEmployeeCode(session));

      const isUserActive = !['inactive', 'terminated'].includes(payload.employmentStatus);

      const user = await userRepository.create(
        {
          email: payload.email,
          password: payload.password,
          role: payload.role,
          isActive: isUserActive,
        },
        session
      );

      try {
        const employee = await employeeRepository.create(
          {
            employeeCode,
            userId: user._id,
            firstName: payload.firstName,
            lastName: payload.lastName,
            phone: payload.phone || '',
            departmentId: payload.departmentId,
            designation: payload.designation,
            reportingManagerId: payload.reportingManagerId || null,
            joiningDate: payload.joiningDate,
            employmentStatus: payload.employmentStatus,
            profileImage: payload.profileImage || null,
            leaveBalance: {
              casual: payload.leaveBalance?.casual ?? 12,
              sick: payload.leaveBalance?.sick ?? 10,
              earned: payload.leaveBalance?.earned ?? 15,
            },
          },
          session
        );

        return employee;
      } catch (err) {
        if (!session) {
          await User.findByIdAndDelete(user._id).catch(() => {});
        }
        throw err;
      }
    });

    const populated = await employeeRepository.findById(createdEmployee._id);

    await notificationService.createNotification({
      recipientId: populated.userId._id,
      title: 'Welcome to PeopleHub',
      message: `Your employee profile (${populated.employeeCode}) has been created.`,
      type: 'employee_created',
      metadata: { employeeId: populated._id, employeeCode: populated.employeeCode },
    });

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'EMPLOYEE_CREATE',
      targetType: 'Employee',
      targetId: populated._id,
      details: {
        employeeCode: populated.employeeCode,
        email: populated.userId.email,
        role: populated.userId.role,
        departmentId: populated.departmentId?._id,
      },
      req,
    });

    return formatEmployeeRecord(populated);
  },

  listEmployees: async ({ query, actorUser, actorEmployee }) => {
    if (actorUser.role === 'employee') {
      throw new ApiError(403, 'Employees are not permitted to access the employee directory.');
    }

    const {
      page,
      limit,
      sortBy = 'createdAt',
      sortOrder,
      search,
      departmentId,
      designation,
      employmentStatus,
    } = query;

    const filter = {};

    if (actorUser.role === 'manager') {
      if (!actorEmployee) {
        return {
          employees: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        };
      }
      filter.$or = [
        { reportingManagerId: actorEmployee._id },
        { _id: actorEmployee._id },
      ];
    }

    if (departmentId) {
      filter.departmentId = departmentId;
    }

    if (designation) {
      const escaped = designation.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.designation = { $regex: escaped, $options: 'i' };
    }

    if (employmentStatus) {
      filter.employmentStatus = employmentStatus;
    }

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const matchingUserIds = await employeeRepository.findMatchingUserIdsByEmail(search);
      const searchConditions = [
        { firstName: { $regex: escaped, $options: 'i' } },
        { lastName: { $regex: escaped, $options: 'i' } },
        { employeeCode: { $regex: escaped, $options: 'i' } },
        { designation: { $regex: escaped, $options: 'i' } },
        ...(matchingUserIds.length > 0 ? [{ userId: { $in: matchingUserIds } }] : []),
      ];

      if (filter.$or) {
        const managerScope = filter.$or;
        delete filter.$or;
        filter.$and = [{ $or: managerScope }, { $or: searchConditions }];
      } else {
        filter.$or = searchConditions;
      }
    }

    const allowedSort = new Set([
      'createdAt',
      'firstName',
      'lastName',
      'employeeCode',
      'joiningDate',
      'designation',
      'employmentStatus',
    ]);
    const safeSortBy = allowedSort.has(sortBy) ? sortBy : 'createdAt';
    const sort = { [safeSortBy]: sortOrder === 'asc' ? 1 : -1 };

    const { items, total } = await employeeRepository.findPaginated({
      filter,
      sort,
      page,
      limit,
    });

    return {
      employees: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  getEmployeeById: async ({ id, actorUser, actorEmployee }) => {
    const employee = await employeeRepository.findById(id);
    if (!employee) {
      throw new ApiError(404, 'Employee not found.');
    }

    const isOwner = actorEmployee && String(actorEmployee._id) === String(employee._id);
    const isDirectManager =
      actorUser.role === 'manager' &&
      actorEmployee &&
      employee.reportingManagerId &&
      String(employee.reportingManagerId._id || employee.reportingManagerId) ===
        String(actorEmployee._id);

    if (actorUser.role === 'employee' && !isOwner) {
      throw new ApiError(403, 'You are not authorized to view another employee profile.');
    }

    if (actorUser.role === 'manager' && !isOwner && !isDirectManager) {
      throw new ApiError(403, 'Managers can only view their own profile or direct reports.');
    }

    return formatEmployeeRecord(employee);
  },

  updateEmployee: async ({ id, payload, actorUser, req }) => {
    const existing = await employeeRepository.findById(id, { populate: true });
    if (!existing) {
      throw new ApiError(404, 'Employee not found.');
    }

    const linkedUser = existing.userId;
    if (actorUser.role === 'hr' && linkedUser?.role === 'admin') {
      throw new ApiError(403, 'HR users cannot modify administrator employee records.');
    }

    if (
      payload.employmentStatus &&
      ['inactive', 'terminated'].includes(payload.employmentStatus) &&
      linkedUser?.role === 'admin' &&
      linkedUser?.isActive
    ) {
      if (String(linkedUser._id) === String(actorUser._id)) {
        throw new ApiError(400, 'You cannot deactivate your own employee record.');
      }
      const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdminCount <= 1) {
        throw new ApiError(409, 'Cannot deactivate the last active administrator account.');
      }
    }

    const updated = await runInTransaction(async (session) => {
      if (payload.departmentId) {
        await validateDepartmentReference(payload.departmentId, session);
      }

      if (payload.reportingManagerId !== undefined && payload.reportingManagerId !== null) {
        await validateManagerReference(payload.reportingManagerId, id, session);
      }

      const updateFields = { ...payload };
      if (payload.leaveBalance) {
        updateFields.leaveBalance = {
          casual: payload.leaveBalance.casual ?? existing.leaveBalance.casual,
          sick: payload.leaveBalance.sick ?? existing.leaveBalance.sick,
          earned: payload.leaveBalance.earned ?? existing.leaveBalance.earned,
        };
      }

      const savedEmployee = await employeeRepository.updateById(id, updateFields, session);

      if (payload.employmentStatus && linkedUser) {
        const shouldBeActive = !['inactive', 'terminated'].includes(payload.employmentStatus);
        await userRepository.updateById(
          linkedUser._id || linkedUser,
          { isActive: shouldBeActive },
          session
        );
        if (!shouldBeActive) {
          await Department.updateMany(
            { departmentHead: existing._id },
            { $set: { departmentHead: null } },
            withSessionOption(session)
          );
        }
      } else if (
        payload.employmentStatus &&
        ['inactive', 'terminated'].includes(payload.employmentStatus)
      ) {
        await Department.updateMany(
          { departmentHead: existing._id },
          { $set: { departmentHead: null } },
          withSessionOption(session)
        );
      }

      return savedEmployee;
    });

    if (updated.userId?._id) {
      await notificationService.createNotification({
        recipientId: updated.userId._id,
        title: 'Profile Updated',
        message: 'Your employee profile details have been updated by HR/Admin.',
        type: 'account_updated',
        metadata: { employeeId: updated._id },
      });
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'EMPLOYEE_UPDATE',
      targetType: 'Employee',
      targetId: updated._id,
      details: payload,
      req,
    });

    return formatEmployeeRecord(updated);
  },

  deactivateEmployee: async ({ id, permanent = false, actorUser, req }) => {
    const employee = await employeeRepository.findById(id, { populate: true });
    if (!employee) {
      throw new ApiError(404, 'Employee not found.');
    }

    const linkedUser = employee.userId;
    const linkedUserId = linkedUser?._id || linkedUser || null;
    if (linkedUserId && String(linkedUserId) === String(actorUser._id)) {
      throw new ApiError(400, 'You cannot deactivate your own employee record.');
    }

    if (actorUser.role === 'hr' && linkedUser?.role === 'admin') {
      throw new ApiError(403, 'HR users cannot deactivate administrator accounts.');
    }

    if (linkedUser?.role === 'admin' && linkedUser?.isActive) {
      const activeAdminCount = await User.countDocuments({ role: 'admin', isActive: true });
      if (activeAdminCount <= 1) {
        throw new ApiError(409, 'Cannot deactivate the last active administrator account.');
      }
    }

    const [attendanceCount, leaveCount] = await Promise.all([
      Attendance.countDocuments({ employeeId: employee._id }),
      Leave.countDocuments({ employeeId: employee._id }),
    ]);

    if (permanent) {
      if (attendanceCount > 0 || leaveCount > 0) {
        throw new ApiError(
          409,
          'Employee record cannot be permanently deleted because historical attendance or leave data exists. Deactivate the employee instead.'
        );
      }

      await runInTransaction(async (session) => {
        await Department.updateMany(
          { departmentHead: employee._id },
          { $set: { departmentHead: null } },
          withSessionOption(session)
        );
        await employeeRepository.deleteById(employee._id, session);
        if (linkedUserId) {
          await userRepository.updateById(linkedUserId, { isActive: false }, session);
        }
      });

      await recordAuditLog({
        actorId: actorUser._id,
        action: 'EMPLOYEE_PERMANENT_DELETE',
        targetType: 'Employee',
        targetId: employee._id,
        details: { employeeCode: employee.employeeCode },
        req,
      });

      return { deactivated: false, deleted: true, employeeCode: employee.employeeCode };
    }

    const deactivated = await runInTransaction(async (session) => {
      const updatedEmp = await employeeRepository.updateById(
        employee._id,
        { employmentStatus: 'inactive' },
        session
      );
      if (linkedUserId) {
        await userRepository.updateById(linkedUserId, { isActive: false }, session);
      }
      await Department.updateMany(
        { departmentHead: employee._id },
        { $set: { departmentHead: null } },
        withSessionOption(session)
      );
      return updatedEmp;
    });

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'EMPLOYEE_DEACTIVATE',
      targetType: 'Employee',
      targetId: employee._id,
      details: {
        employeeCode: employee.employeeCode,
        historicalRecordsPreserved: attendanceCount + leaveCount > 0,
      },
      req,
    });

    return {
      deactivated: true,
      deleted: false,
      employee: formatEmployeeRecord(deactivated),
    };
  },
};

export default employeeService;
