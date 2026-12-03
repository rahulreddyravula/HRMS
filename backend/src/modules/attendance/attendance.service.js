import env from '../../config/environment.js';
import ApiError from '../../utils/ApiError.js';
import {
  formatDateKey,
  getMonthDateKeyRange,
  getOrgTimeParts,
} from '../../utils/dateUtils.js';
import Employee from '../employees/employee.model.js';
import Shift from '../shifts/shift.model.js';
import AttendancePolicy from './attendancePolicy.model.js';
import attendanceRepository from './attendance.repository.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import redisManager from '../../utils/redisClient.js';
import realtimeHub from '../../utils/realtimeHub.js';

export const haversineDistanceMeters = (lat1, lon1, lat2, lon2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const parseHHMM = (hhmm, fallbackMinutes) => {
  const match = /^(\d{2}):(\d{2})$/.exec(String(hhmm || ''));
  if (!match) return fallbackMinutes;
  return Number(match[1]) * 60 + Number(match[2]);
};

export const evaluateShiftCheckIn = (checkInDate, shift) => {
  const { hour, minute } = getOrgTimeParts(checkInDate);
  const checkInMinutes = hour * 60 + minute;
  const startMinutes = shift
    ? parseHHMM(shift.startTime, env.workStartHour * 60 + env.workStartMinute)
    : env.workStartHour * 60 + env.workStartMinute;
  const graceMinutes = shift ? Number(shift.graceMinutes || 0) : 0;
  const cutoff = startMinutes + graceMinutes;
  const lateMinutes = Math.max(0, checkInMinutes - cutoff);
  return {
    status: lateMinutes > 0 ? 'late' : 'present',
    lateMinutes,
  };
};

export const evaluateShiftStandardMinutes = (shift, defaultDailyMinutes = 480) => {
  if (!shift) return defaultDailyMinutes;
  const start = parseHHMM(shift.startTime, 540);
  const end = parseHHMM(shift.endTime, 1020);
  const diff = end >= start ? end - start : 1440 - start + end;
  return Math.max(60, diff);
};

const requireEmployeeProfile = (actorEmployee) => {
  if (!actorEmployee) {
    throw new ApiError(
      400,
      'Your user account is not linked to an employee profile. Contact HR/Admin.'
    );
  }
  if (['inactive', 'terminated'].includes(actorEmployee.employmentStatus)) {
    throw new ApiError(403, 'Inactive employees cannot record attendance.');
  }
  return actorEmployee;
};

const determineCheckInStatus = (checkInDate) => {
  const { hour, minute } = getOrgTimeParts(checkInDate);
  const checkInMinutes = hour * 60 + minute;
  const cutoffMinutes = env.workStartHour * 60 + env.workStartMinute;
  return checkInMinutes > cutoffMinutes ? 'late' : 'present';
};

const buildDateFilter = ({ dateKey, startDate, endDate, month, year }) => {
  if (dateKey) {
    return dateKey;
  }
  if (month && year) {
    const range = getMonthDateKeyRange(year, month);
    return { $gte: range.startDateKey, $lte: range.endDateKey };
  }
  if (startDate || endDate) {
    if (startDate && endDate && endDate < startDate) {
      throw new ApiError(400, 'endDate cannot be earlier than startDate.');
    }
    const rangeFilter = {};
    if (startDate) rangeFilter.$gte = startDate;
    if (endDate) rangeFilter.$lte = endDate;
    return rangeFilter;
  }
  return null;
};

export const attendanceService = {
  getPolicy: async () => {
    let policy = await AttendancePolicy.findOne({ key: 'default' }).lean();
    if (!policy) {
      policy = (await AttendancePolicy.create({ key: 'default' })).toObject();
    }
    return policy;
  },

  updatePolicy: async ({ payload, actorUser, req }) => {
    const policy = await AttendancePolicy.findOneAndUpdate(
      { key: 'default' },
      { $set: { ...payload, updatedBy: actorUser._id } },
      { new: true, upsert: true, runValidators: true }
    ).lean();
    await recordAuditLog({
      actorId: actorUser._id,
      action: 'ATTENDANCE_POLICY_UPDATED',
      targetType: 'AttendancePolicy',
      targetId: policy._id,
      details: {
        geofenceEnabled: payload.geofenceEnabled,
        radiusMeters: payload.radiusMeters,
        ipAllowlistCount: payload.ipAllowlist?.length || 0,
      },
      req,
    });
    return policy;
  },

  checkIn: async ({ actorEmployee, notes = '', latitude = null, longitude = null, ipAddress = '' }) => {
    const employee = requireEmployeeProfile(actorEmployee);
    const now = new Date();
    const dateKey = formatDateKey(now);

    const existing = await attendanceRepository.findByEmployeeAndDateKey(
      employee._id,
      dateKey
    );
    if (existing) {
      throw new ApiError(
        409,
        `You have already checked in for ${dateKey}. Multiple check-ins on the same work date are not allowed.`
      );
    }

    const [policy, assignedShift] = await Promise.all([
      attendanceService.getPolicy(),
      Shift.findOne({ isActive: true, assignedEmployees: employee._id }).lean(),
    ]);

    if (policy.ipAllowlist && policy.ipAllowlist.length > 0) {
      const normalizedIp = String(ipAddress || '').replace(/^::ffff:/, '');
      const allowed = policy.ipAllowlist.some((ip) => ip === normalizedIp || ip === ipAddress);
      if (!allowed) {
        throw new ApiError(
          403,
          `Check-in blocked: IP address (${normalizedIp || 'unknown'}) is not in the office allowlist.`
        );
      }
    }

    let withinGeofence = true;
    if (policy.geofenceEnabled) {
      if (latitude === null || longitude === null || latitude === undefined || longitude === undefined) {
        throw new ApiError(
          400,
          'Location coordinates are required when geofence attendance is enabled.'
        );
      }
      const dist = haversineDistanceMeters(
        Number(latitude),
        Number(longitude),
        policy.officeLatitude,
        policy.officeLongitude
      );
      withinGeofence = dist <= policy.radiusMeters;
      if (!withinGeofence) {
        throw new ApiError(
          403,
          `Check-in blocked: You are ${Math.round(dist)}m away from office (allowed radius: ${policy.radiusMeters}m).`
        );
      }
    }

    const { status, lateMinutes } = evaluateShiftCheckIn(now, assignedShift);

    try {
      const record = await attendanceRepository.create({
        employeeId: employee._id,
        dateKey,
        checkIn: now,
        status,
        lateMinutes,
        shiftId: assignedShift?._id || null,
        location: {
          latitude: latitude ?? null,
          longitude: longitude ?? null,
          ipAddress: String(ipAddress || '').slice(0, 64),
          withinGeofence,
        },
        notes,
      });
      await Promise.all([
        redisManager.cacheInvalidatePrefix('dashboard:'),
        redisManager.cacheInvalidatePrefix('radar:'),
      ]);
      realtimeHub.emitDomainUpdate('attendance', { action: 'check_in', dateKey });
      return record;
    } catch (error) {
      if (error.code === 11000) {
        throw new ApiError(
          409,
          `You have already checked in for ${dateKey}.`
        );
      }
      throw error;
    }
  },

  checkOut: async ({ actorEmployee, notes }) => {
    const employee = requireEmployeeProfile(actorEmployee);
    const now = new Date();
    const dateKey = formatDateKey(now);

    const record = await attendanceRepository.findByEmployeeAndDateKey(
      employee._id,
      dateKey
    );

    if (!record) {
      throw new ApiError(
        400,
        `Cannot check out without checking in first for ${dateKey}.`
      );
    }

    if (record.checkOut) {
      throw new ApiError(409, `You have already checked out for ${dateKey}.`);
    }

    if (now.getTime() <= record.checkIn.getTime()) {
      throw new ApiError(400, 'Check-out time must be later than check-in time.');
    }

    const [policy, shift] = await Promise.all([
      attendanceService.getPolicy(),
      record.shiftId ? Shift.findById(record.shiftId).lean() : null,
    ]);

    const totalWorkingMinutes = Math.round(
      (now.getTime() - record.checkIn.getTime()) / 60000
    );
    const standardMinutes = evaluateShiftStandardMinutes(
      shift,
      policy.standardDailyMinutes || 480
    );
    const overtimeMinutes = Math.max(0, totalWorkingMinutes - standardMinutes);

    record.checkOut = now;
    record.totalWorkingMinutes = totalWorkingMinutes;
    record.overtimeMinutes = overtimeMinutes;
    if (totalWorkingMinutes < 240) {
      record.status = 'half_day';
    }
    if (notes) {
      record.notes = record.notes ? `${record.notes} | ${notes}` : notes;
    }

    await attendanceRepository.save(record);
    await Promise.all([
      redisManager.cacheInvalidatePrefix('dashboard:'),
      redisManager.cacheInvalidatePrefix('radar:'),
    ]);
    realtimeHub.emitDomainUpdate('attendance', { action: 'check_out', dateKey });
    return record;
  },

  getMyAttendance: async ({ actorEmployee, query }) => {
    const employee = requireEmployeeProfile(actorEmployee);
    const { page, limit, sortOrder, status, ...dateParams } = query;

    const filter = { employeeId: employee._id };
    if (status) filter.status = status;

    const dateFilter = buildDateFilter(dateParams);
    if (dateFilter) filter.dateKey = dateFilter;

    const sort = { dateKey: sortOrder === 'asc' ? 1 : -1 };
    const { items, total } = await attendanceRepository.findPaginated({
      filter,
      sort,
      page,
      limit,
    });

    return {
      records: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  listAttendance: async ({ query, actorUser, actorEmployee }) => {
    const {
      page,
      limit,
      sortOrder,
      employeeId,
      departmentId,
      status,
      ...dateParams
    } = query;

    const filter = {};
    if (status) filter.status = status;

    const dateFilter = buildDateFilter(dateParams);
    if (dateFilter) filter.dateKey = dateFilter;

    if (actorUser.role === 'manager') {
      if (!actorEmployee) {
        return {
          records: [],
          pagination: { page, limit, total: 0, totalPages: 1 },
        };
      }
      const teamEmployees = await Employee.find({
        $or: [
          { reportingManagerId: actorEmployee._id },
          { _id: actorEmployee._id },
        ],
      })
        .select('_id')
        .lean();
      const teamIds = teamEmployees.map((e) => e._id);
      const teamIdStrings = new Set(teamIds.map(String));

      if (employeeId) {
        if (!teamIdStrings.has(String(employeeId))) {
          throw new ApiError(
            403,
            'Managers can only view attendance for themselves or their direct reports.'
          );
        }
        filter.employeeId = employeeId;
      } else {
        filter.employeeId = { $in: teamIds };
      }
    } else if (employeeId) {
      filter.employeeId = employeeId;
    }

    if (departmentId) {
      const deptEmployees = await Employee.find({ departmentId })
        .select('_id')
        .lean();
      const deptIds = deptEmployees.map((e) => e._id);
      if (filter.employeeId && typeof filter.employeeId === 'object' && filter.employeeId.$in) {
        const deptSet = new Set(deptIds.map(String));
        filter.employeeId = {
          $in: filter.employeeId.$in.filter((id) => deptSet.has(String(id))),
        };
      } else if (filter.employeeId) {
        const matchesDept = deptIds.some(
          (id) => String(id) === String(filter.employeeId)
        );
        if (!matchesDept) {
          return {
            records: [],
            pagination: { page, limit, total: 0, totalPages: 1 },
          };
        }
      } else {
        filter.employeeId = { $in: deptIds };
      }
    }

    const sort = { dateKey: sortOrder === 'asc' ? 1 : -1, checkIn: -1 };
    const { items, total } = await attendanceRepository.findPaginated({
      filter,
      sort,
      page,
      limit,
    });

    return {
      records: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  getAttendanceById: async ({ id, actorUser, actorEmployee }) => {
    const record = await attendanceRepository.findById(id);
    if (!record) {
      throw new ApiError(404, 'Attendance record not found.');
    }

    const recordEmpId = String(record.employeeId?._id || record.employeeId);
    const isOwner = actorEmployee && String(actorEmployee._id) === recordEmpId;
    const isDirectManager =
      actorUser.role === 'manager' &&
      actorEmployee &&
      record.employeeId?.reportingManagerId &&
      String(record.employeeId.reportingManagerId) === String(actorEmployee._id);

    if (actorUser.role === 'employee' && !isOwner) {
      throw new ApiError(403, 'You are not authorized to view another employee attendance record.');
    }

    if (actorUser.role === 'manager' && !isOwner && !isDirectManager) {
      throw new ApiError(403, 'Managers can only view attendance records for direct reports.');
    }

    return record;
  },

  correctAttendance: async ({ id, payload, actorUser, req }) => {
    const record = await attendanceRepository.findById(id);
    if (!record) {
      throw new ApiError(404, 'Attendance record not found.');
    }

    const nextCheckIn = payload.checkIn || record.checkIn;
    const nextCheckOut =
      payload.checkOut === undefined ? record.checkOut : payload.checkOut;

    if (nextCheckOut && nextCheckOut.getTime() <= nextCheckIn.getTime()) {
      throw new ApiError(400, 'Check-out time must be later than check-in time.');
    }

    record.checkIn = nextCheckIn;
    record.checkOut = nextCheckOut;
    record.totalWorkingMinutes = nextCheckOut
      ? Math.round((nextCheckOut.getTime() - nextCheckIn.getTime()) / 60000)
      : 0;
    if (payload.status) {
      record.status = payload.status;
    }
    if (payload.notes !== undefined) {
      record.notes = payload.notes;
    }
    record.correctedBy = actorUser._id;
    record.correctedAt = new Date();

    await attendanceRepository.save(record);

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'ATTENDANCE_CORRECTION',
      targetType: 'Attendance',
      targetId: record._id,
      details: {
        employeeId: record.employeeId?._id || record.employeeId,
        dateKey: record.dateKey,
        status: record.status,
        totalWorkingMinutes: record.totalWorkingMinutes,
      },
      req,
    });

    await Promise.all([
      redisManager.cacheInvalidatePrefix('dashboard:'),
      redisManager.cacheInvalidatePrefix('radar:'),
    ]);
    realtimeHub.emitDomainUpdate('attendance', { action: 'corrected', attendanceId: record._id });

    return record;
  },
};

export default attendanceService;
