import ApiError from '../../utils/ApiError.js';
import {
  formatDateKey,
  getMonthDateKeyRange,
  getOrgTimeParts,
} from '../../utils/dateUtils.js';
import Employee from '../employees/employee.model.js';
import Attendance from '../attendance/attendance.model.js';
import Leave from '../leaves/leave.model.js';
import dashboardRepository from './dashboard.repository.js';
import redisManager from '../../utils/redisClient.js';

export const dashboardService = {
  getAdminDashboard: async () => {
    const now = new Date();
    const todayKey = formatDateKey(now);
    return redisManager.cacheRemember(`dashboard:admin:${todayKey}`, 20, async () => {
      const { year, month } = getOrgTimeParts(now);
      const monthRange = getMonthDateKeyRange(year, month);

      const [
        employeeCounts,
        departmentStats,
        todaysAttendance,
        monthlyAttendanceSummary,
        pendingLeaves,
      ] = await Promise.all([
        dashboardRepository.getEmployeeCounts(),
        dashboardRepository.getDepartmentStats(),
        dashboardRepository.getAttendanceSummaryForRange({
          startDateKey: todayKey,
          endDateKey: todayKey,
        }),
        dashboardRepository.getAttendanceSummaryForRange(monthRange),
        dashboardRepository.getPendingLeavesSummary({ limit: 10 }),
      ]);

      return {
        dateKey: todayKey,
        totalEmployees: employeeCounts.totalEmployees,
        activeEmployees: employeeCounts.activeEmployees,
        employeeStatusBreakdown: employeeCounts.byStatus,
        totalDepartments: departmentStats.totalDepartments,
        activeDepartments: departmentStats.activeDepartments,
        todaysAttendance: {
          ...todaysAttendance,
          notCheckedInCount: Math.max(
            0,
            employeeCounts.activeEmployees - todaysAttendance.totalRecords
          ),
        },
        pendingLeaveRequests: pendingLeaves,
        monthlyAttendanceSummary: {
          year,
          month,
          ...monthlyAttendanceSummary,
        },
      };
    });
  },

  getHrDashboard: async () => {
    const now = new Date();
    const todayKey = formatDateKey(now);
    return redisManager.cacheRemember(`dashboard:hr:${todayKey}`, 20, async () => {
      const { year, month } = getOrgTimeParts(now);
      const monthRange = getMonthDateKeyRange(year, month);

      const [
        employeeStats,
        departmentStats,
        todaysAttendance,
        monthlyAttendance,
        pendingLeaves,
      ] = await Promise.all([
        dashboardRepository.getEmployeeCounts(),
        dashboardRepository.getDepartmentStats(),
        dashboardRepository.getAttendanceSummaryForRange({
          startDateKey: todayKey,
          endDateKey: todayKey,
        }),
        dashboardRepository.getAttendanceSummaryForRange(monthRange),
        dashboardRepository.getPendingLeavesSummary({ limit: 15 }),
      ]);

      return {
        dateKey: todayKey,
        employeeStatistics: employeeStats,
        departmentStatistics: departmentStats,
        attendanceReports: {
          today: todaysAttendance,
          currentMonth: { year, month, ...monthlyAttendance },
        },
        pendingLeaveRequests: pendingLeaves,
      };
    });
  },

  getManagerDashboard: async ({ actorEmployee }) => {
    const now = new Date();
    const todayKey = formatDateKey(now);

    if (!actorEmployee) {
      return {
        dateKey: todayKey,
        teamSize: 0,
        teamAttendance: { totalRecords: 0, byStatus: {}, records: [] },
        pendingTeamLeaveRequests: { pendingCount: 0, byType: [], recentPending: [] },
      };
    }

    const teamMembers = await Employee.find({
      reportingManagerId: actorEmployee._id,
      employmentStatus: { $nin: ['inactive', 'terminated'] },
    })
      .select('_id employeeCode firstName lastName designation departmentId')
      .populate('departmentId', 'name')
      .lean();

    const teamIds = teamMembers.map((m) => m._id);

    const [teamAttendanceSummary, todaysRecords, pendingTeamLeaves] = await Promise.all([
      dashboardRepository.getAttendanceSummaryForRange({
        startDateKey: todayKey,
        endDateKey: todayKey,
        employeeIds: teamIds,
      }),
      Attendance.find({
        employeeId: { $in: teamIds },
        dateKey: todayKey,
      })
        .populate('employeeId', 'employeeCode firstName lastName designation')
        .lean(),
      dashboardRepository.getPendingLeavesSummary({
        employeeIds: teamIds,
        limit: 15,
      }),
    ]);

    return {
      dateKey: todayKey,
      teamSize: teamMembers.length,
      teamMembers,
      teamAttendance: {
        ...teamAttendanceSummary,
        notCheckedInCount: Math.max(0, teamMembers.length - teamAttendanceSummary.totalRecords),
        records: todaysRecords,
      },
      pendingTeamLeaveRequests: pendingTeamLeaves,
    };
  },

  getEmployeeDashboard: async ({ actorUser, actorEmployee }) => {
    if (!actorEmployee) {
      throw new ApiError(
        400,
        'Your user account is not linked to an employee profile. Contact HR/Admin.'
      );
    }

    const now = new Date();
    const todayKey = formatDateKey(now);
    const { year, month } = getOrgTimeParts(now);
    const monthRange = getMonthDateKeyRange(year, month);

    const [
      employeeProfile,
      todaysAttendance,
      attendanceHistory,
      monthlyAttendanceSummary,
      leaveHistory,
      leaveStatusBreakdown,
    ] = await Promise.all([
      Employee.findById(actorEmployee._id)
        .populate('departmentId', 'name description')
        .populate('reportingManagerId', 'employeeCode firstName lastName designation')
        .lean(),
      Attendance.findOne({
        employeeId: actorEmployee._id,
        dateKey: todayKey,
      }).lean(),
      Attendance.find({ employeeId: actorEmployee._id })
        .sort({ dateKey: -1 })
        .limit(10)
        .lean(),
      dashboardRepository.getAttendanceSummaryForRange({
        ...monthRange,
        employeeIds: [actorEmployee._id],
      }),
      Leave.find({ employeeId: actorEmployee._id })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      Leave.aggregate([
        { $match: { employeeId: actorEmployee._id } },
        { $group: { _id: '$status', count: { $sum: 1 }, totalDays: { $sum: '$totalDays' } } },
      ]),
    ]);

    return {
      dateKey: todayKey,
      profileSummary: {
        _id: employeeProfile._id,
        employeeCode: employeeProfile.employeeCode,
        firstName: employeeProfile.firstName,
        lastName: employeeProfile.lastName,
        fullName: `${employeeProfile.firstName} ${employeeProfile.lastName}`.trim(),
        email: actorUser.email,
        phone: employeeProfile.phone,
        designation: employeeProfile.designation,
        department: employeeProfile.departmentId,
        reportingManager: employeeProfile.reportingManagerId,
        joiningDate: employeeProfile.joiningDate,
        employmentStatus: employeeProfile.employmentStatus,
        profileImage: employeeProfile.profileImage,
      },
      todaysAttendance: todaysAttendance || null,
      attendanceHistory,
      monthlyAttendanceSummary: {
        year,
        month,
        ...monthlyAttendanceSummary,
      },
      leaveBalance: employeeProfile.leaveBalance,
      leaveSummaryByStatus: Object.fromEntries(
        leaveStatusBreakdown.map((item) => [
          item._id,
          { count: item.count, totalDays: item.totalDays },
        ])
      ),
      leaveHistory,
    };
  },
};

export default dashboardService;
