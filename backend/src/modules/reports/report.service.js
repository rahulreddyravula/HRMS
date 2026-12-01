import ApiError from '../../utils/ApiError.js';
import {
  getMonthDateKeyRange,
  getOrgTimeParts,
} from '../../utils/dateUtils.js';
import Employee from '../employees/employee.model.js';
import reportRepository from './report.repository.js';

const resolveScopedEmployeeIds = async ({
  actorUser,
  actorEmployee,
  departmentId,
  employeeId,
}) => {
  const empFilter = {};

  if (actorUser.role === 'manager') {
    if (!actorEmployee) return [];
    empFilter.$or = [
      { reportingManagerId: actorEmployee._id },
      { _id: actorEmployee._id },
    ];
  }

  if (departmentId) {
    empFilter.departmentId = reportRepository.toObjectId(departmentId);
  }

  if (employeeId) {
    empFilter._id = reportRepository.toObjectId(employeeId);
  }

  if (Object.keys(empFilter).length === 0) {
    return null;
  }

  const employees = await Employee.find(empFilter).select('_id').lean();
  return employees.map((e) => e._id);
};

export const reportService = {
  getAttendanceReport: async ({ query, actorUser, actorEmployee }) => {
    const now = new Date();
    const orgParts = getOrgTimeParts(now);

    let { startDate, endDate, month, year, departmentId, employeeId } = query;
    if (!startDate && !endDate) {
      const targetYear = year || orgParts.year;
      const targetMonth = month || orgParts.month;
      const range = getMonthDateKeyRange(targetYear, targetMonth);
      startDate = range.startDateKey;
      endDate = range.endDateKey;
    } else if (startDate && endDate && endDate < startDate) {
      throw new ApiError(400, 'endDate cannot be earlier than startDate.');
    }

    const matchFilter = {
      dateKey: {
        ...(startDate ? { $gte: startDate } : {}),
        ...(endDate ? { $lte: endDate } : {}),
      },
    };

    const scopedIds = await resolveScopedEmployeeIds({
      actorUser,
      actorEmployee,
      departmentId,
      employeeId,
    });
    if (scopedIds !== null) {
      matchFilter.employeeId = { $in: scopedIds };
    }

    const { statusSummary, employeeSummary } =
      await reportRepository.aggregateAttendance({ matchFilter });

    return {
      period: { startDate, endDate },
      statusSummary,
      employeeSummary,
    };
  },

  getEmployeesReport: async ({ query }) => {
    const matchFilter = {};
    if (query.departmentId) {
      matchFilter.departmentId = reportRepository.toObjectId(query.departmentId);
    }
    if (query.employmentStatus) {
      matchFilter.employmentStatus = query.employmentStatus;
    }

    return reportRepository.aggregateEmployees({ matchFilter });
  },

  getLeavesReport: async ({ query, actorUser, actorEmployee }) => {
    const { startDate, endDate, status, leaveType, departmentId } = query;
    if (startDate && endDate && endDate < startDate) {
      throw new ApiError(400, 'endDate cannot be earlier than startDate.');
    }

    const matchFilter = {};
    if (status) matchFilter.status = status;
    if (leaveType) matchFilter.leaveType = leaveType;
    if (startDate) matchFilter.endDateKey = { $gte: startDate };
    if (endDate) matchFilter.startDateKey = { $lte: endDate };

    const scopedIds = await resolveScopedEmployeeIds({
      actorUser,
      actorEmployee,
      departmentId,
    });
    if (scopedIds !== null) {
      matchFilter.employeeId = { $in: scopedIds };
    }

    return reportRepository.aggregateLeaves({ matchFilter });
  },
};

export default reportService;
