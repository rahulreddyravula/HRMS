import departmentRepository from './department.repository.js';
import Employee from '../employees/employee.model.js';
import ApiError from '../../utils/ApiError.js';
import { recordAuditLog } from '../audit/auditLog.service.js';

const validateDepartmentHead = async (employeeId) => {
  if (!employeeId) return null;
  const employee = await Employee.findById(employeeId).select('_id employmentStatus');
  if (!employee) {
    throw new ApiError(400, 'Referenced department head employee does not exist.');
  }
  if (['inactive', 'terminated'].includes(employee.employmentStatus)) {
    throw new ApiError(400, 'Department head must be an active employee.');
  }
  return employee._id;
};

export const departmentService = {
  createDepartment: async ({ payload, actorUser, req }) => {
    const normalizedName = payload.name.trim().replace(/\s+/g, ' ').toLowerCase();
    const existing = await departmentRepository.findByNormalizedName(normalizedName);
    if (existing) {
      throw new ApiError(409, `Department "${existing.name}" already exists.`);
    }

    if (payload.departmentHead) {
      await validateDepartmentHead(payload.departmentHead);
    }

    const department = await departmentRepository.create({
      name: payload.name,
      normalizedName,
      description: payload.description || '',
      departmentHead: payload.departmentHead || null,
      isActive: payload.isActive ?? true,
    });

    await department.populate('departmentHead', 'employeeCode firstName lastName designation');

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'DEPARTMENT_CREATE',
      targetType: 'Department',
      targetId: department._id,
      details: { name: department.name },
      req,
    });

    return department;
  },

  listDepartments: async (query) => {
    const { page, limit, sortBy = 'name', sortOrder, search, isActive } = query;
    const filter = {};
    if (typeof isActive === 'boolean') {
      filter.isActive = isActive;
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: escaped, $options: 'i' } },
        { description: { $regex: escaped, $options: 'i' } },
      ];
    }

    const allowedSort = new Set(['name', 'createdAt', 'isActive']);
    const safeSortBy = allowedSort.has(sortBy) ? sortBy : 'name';
    const sort = { [safeSortBy]: sortOrder === 'desc' ? -1 : 1 };

    const { items, total } = await departmentRepository.findPaginated({
      filter,
      sort,
      page,
      limit,
    });

    return {
      departments: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  getDepartmentById: async (id) => {
    const department = await departmentRepository.findById(id, { populateHead: true });
    if (!department) {
      throw new ApiError(404, 'Department not found.');
    }

    const activeEmployeeCount = await Employee.countDocuments({
      departmentId: department._id,
      employmentStatus: { $nin: ['inactive', 'terminated'] },
    });

    return {
      ...department.toObject(),
      activeEmployeeCount,
    };
  },

  updateDepartment: async ({ id, payload, actorUser, req }) => {
    const existing = await departmentRepository.findById(id);
    if (!existing) {
      throw new ApiError(404, 'Department not found.');
    }

    if (payload.name) {
      const normalizedName = payload.name.trim().replace(/\s+/g, ' ').toLowerCase();
      const duplicate = await departmentRepository.findByNormalizedName(normalizedName, id);
      if (duplicate) {
        throw new ApiError(409, `Department "${duplicate.name}" already exists.`);
      }
      payload.normalizedName = normalizedName;
    }

    if (payload.departmentHead !== undefined && payload.departmentHead !== null) {
      await validateDepartmentHead(payload.departmentHead);
    }

    if (payload.isActive === false) {
      const activeEmployees = await Employee.countDocuments({
        departmentId: id,
        employmentStatus: { $nin: ['inactive', 'terminated'] },
      });
      if (activeEmployees > 0) {
        throw new ApiError(
          409,
          `Cannot deactivate department while ${activeEmployees} active employee(s) are assigned to it.`
        );
      }
    }

    const updated = await departmentRepository.updateById(id, payload);
    await updated.populate('departmentHead', 'employeeCode firstName lastName designation');

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'DEPARTMENT_UPDATE',
      targetType: 'Department',
      targetId: updated._id,
      details: payload,
      req,
    });

    return updated;
  },

  deactivateDepartment: async ({ id, actorUser, req }) => {
    const department = await departmentRepository.findById(id);
    if (!department) {
      throw new ApiError(404, 'Department not found.');
    }

    if (!department.isActive) {
      return department;
    }

    const activeEmployees = await Employee.countDocuments({
      departmentId: id,
      employmentStatus: { $nin: ['inactive', 'terminated'] },
    });
    if (activeEmployees > 0) {
      throw new ApiError(
        409,
        `Cannot deactivate department while ${activeEmployees} active employee(s) are assigned to it. Reassign employees first.`
      );
    }

    const deactivated = await departmentRepository.updateById(id, { isActive: false });

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'DEPARTMENT_DEACTIVATE',
      targetType: 'Department',
      targetId: deactivated._id,
      details: { name: deactivated.name },
      req,
    });

    return deactivated;
  },

  getDepartmentEmployees: async ({ id, query, actorUser, actorEmployee }) => {
    const department = await departmentRepository.findById(id);
    if (!department) {
      throw new ApiError(404, 'Department not found.');
    }

    if (actorUser.role === 'employee') {
      throw new ApiError(403, 'Employees cannot view department member rosters.');
    }

    const { page, limit, sortBy = 'createdAt', sortOrder, employmentStatus } = query;
    const filter = { departmentId: id };
    if (employmentStatus) {
      filter.employmentStatus = employmentStatus;
    }

    const isDeptHead =
      department.departmentHead &&
      actorEmployee?._id &&
      String(department.departmentHead) === String(actorEmployee._id);

    if (actorUser.role === 'manager' && !isDeptHead) {
      filter.reportingManagerId = actorEmployee?._id || null;
    }

    const skip = (page - 1) * limit;
    const allowedSort = new Set(['createdAt', 'firstName', 'lastName', 'employeeCode', 'joiningDate']);
    const safeSortBy = allowedSort.has(sortBy) ? sortBy : 'createdAt';
    const sort = { [safeSortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [employees, total] = await Promise.all([
      Employee.find(filter)
        .populate('userId', 'email role isActive')
        .populate('reportingManagerId', 'employeeCode firstName lastName designation')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Employee.countDocuments(filter),
    ]);

    const formatted = employees.map((emp) => ({
      ...emp,
      email: emp.userId?.email || null,
    }));

    return {
      department: {
        _id: department._id,
        name: department.name,
        isActive: department.isActive,
      },
      employees: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },
};

export default departmentService;
