import ApiError from '../../utils/ApiError.js';
import { getMonthDateKeyRange } from '../../utils/dateUtils.js';
import Employee from '../employees/employee.model.js';
import Attendance from '../attendance/attendance.model.js';
import Leave from '../leaves/leave.model.js';
import Holiday from '../shifts/holiday.model.js';
import SalaryStructure from './salaryStructure.model.js';
import Payslip from './payslip.model.js';
import notificationService from '../notifications/notification.service.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import redisManager from '../../utils/redisClient.js';
import realtimeHub from '../../utils/realtimeHub.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const computeProgressiveAnnualTax = (annualGross) => {
  const income = Math.max(0, Number(annualGross) || 0);
  if (income <= 24000) return 0;
  let tax = 0;
  if (income > 24000) {
    tax += Math.min(income - 24000, 36000) * 0.1;
  }
  if (income > 60000) {
    tax += Math.min(income - 60000, 60000) * 0.2;
  }
  if (income > 120000) {
    tax += (income - 120000) * 0.3;
  }
  return round2(tax);
};

export const countWorkingDaysInMonth = (year, month, holidayKeys = new Set(), startDay = 1) => {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let working = 0;
  for (let d = startDay; d <= daysInMonth; d += 1) {
    const dt = new Date(Date.UTC(year, month - 1, d));
    const dow = dt.getUTCDay();
    const key = dt.toISOString().slice(0, 10);
    if (dow !== 0 && dow !== 6 && !holidayKeys.has(key)) {
      working += 1;
    }
  }
  return working;
};

export const computeProRataFactor = ({ joiningDate, year, month, holidayKeys = new Set() }) => {
  if (!joiningDate) return 1;
  const join = new Date(joiningDate);
  if (Number.isNaN(join.getTime())) return 1;
  const joinYear = join.getUTCFullYear();
  const joinMonth = join.getUTCMonth() + 1;
  if (joinYear < year || (joinYear === year && joinMonth < month)) return 1;
  if (joinYear > year || (joinYear === year && joinMonth > month)) return 0;

  const totalWorking = Math.max(1, countWorkingDaysInMonth(year, month, holidayKeys, 1));
  const joinDay = join.getUTCDate();
  const remainingWorking = countWorkingDaysInMonth(year, month, holidayKeys, joinDay);
  return Math.min(1, Math.max(0, round2(remainingWorking / totalWorking)));
};

export const payrollService = {
  listSalaryStructures: async () => {
    const [employees, structures] = await Promise.all([
      Employee.find({ employmentStatus: { $in: ['active', 'on_leave', 'probation'] } })
        .populate('departmentId', 'name')
        .select('employeeCode firstName lastName designation departmentId employmentStatus')
        .sort({ employeeCode: 1 })
        .lean(),
      SalaryStructure.find().lean(),
    ]);

    const structureMap = new Map(structures.map((s) => [String(s.employeeId), s]));

    return employees.map((emp) => ({
      employee: emp,
      structure: structureMap.get(String(emp._id)) || null,
    }));
  },

  upsertSalaryStructure: async ({ employeeId, payload, actorUser, req }) => {
    const emp = await Employee.findById(employeeId).lean();
    if (!emp) {
      throw new ApiError(404, 'Employee not found.');
    }

    const structure = await SalaryStructure.findOneAndUpdate(
      { employeeId },
      {
        $set: {
          ...payload,
          updatedBy: actorUser._id,
        },
      },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'PAYROLL_STRUCTURE_UPDATED',
      targetType: 'SalaryStructure',
      targetId: structure._id,
      details: { employeeId, baseSalary: payload.baseSalary, currency: payload.currency },
      req,
    });

    return structure;
  },

  runMonthlyPayroll: async ({ payload, actorUser, req }) => {
    const { month, year, employeeId, bonus = 0, otherDeductions = 0, notes = '' } = payload;
    const { startDateKey, endDateKey } = getMonthDateKeyRange(year, month);

    const holidays = await Holiday.find({
      dateKey: { $gte: startDateKey, $lte: endDateKey },
    })
      .select('dateKey')
      .lean();
    const holidayKeys = new Set(holidays.map((h) => h.dateKey));
    const workingDays = Math.max(1, countWorkingDaysInMonth(year, month, holidayKeys, 1));

    const structureFilter = employeeId ? { employeeId } : {};
    const structures = await SalaryStructure.find(structureFilter).lean();
    if (structures.length === 0) {
      throw new ApiError(
        400,
        'No salary structures configured. Please configure at least one employee salary structure before running payroll.'
      );
    }

    const empIds = structures.map((s) => s.employeeId);
    const [employees, attendanceRows, approvedLeaves] = await Promise.all([
      Employee.find({
        _id: { $in: empIds },
        employmentStatus: { $in: ['active', 'on_leave', 'probation'] },
      })
        .select('_id userId employeeCode firstName lastName joiningDate')
        .lean(),
      Attendance.find({
        employeeId: { $in: empIds },
        dateKey: { $gte: startDateKey, $lte: endDateKey },
      }).lean(),
      Leave.find({
        employeeId: { $in: empIds },
        status: 'approved',
        startDateKey: { $lte: endDateKey },
        endDateKey: { $gte: startDateKey },
      }).lean(),
    ]);

    const activeEmpMap = new Map(employees.map((e) => [String(e._id), e]));
    const generated = [];

    for (const structure of structures) {
      const empKey = String(structure.employeeId);
      const emp = activeEmpMap.get(empKey);
      if (!emp) continue;

      const existing = await Payslip.findOne({ employeeId: emp._id, month, year });
      if (existing && ['paid', 'locked'].includes(existing.status)) {
        generated.push(existing);
        continue;
      }

      const empAtt = attendanceRows.filter((a) => String(a.employeeId) === empKey);
      const presentDays = empAtt.filter((a) => ['present', 'late'].includes(a.status)).length;
      const halfDays = empAtt.filter((a) => a.status === 'half_day').length;
      const absentDays = empAtt.filter((a) => a.status === 'absent').length;
      const overtimeMinutes = empAtt.reduce(
        (sum, a) =>
          sum +
          (Number(a.overtimeMinutes) > 0
            ? Number(a.overtimeMinutes)
            : Math.max(0, (Number(a.totalWorkingMinutes) || 0) - 480)),
        0
      );

      const empLeaves = approvedLeaves.filter((l) => String(l.employeeId) === empKey);
      const leaveDays = empLeaves.reduce((sum, l) => sum + (Number(l.totalDays) || 0), 0);

      const prorationFactor = computeProRataFactor({
        joiningDate: emp.joiningDate,
        year,
        month,
        holidayKeys,
      });

      const proratedBase = round2(structure.baseSalary * prorationFactor);
      const proratedHra = round2(structure.hra * prorationFactor);
      const proratedAllowances = round2(structure.allowances * prorationFactor);

      const hourlyRate =
        structure.overtimeHourlyRate > 0
          ? structure.overtimeHourlyRate
          : (structure.baseSalary / (workingDays * 8)) * 1.5;
      const overtimePay = round2((overtimeMinutes / 60) * hourlyRate);

      const grossPay = round2(
        proratedBase + proratedHra + proratedAllowances + overtimePay + bonus
      );
      const perDayRate = structure.baseSalary / workingDays;
      const unpaidLeaveDeduction = round2((absentDays + halfDays * 0.5) * perDayRate);

      const taxMode = structure.taxMode || 'progressive';
      const taxDeduction =
        taxMode === 'progressive'
          ? round2(computeProgressiveAnnualTax(grossPay * 12) / 12)
          : round2((grossPay * (structure.taxRate || 0)) / 100);

      const totalDeductions =
        (structure.pfDeduction || 0) + taxDeduction + unpaidLeaveDeduction + otherDeductions;
      const netPay = Math.max(0, round2(grossPay - totalDeductions));

      const payslip = await Payslip.findOneAndUpdate(
        { employeeId: emp._id, month, year },
        {
          $set: {
            workingDays,
            presentDays,
            halfDays,
            leaveDays,
            absentDays,
            baseSalary: proratedBase,
            hra: proratedHra,
            allowances: proratedAllowances,
            overtimeMinutes,
            overtimePay,
            prorationFactor,
            taxMode,
            bonus,
            grossPay,
            pfDeduction: structure.pfDeduction,
            taxDeduction,
            unpaidLeaveDeduction,
            otherDeductions,
            netPay,
            currency: structure.currency,
            status: 'processed',
            processedBy: actorUser._id,
            notes,
          },
        },
        { new: true, upsert: true, runValidators: true }
      ).lean();

      generated.push(payslip);
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'PAYROLL_RUN_EXECUTED',
      targetType: 'Payslip',
      details: { month, year, count: generated.length },
      req,
    });

    await redisManager.cacheInvalidatePrefix('finance:');
    realtimeHub.emitDomainUpdate('payroll', { action: 'run', month, year, count: generated.length });

    return { month, year, count: generated.length, payslips: generated };
  },

  listMyPayslips: async ({ actorEmployee, query }) => {
    if (!actorEmployee) {
      return {
        payslips: [],
        pagination: { page: 1, limit: query.limit, total: 0, totalPages: 1 },
      };
    }

    const filter = { employeeId: actorEmployee._id };
    if (query.month) filter.month = query.month;
    if (query.year) filter.year = query.year;
    if (query.status) filter.status = query.status;

    const skip = (query.page - 1) * query.limit;
    const [payslips, total] = await Promise.all([
      Payslip.find(filter)
        .populate('employeeId', 'employeeCode firstName lastName designation')
        .sort({ year: -1, month: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Payslip.countDocuments(filter),
    ]);

    return {
      payslips,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  listPayslips: async ({ query, actorUser, actorEmployee }) => {
    const filter = {};
    if (query.month) filter.month = query.month;
    if (query.year) filter.year = query.year;
    if (query.status) filter.status = query.status;
    if (query.employeeId) filter.employeeId = query.employeeId;

    if (actorUser.role === 'manager') {
      if (!actorEmployee) {
        return {
          payslips: [],
          summary: { totalGross: 0, totalNet: 0, paidCount: 0 },
          pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 1 },
        };
      }
      const team = await Employee.find({
        $or: [{ reportingManagerId: actorEmployee._id }, { _id: actorEmployee._id }],
      })
        .select('_id')
        .lean();
      const teamIds = team.map((e) => e._id);
      if (query.employeeId) {
        if (!teamIds.some((id) => String(id) === String(query.employeeId))) {
          throw new ApiError(403, 'Managers can only view payslips for their direct reports.');
        }
        filter.employeeId = query.employeeId;
      } else {
        filter.employeeId = { $in: teamIds };
      }
    }

    const skip = (query.page - 1) * query.limit;
    const [payslips, total, agg] = await Promise.all([
      Payslip.find(filter)
        .populate({
          path: 'employeeId',
          select: 'employeeCode firstName lastName designation departmentId',
          populate: { path: 'departmentId', select: 'name' },
        })
        .sort({ year: -1, month: -1, createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Payslip.countDocuments(filter),
      Payslip.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            totalGross: { $sum: '$grossPay' },
            totalNet: { $sum: '$netPay' },
            paidCount: {
              $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const summary = agg[0] || { totalGross: 0, totalNet: 0, paidCount: 0 };

    return {
      payslips,
      summary: {
        totalGross: round2(summary.totalGross),
        totalNet: round2(summary.totalNet),
        paidCount: summary.paidCount,
      },
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  getPayslipById: async ({ id, actorUser, actorEmployee }) => {
    const payslip = await Payslip.findById(id)
      .populate({
        path: 'employeeId',
        select: 'employeeCode firstName lastName designation departmentId reportingManagerId userId',
        populate: { path: 'departmentId', select: 'name' },
      })
      .lean();

    if (!payslip) {
      throw new ApiError(404, 'Payslip not found.');
    }

    const isSelf = actorEmployee && String(payslip.employeeId?._id) === String(actorEmployee._id);
    const isAdminOrHr = ['admin', 'hr'].includes(actorUser.role);
    const isManagerOfEmp =
      actorUser.role === 'manager' &&
      actorEmployee &&
      String(payslip.employeeId?.reportingManagerId) === String(actorEmployee._id);

    if (!isSelf && !isAdminOrHr && !isManagerOfEmp) {
      throw new ApiError(403, 'You are not authorized to view this payslip.');
    }

    return payslip;
  },

  updatePayslipStatus: async ({ id, status, notes, actorUser, req }) => {
    const payslip = await Payslip.findById(id).populate('employeeId', 'userId firstName lastName');
    if (!payslip) {
      throw new ApiError(404, 'Payslip not found.');
    }

    payslip.status = status;
    if (notes !== undefined) payslip.notes = notes;
    if (status === 'paid') {
      payslip.paidAt = new Date();
    }
    await payslip.save();

    if (status === 'paid' && payslip.employeeId?.userId) {
      await notificationService.createNotification({
        recipientId: payslip.employeeId.userId,
        title: 'Payslip Paid',
        message: `Your payslip for ${String(payslip.month).padStart(2, '0')}/${payslip.year} (${payslip.currency} ${payslip.netPay}) has been marked as paid.`,
        type: 'payroll_paid',
        metadata: { payslipId: payslip._id, month: payslip.month, year: payslip.year },
      });
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'PAYSLIP_STATUS_UPDATED',
      targetType: 'Payslip',
      targetId: payslip._id,
      details: { status },
      req,
    });

    await redisManager.cacheInvalidatePrefix('finance:');
    realtimeHub.emitDomainUpdate('payroll', { action: 'status_updated', payslipId: payslip._id, status });

    return payslip.toObject();
  },

  lockPayrollBatch: async ({ month, year, actorUser, req }) => {
    const result = await Payslip.updateMany(
      { month, year, status: { $in: ['draft', 'processed'] } },
      { $set: { status: 'locked', lockedBy: actorUser._id, lockedAt: new Date() } }
    );
    await recordAuditLog({
      actorId: actorUser._id,
      action: 'PAYROLL_BATCH_LOCKED',
      targetType: 'Payslip',
      details: { month, year, modifiedCount: result.modifiedCount || 0 },
      req,
    });
    realtimeHub.emitDomainUpdate('payroll', { action: 'locked', month, year });
    return { month, year, lockedCount: result.modifiedCount || 0 };
  },

  rollbackPayrollBatch: async ({ month, year, actorUser, req }) => {
    const lockedOrPaid = await Payslip.countDocuments({
      month,
      year,
      status: { $in: ['locked', 'paid'] },
    });
    if (lockedOrPaid > 0) {
      throw new ApiError(
        409,
        `Cannot rollback ${String(month).padStart(2, '0')}/${year}: ${lockedOrPaid} payslip(s) are already locked or paid.`
      );
    }
    const result = await Payslip.deleteMany({
      month,
      year,
      status: { $in: ['draft', 'processed'] },
    });
    await recordAuditLog({
      actorId: actorUser._id,
      action: 'PAYROLL_BATCH_ROLLED_BACK',
      targetType: 'Payslip',
      details: { month, year, deletedCount: result.deletedCount || 0 },
      req,
    });
    await redisManager.cacheInvalidatePrefix('finance:');
    realtimeHub.emitDomainUpdate('payroll', { action: 'rolled_back', month, year });
    return { month, year, deletedCount: result.deletedCount || 0 };
  },

  exportBankPayoutCsv: async ({ month, year }) => {
    const payslips = await Payslip.find({
      month,
      year,
      status: { $in: ['processed', 'locked', 'paid'] },
    })
      .populate('employeeId', 'employeeCode firstName lastName')
      .lean();

    const empIds = payslips.map((p) => p.employeeId?._id).filter(Boolean);
    const structures = await SalaryStructure.find({ employeeId: { $in: empIds } }).lean();
    const structMap = new Map(structures.map((s) => [String(s.employeeId), s]));

    const escape = (v) => {
      const raw = String(v ?? '');
      const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return /[",\n]/.test(neutralized) ? `"${neutralized.replace(/"/g, '""')}"` : neutralized;
    };

    const header = [
      'Employee Code',
      'Beneficiary Name',
      'Bank Name',
      'Account Number / Last4',
      'Routing / IFSC',
      'Currency',
      'Net Payable',
      'Period',
      'Status',
    ];
    const rows = payslips.map((p) => {
      const emp = p.employeeId || {};
      const st = structMap.get(String(emp._id)) || {};
      const acct =
        st.bankAccountNumber || (st.bankAccountLast4 ? `****${st.bankAccountLast4}` : 'N/A');
      return [
        emp.employeeCode || '',
        `${emp.firstName || ''} ${emp.lastName || ''}`.trim(),
        st.bankName || 'Primary Bank',
        acct,
        st.ifscOrRoutingCode || 'N/A',
        p.currency || 'USD',
        Number(p.netPay || 0).toFixed(2),
        `${String(month).padStart(2, '0')}/${year}`,
        p.status,
      ].map(escape);
    });

    return [header.map(escape).join(','), ...rows.map((r) => r.join(','))].join('\n');
  },
};

export default payrollService;
