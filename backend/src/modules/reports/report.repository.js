import mongoose from 'mongoose';
import Attendance from '../attendance/attendance.model.js';
import Employee from '../employees/employee.model.js';
import Leave from '../leaves/leave.model.js';

export const reportRepository = {
  aggregateAttendance: async ({ matchFilter }) => {
    const [statusSummary, employeeSummary] = await Promise.all([
      Attendance.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalWorkingMinutes: { $sum: '$totalWorkingMinutes' },
          },
        },
      ]),
      Attendance.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: '$employeeId',
            totalDaysLogged: { $sum: 1 },
            totalWorkingMinutes: { $sum: '$totalWorkingMinutes' },
            presentDays: {
              $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] },
            },
            lateDays: {
              $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] },
            },
            halfDays: {
              $sum: { $cond: [{ $eq: ['$status', 'half_day'] }, 1, 0] },
            },
          },
        },
        {
          $lookup: {
            from: 'employees',
            localField: '_id',
            foreignField: '_id',
            as: 'employee',
          },
        },
        { $unwind: '$employee' },
        {
          $lookup: {
            from: 'departments',
            localField: 'employee.departmentId',
            foreignField: '_id',
            as: 'department',
          },
        },
        {
          $unwind: {
            path: '$department',
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            _id: 0,
            employeeId: '$_id',
            employeeCode: '$employee.employeeCode',
            name: { $concat: ['$employee.firstName', ' ', '$employee.lastName'] },
            designation: '$employee.designation',
            departmentName: '$department.name',
            totalDaysLogged: 1,
            totalWorkingMinutes: 1,
            averageWorkingMinutes: {
              $cond: [
                { $gt: ['$totalDaysLogged', 0] },
                { $round: [{ $divide: ['$totalWorkingMinutes', '$totalDaysLogged'] }, 0] },
                0,
              ],
            },
            presentDays: 1,
            lateDays: 1,
            halfDays: 1,
          },
        },
        { $sort: { employeeCode: 1 } },
      ]),
    ]);

    return { statusSummary, employeeSummary };
  },

  aggregateEmployees: async ({ matchFilter }) => {
    const [totalCount, byStatus, byDepartment, byDesignation] = await Promise.all([
      Employee.countDocuments(matchFilter),
      Employee.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$employmentStatus', count: { $sum: 1 } } },
      ]),
      Employee.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$departmentId', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'departments',
            localField: '_id',
            foreignField: '_id',
            as: 'department',
          },
        },
        { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 0,
            departmentId: '$_id',
            departmentName: { $ifNull: ['$department.name', 'Unassigned'] },
            count: 1,
          },
        },
        { $sort: { count: -1 } },
      ]),
      Employee.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$designation', count: { $sum: 1 } } },
        { $project: { _id: 0, designation: '$_id', count: 1 } },
        { $sort: { count: -1 } },
        { $limit: 15 },
      ]),
    ]);

    return { totalCount, byStatus, byDepartment, byDesignation };
  },

  aggregateLeaves: async ({ matchFilter }) => {
    const [byStatus, byType, byEmployee] = await Promise.all([
      Leave.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalDays: { $sum: '$totalDays' },
          },
        },
      ]),
      Leave.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: '$leaveType',
            count: { $sum: 1 },
            totalDays: { $sum: '$totalDays' },
          },
        },
      ]),
      Leave.aggregate([
        { $match: matchFilter },
        {
          $group: {
            _id: '$employeeId',
            requestCount: { $sum: 1 },
            totalDaysRequested: { $sum: '$totalDays' },
            approvedDays: {
              $sum: { $cond: [{ $eq: ['$status', 'approved'] }, '$totalDays', 0] },
            },
          },
        },
        {
          $lookup: {
            from: 'employees',
            localField: '_id',
            foreignField: '_id',
            as: 'employee',
          },
        },
        { $unwind: '$employee' },
        {
          $project: {
            _id: 0,
            employeeId: '$_id',
            employeeCode: '$employee.employeeCode',
            name: { $concat: ['$employee.firstName', ' ', '$employee.lastName'] },
            requestCount: 1,
            totalDaysRequested: 1,
            approvedDays: 1,
          },
        },
        { $sort: { approvedDays: -1 } },
      ]),
    ]);

    return { byStatus, byType, byEmployee };
  },

  toObjectId: (id) => new mongoose.Types.ObjectId(id),
};

export default reportRepository;
