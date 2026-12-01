import Leave from './leave.model.js';
import { withSessionOption } from '../../utils/transaction.js';

export const leaveRepository = {
  create: async (data, session = null) => {
    const [leave] = await Leave.create([data], withSessionOption(session));
    return leave;
  },

  findById: async (id, { populate = true, session = null } = {}) => {
    const query = Leave.findById(id, null, withSessionOption(session));
    if (populate) {
      query
        .populate({
          path: 'employeeId',
          select:
            'employeeCode firstName lastName designation departmentId reportingManagerId userId leaveBalance',
          populate: { path: 'departmentId', select: 'name' },
        })
        .populate('reviewedBy', 'email role')
        .populate('cancelledBy', 'email role');
    }
    return query;
  },

  findOverlapping: async ({ employeeId, startDateKey, endDateKey }) => {
    return Leave.findOne({
      employeeId,
      status: { $in: ['pending', 'approved'] },
      startDateKey: { $lte: endDateKey },
      endDateKey: { $gte: startDateKey },
    });
  },

  findPaginated: async ({ filter = {}, sort = { createdAt: -1 }, page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Leave.find(filter)
        .populate({
          path: 'employeeId',
          select: 'employeeCode firstName lastName designation departmentId reportingManagerId',
          populate: { path: 'departmentId', select: 'name' },
        })
        .populate('reviewedBy', 'email role')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Leave.countDocuments(filter),
    ]);
    return { items, total };
  },

  transitionPendingStatus: async ({ id, expectedStatus, updateFields, session = null }) => {
    return Leave.findOneAndUpdate(
      { _id: id, status: expectedStatus },
      { $set: updateFields },
      { new: true, ...withSessionOption(session) }
    );
  },
};

export default leaveRepository;
