import Employee from '../employees/employee.model.js';
import Department from '../departments/department.model.js';
import Attendance from '../attendance/attendance.model.js';
import Leave from '../leaves/leave.model.js';

export const dashboardRepository = {
  getEmployeeCounts: async () => {
    const [totalEmployees, activeEmployees, statusBreakdown] = await Promise.all([
      Employee.countDocuments(),
      Employee.countDocuments({ employmentStatus: 'active' }),
      Employee.aggregate([
        { $group: { _id: '$employmentStatus', count: { $sum: 1 } } },
      ]),
    ]);
    return {
      totalEmployees,
      activeEmployees,
      byStatus: Object.fromEntries(statusBreakdown.map((s) => [s._id, s.count])),
    };
  },

  getDepartmentStats: async () => {
    const [totalDepartments, activeDepartments, perDepartment] = await Promise.all([
      Department.countDocuments(),
      Department.countDocuments({ isActive: true }),
      Department.aggregate([
        {
          $lookup: {
            from: 'employees',
            localField: '_id',
            foreignField: 'departmentId',
            as: 'employees',
          },
        },
        {
          $project: {
            _id: 1,
            name: 1,
            isActive: 1,
            totalEmployees: { $size: '$employees' },
            activeEmployees: {
              $size: {
                $filter: {
                  input: '$employees',
                  as: 'emp',
                  cond: { $eq: ['$$emp.employmentStatus', 'active'] },
                },
              },
            },
          },
        },
        { $sort: { name: 1 } },
      ]),
    ]);

    return { totalDepartments, activeDepartments, perDepartment };
  },

  getAttendanceSummaryForRange: async ({ startDateKey, endDateKey, employeeIds = null }) => {
    const match = {
      dateKey: { $gte: startDateKey, $lte: endDateKey },
    };
    if (employeeIds) {
      match.employeeId = { $in: employeeIds };
    }

    const summary = await Attendance.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalMinutes: { $sum: '$totalWorkingMinutes' },
          checkedOutCount: {
            $sum: { $cond: [{ $ne: ['$checkOut', null] }, 1, 0] },
          },
        },
      },
    ]);

    const byStatus = {};
    let totalRecords = 0;
    let totalMinutes = 0;
    let checkedOutCount = 0;

    for (const row of summary) {
      byStatus[row._id] = row.count;
      totalRecords += row.count;
      totalMinutes += row.totalMinutes;
      checkedOutCount += row.checkedOutCount;
    }

    return {
      totalRecords,
      checkedOutCount,
      averageWorkingMinutes:
        checkedOutCount > 0 ? Math.round(totalMinutes / checkedOutCount) : 0,
      byStatus,
    };
  },

  getPendingLeavesSummary: async ({ employeeIds = null, limit = 10 } = {}) => {
    const filter = { status: 'pending' };
    if (employeeIds) {
      filter.employeeId = { $in: employeeIds };
    }

    const [pendingCount, byType, recentPending] = await Promise.all([
      Leave.countDocuments(filter),
      Leave.aggregate([
        { $match: filter },
        { $group: { _id: '$leaveType', count: { $sum: 1 }, totalDays: { $sum: '$totalDays' } } },
      ]),
      Leave.find(filter)
        .populate({
          path: 'employeeId',
          select: 'employeeCode firstName lastName designation departmentId',
          populate: { path: 'departmentId', select: 'name' },
        })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean(),
    ]);

    return {
      pendingCount,
      byType,
      recentPending,
    };
  },
};

export default dashboardRepository;
