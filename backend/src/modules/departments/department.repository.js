import Department from './department.model.js';
import Employee from '../employees/employee.model.js';
import { withSessionOption } from '../../utils/transaction.js';

export const departmentRepository = {
  create: async (data, session = null) => {
    const [department] = await Department.create([data], withSessionOption(session));
    return department;
  },

  findById: async (id, { populateHead = false, session = null } = {}) => {
    const query = Department.findById(id, null, withSessionOption(session));
    if (populateHead) {
      query.populate('departmentHead', 'employeeCode firstName lastName designation');
    }
    return query;
  },

  findByNormalizedName: async (normalizedName, excludeId = null) => {
    const filter = { normalizedName };
    if (excludeId) {
      filter._id = { $ne: excludeId };
    }
    return Department.findOne(filter);
  },

  findPaginated: async ({ filter = {}, sort = { name: 1 }, page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Department.find(filter)
        .populate('departmentHead', 'employeeCode firstName lastName designation')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Department.countDocuments(filter),
    ]);

    const departmentIds = items.map((d) => d._id);
    const counts = await Employee.aggregate([
      {
        $match: {
          departmentId: { $in: departmentIds },
          employmentStatus: { $nin: ['inactive', 'terminated'] },
        },
      },
      { $group: { _id: '$departmentId', activeEmployeeCount: { $sum: 1 } } },
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c.activeEmployeeCount]));
    const enriched = items.map((dept) => ({
      ...dept,
      activeEmployeeCount: countMap.get(String(dept._id)) || 0,
    }));

    return { items: enriched, total };
  },

  updateById: async (id, updateData, session = null) => {
    const department = await Department.findById(id, null, withSessionOption(session));
    if (!department) return null;
    Object.assign(department, updateData);
    await department.save(withSessionOption(session));
    return department;
  },
};

export default departmentRepository;
