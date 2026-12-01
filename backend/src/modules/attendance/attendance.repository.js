import Attendance from './attendance.model.js';

export const attendanceRepository = {
  create: async (data) => Attendance.create(data),

  findByEmployeeAndDateKey: async (employeeId, dateKey) => {
    return Attendance.findOne({ employeeId, dateKey });
  },

  findById: async (id) => {
    return Attendance.findById(id)
      .populate({
        path: 'employeeId',
        select: 'employeeCode firstName lastName designation departmentId reportingManagerId',
        populate: { path: 'departmentId', select: 'name' },
      })
      .populate('correctedBy', 'email role');
  },

  findPaginated: async ({ filter = {}, sort = { dateKey: -1, checkIn: -1 }, page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Attendance.find(filter)
        .populate({
          path: 'employeeId',
          select: 'employeeCode firstName lastName designation departmentId reportingManagerId',
          populate: { path: 'departmentId', select: 'name' },
        })
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Attendance.countDocuments(filter),
    ]);
    return { items, total };
  },

  save: async (doc) => doc.save(),
};

export default attendanceRepository;
