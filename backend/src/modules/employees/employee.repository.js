import Employee from './employee.model.js';
import User from '../users/user.model.js';
import { withSessionOption } from '../../utils/transaction.js';

export const formatEmployeeRecord = (emp) => {
  if (!emp) return null;
  const plain = typeof emp.toObject === 'function' ? emp.toObject() : { ...emp };
  const linkedUser = plain.userId && typeof plain.userId === 'object' ? plain.userId : null;
  return {
    ...plain,
    fullName: `${plain.firstName || ''} ${plain.lastName || ''}`.trim(),
    email: linkedUser?.email || null,
  };
};

export const employeeRepository = {
  create: async (data, session = null) => {
    const [employee] = await Employee.create([data], withSessionOption(session));
    return employee;
  },

  findById: async (id, { populate = true, session = null } = {}) => {
    const query = Employee.findById(id, null, withSessionOption(session));
    if (populate) {
      query
        .populate('userId', 'email role isActive lastLoginAt')
        .populate('departmentId', 'name isActive')
        .populate('reportingManagerId', 'employeeCode firstName lastName designation');
    }
    return query;
  },

  findByUserId: async (userId, session = null) => {
    return Employee.findOne({ userId }, null, withSessionOption(session));
  },

  findByCode: async (employeeCode, excludeId = null) => {
    const filter = { employeeCode: String(employeeCode).trim().toUpperCase() };
    if (excludeId) {
      filter._id = { $ne: excludeId };
    }
    return Employee.findOne(filter);
  },

  findMatchingUserIdsByEmail: async (search) => {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const users = await User.find({
      email: { $regex: escaped, $options: 'i' },
    })
      .select('_id')
      .lean();
    return users.map((u) => u._id);
  },

  findPaginated: async ({ filter = {}, sort = { createdAt: -1 }, page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Employee.find(filter)
        .populate('userId', 'email role isActive')
        .populate('departmentId', 'name isActive')
        .populate('reportingManagerId', 'employeeCode firstName lastName designation')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Employee.countDocuments(filter),
    ]);

    return {
      items: items.map(formatEmployeeRecord),
      total,
    };
  },

  updateById: async (id, updateData, session = null) => {
    return Employee.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
      ...withSessionOption(session),
    })
      .populate('userId', 'email role isActive')
      .populate('departmentId', 'name isActive')
      .populate('reportingManagerId', 'employeeCode firstName lastName designation');
  },

  deleteById: async (id, session = null) => {
    return Employee.findByIdAndDelete(id, withSessionOption(session));
  },
};

export default employeeRepository;
