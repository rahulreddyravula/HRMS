import ApiError from '../../utils/ApiError.js';
import { formatDateKey } from '../../utils/dateUtils.js';
import Attendance from '../attendance/attendance.model.js';
import Department from '../departments/department.model.js';
import Employee from '../employees/employee.model.js';
import Leave from '../leaves/leave.model.js';
import Task from '../collaboration/task.model.js';
import Skill from '../performance/skill.model.js';
import Shift from '../shifts/shift.model.js';
import BurnoutSnapshot from './burnoutSnapshot.model.js';
import notificationService from '../notifications/notification.service.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import redisManager from '../../utils/redisClient.js';
import realtimeHub from '../../utils/realtimeHub.js';

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const addDaysKey = (baseDate, offsetDays) => {
  const dt = new Date(baseDate.getTime() + offsetDays * 86400000);
  return formatDateKey(dt);
};

const getRecentMonthKeys = (now = new Date(), count = 4) => {
  const keys = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    keys.push(dt.toISOString().slice(0, 7));
  }
  return keys;
};

const getNextMonthKey = (now = new Date()) => {
  const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return dt.toISOString().slice(0, 7);
};

const enumerateDateKeys = (startKey, endKey, maxDays = 90) => {
  const result = [];
  const start = new Date(`${startKey}T00:00:00Z`);
  const end = new Date(`${endKey}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return result;
  for (let i = 0; i < maxDays; i += 1) {
    const cur = new Date(start.getTime() + i * 86400000);
    if (cur > end) break;
    result.push(cur.toISOString().slice(0, 10));
  }
  return result;
};

const computeMaxConsecutiveDays = (dateKeys) => {
  if (!dateKeys.length) return 0;
  const sorted = [...new Set(dateKeys)].sort();
  let best = 1;
  let streak = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00Z`).getTime();
    const cur = new Date(`${sorted[i]}T00:00:00Z`).getTime();
    if (cur - prev === 86400000) {
      streak += 1;
      if (streak > best) best = streak;
    } else {
      streak = 1;
    }
  }
  return best;
};

export const classifyRisk = (score) => {
  if (score >= 75) return 'critical';
  if (score >= 55) return 'high';
  if (score >= 30) return 'moderate';
  return 'low';
};

/**
 * Pure burnout scoring helper shared across current window and historical month buckets.
 */
export const computeBurnoutScoreFromSignals = ({
  overtimeDays = 0,
  lateDays = 0,
  maxStreak = 0,
  recentLeaveCount = 0,
  unusedEarnedLeave = 0,
  urgentOrOverdueTasks = 0,
}) => {
  let score = 0;
  const signals = [];

  if (overtimeDays > 0) {
    const pts = Math.min(35, overtimeDays * 7);
    score += pts;
    signals.push(`${overtimeDays} overtime day(s) (>9h)`);
  }
  if (maxStreak >= 6) {
    const pts = Math.min(20, (maxStreak - 5) * 5);
    score += pts;
    signals.push(`${maxStreak}-day work streak`);
  }
  if (lateDays >= 2) {
    const pts = Math.min(15, lateDays * 4);
    score += pts;
    signals.push(`${lateDays} late check-in(s)`);
  }
  if (recentLeaveCount === 0 && unusedEarnedLeave >= 12) {
    score += 15;
    signals.push(`No recent rest (${unusedEarnedLeave} earned leaves unused)`);
  }
  if (urgentOrOverdueTasks > 0) {
    const pts = Math.min(15, urgentOrOverdueTasks * 5);
    score += pts;
    signals.push(`${urgentOrOverdueTasks} high/overdue open task(s)`);
  }

  score = Math.min(100, Math.max(0, Math.round(score)));
  return {
    score,
    riskLevel: classifyRisk(score),
    signals,
  };
};

/**
 * Computes multi-month linear slope, trajectory label, next-month projection, and attrition risk.
 */
export const computeMultiMonthTrend = (
  monthlySeries = [],
  { unusedEarnedLeave = 0, urgentOrOverdueTasks = 0, tenureDays = 365 } = {}
) => {
  const valid = monthlySeries.filter(
    (p) => p && typeof p.score === 'number' && !Number.isNaN(p.score)
  );
  const currentScore = valid.length ? valid[valid.length - 1].score : 0;

  let slope = 0;
  if (valid.length >= 2) {
    const n = valid.length;
    const meanX = (n - 1) / 2;
    const meanY = valid.reduce((sum, p) => sum + p.score, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i += 1) {
      num += (i - meanX) * (valid[i].score - meanY);
      den += (i - meanX) ** 2;
    }
    slope = den > 0 ? Number((num / den).toFixed(1)) : 0;
  }

  let trajectory = 'stable';
  if (slope >= 4) trajectory = 'rising';
  else if (slope <= -4) trajectory = 'recovering';

  const projectedNextScore = Math.min(
    100,
    Math.max(0, Math.round(currentScore + slope))
  );

  // Attrition probability blends sustained burnout score, upward velocity, neglected PTO, and workload pressure
  let attritionRiskScore = currentScore * 0.55;
  if (slope > 0) attritionRiskScore += Math.min(20, slope * 1.5);
  else if (slope < -4) attritionRiskScore -= Math.min(10, Math.abs(slope));
  if (unusedEarnedLeave >= 15) attritionRiskScore += 10;
  if (urgentOrOverdueTasks >= 3) attritionRiskScore += 10;
  if (tenureDays > 0 && tenureDays < 180 && currentScore >= 40) attritionRiskScore += 8;

  attritionRiskScore = Math.min(99, Math.max(0, Math.round(attritionRiskScore)));

  return {
    trajectory,
    slope,
    projectedNextScore,
    attritionRiskScore,
    attritionRiskLevel: classifyRisk(attritionRiskScore),
    history: valid,
  };
};

/**
 * Ranks qualified backup teammates for a given leave-conflict date using skill overlap,
 * shift schedule availability, department match, and current open-task utilization.
 */
export const rankBackupCandidates = ({
  dateKey,
  departmentId,
  absentEmployees = [],
  skillsByEmployee = new Map(),
  shiftsByEmployee = new Map(),
  openTaskCountByEmployee = new Map(),
  unavailableEmployeeIds = new Set(),
  candidatePool = [],
  limit = 3,
}) => {
  const weekday = WEEKDAY_NAMES[new Date(`${dateKey}T00:00:00Z`).getUTCDay()] || 'Mon';
  const neededSkills = new Map();
  const absentShiftIds = new Set();

  for (const absent of absentEmployees) {
    const empKey = String(absent._id);
    for (const sk of skillsByEmployee.get(empKey) || []) {
      const normalized = sk.skillName.toLowerCase();
      const prev = neededSkills.get(normalized) || {
        name: sk.skillName,
        weight: 0,
      };
      prev.weight = Math.max(prev.weight, sk.proficiency || 3);
      neededSkills.set(normalized, prev);
    }
    const shift = shiftsByEmployee.get(empKey);
    if (shift?._id) absentShiftIds.add(String(shift._id));
  }

  const ranked = [];

  for (const candidate of candidatePool) {
    const candId = String(candidate._id);
    if (unavailableEmployeeIds.has(candId)) continue;

    const candSkills = skillsByEmployee.get(candId) || [];
    const matchedSkills = [];
    let skillPoints = 0;

    if (neededSkills.size > 0) {
      let earnedWeight = 0;
      let totalWeight = 0;
      for (const [, info] of neededSkills.entries()) totalWeight += info.weight;
      for (const sk of candSkills) {
        const match = neededSkills.get(sk.skillName.toLowerCase());
        if (match) {
          matchedSkills.push(sk.skillName);
          earnedWeight += Math.min(match.weight, sk.proficiency || 3);
        }
      }
      skillPoints = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 50) : 20;
    } else {
      // Fallback if department team members have not populated skill tags yet
      skillPoints = String(candidate.departmentId?._id || candidate.departmentId) === String(departmentId)
        ? 30
        : 15;
    }

    const candShift = shiftsByEmployee.get(candId) || null;
    const worksToday = !candShift || !Array.isArray(candShift.workDays) || candShift.workDays.includes(weekday);
    const sameShift = candShift && absentShiftIds.has(String(candShift._id));
    const sameDepartment =
      String(candidate.departmentId?._id || candidate.departmentId) === String(departmentId);

    let availabilityPoints = 0;
    if (worksToday) availabilityPoints += 15;
    if (sameShift) availabilityPoints += 10;
    if (sameDepartment) availabilityPoints += 10;

    const openTasks = openTaskCountByEmployee.get(candId) || 0;
    const workloadPoints = Math.max(0, 15 - openTasks * 3);

    const matchScore = Math.min(100, skillPoints + availabilityPoints + workloadPoints);

    ranked.push({
      employeeId: candidate._id,
      employeeCode: candidate.employeeCode,
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      designation: candidate.designation,
      departmentName: candidate.departmentId?.name || 'Department',
      matchScore,
      matchedSkills: matchedSkills.slice(0, 4),
      openTaskCount: openTasks,
      shiftCompatible: worksToday,
      shiftName: candShift?.name || 'Flexible / Standard',
    });
  }

  return ranked
    .sort((a, b) => b.matchScore - a.matchScore || a.openTaskCount - b.openTaskCount)
    .slice(0, limit);
};

/**
 * Identifies recommended lower-utilization teammate targets for one-click workload rebalancing.
 */
export const suggestRebalancePairs = (employeeRisks = [], openTasks = [], now = new Date()) => {
  const lowUtilizationPool = [...employeeRisks]
    .filter((entry) => entry.score < 55)
    .sort(
      (a, b) =>
        (a.metrics?.openTaskCount || 0) - (b.metrics?.openTaskCount || 0) ||
        a.score - b.score
    );

  const suggestionsByEmployee = new Map();

  for (const riskEntry of employeeRisks) {
    const empId = String(riskEntry.employee._id);
    const empDept = String(riskEntry.employee.departmentId?._id || riskEntry.employee.departmentId || '');

    const rebalanceableTasks = openTasks
      .filter((t) => String(t.assigneeId) === empId)
      .sort((a, b) => {
        const pWeight = { urgent: 4, high: 3, medium: 2, low: 1 };
        const aOverdue = a.dueDate && new Date(a.dueDate) < now ? 10 : 0;
        const bOverdue = b.dueDate && new Date(b.dueDate) < now ? 10 : 0;
        return bOverdue + (pWeight[b.priority] || 0) - (aOverdue + (pWeight[a.priority] || 0));
      })
      .slice(0, 5)
      .map((t) => ({
        _id: t._id,
        title: t.title,
        priority: t.priority,
        status: t.status,
        dueDate: t.dueDate,
        isOverdue: Boolean(t.dueDate && new Date(t.dueDate) < now),
      }));

    if (rebalanceableTasks.length === 0) continue;

    const candidates = lowUtilizationPool
      .filter((c) => String(c.employee._id) !== empId)
      .sort((a, b) => {
        const aSameDept =
          String(a.employee.departmentId?._id || a.employee.departmentId || '') === empDept ? 1 : 0;
        const bSameDept =
          String(b.employee.departmentId?._id || b.employee.departmentId || '') === empDept ? 1 : 0;
        if (aSameDept !== bSameDept) return bSameDept - aSameDept;
        return (
          (a.metrics?.openTaskCount || 0) - (b.metrics?.openTaskCount || 0) ||
          a.score - b.score
        );
      })
      .slice(0, 3)
      .map((c) => ({
        employeeId: c.employee._id,
        employeeCode: c.employee.employeeCode,
        firstName: c.employee.firstName,
        lastName: c.employee.lastName,
        designation: c.employee.designation,
        departmentName: c.employee.departmentId?.name || 'Department',
        score: c.score,
        openTaskCount: c.metrics?.openTaskCount || 0,
      }));

    suggestionsByEmployee.set(empId, {
      rebalanceableTasks,
      recommendedAssignees: candidates,
    });
  }

  return suggestionsByEmployee;
};

export const radarService = {
  getBurnoutAndConflictRadar: async ({
    windowDays = 30,
    lookaheadDays = 30,
    actorUser,
    actorEmployee,
  }) => {
    const cacheKey = `radar:${actorUser.role}:${actorEmployee?._id || 'none'}:${windowDays}:${lookaheadDays}`;
    return redisManager.cacheRemember(cacheKey, 30, async () => {
      return radarService._computeRadar({
        windowDays,
        lookaheadDays,
        actorUser,
        actorEmployee,
      });
    });
  },

  _computeRadar: async ({
    windowDays = 30,
    lookaheadDays = 30,
    actorUser,
    actorEmployee,
  }) => {
    const now = new Date();
    const windowStartKey = addDaysKey(now, -windowDays);
    const historyStartKey = addDaysKey(now, -120);
    const todayKey = formatDateKey(now);
    const lookaheadEndKey = addDaysKey(now, lookaheadDays);
    const monthKeys = getRecentMonthKeys(now, 4);
    const currentMonthKey = monthKeys[monthKeys.length - 1];
    const nextMonthKey = getNextMonthKey(now);

    const empFilter = {
      employmentStatus: { $in: ['active', 'on_leave', 'probation'] },
    };

    if (actorUser.role === 'manager') {
      if (!actorEmployee) {
        return {
          windowDays,
          lookaheadDays,
          summary: {
            evaluatedEmployees: 0,
            averageBurnoutScore: 0,
            projectedNextMonthScore: 0,
            risingCount: 0,
            recoveringCount: 0,
            highAttritionCount: 0,
            criticalCount: 0,
            highCount: 0,
            moderateCount: 0,
            lowCount: 0,
            conflictAlertsCount: 0,
          },
          monthlyForecastChart: [],
          employeeRisks: [],
          leaveConflicts: [],
        };
      }
      empFilter.$or = [
        { reportingManagerId: actorEmployee._id },
        { _id: actorEmployee._id },
      ];
    } else if (actorUser.role === 'employee') {
      if (!actorEmployee) {
        return {
          windowDays,
          lookaheadDays,
          summary: {
            evaluatedEmployees: 0,
            averageBurnoutScore: 0,
            projectedNextMonthScore: 0,
            risingCount: 0,
            recoveringCount: 0,
            highAttritionCount: 0,
            criticalCount: 0,
            highCount: 0,
            moderateCount: 0,
            lowCount: 0,
            conflictAlertsCount: 0,
          },
          monthlyForecastChart: [],
          employeeRisks: [],
          leaveConflicts: [],
        };
      }
      empFilter._id = actorEmployee._id;
    }

    const [employees, departments, allActiveEmployees, allSkills, activeShifts] =
      await Promise.all([
        Employee.find(empFilter)
          .populate('departmentId', 'name')
          .select(
            'employeeCode firstName lastName designation departmentId leaveBalance reportingManagerId joiningDate'
          )
          .lean(),
        Department.find({ isActive: true }).select('name').lean(),
        Employee.find({
          employmentStatus: { $in: ['active', 'probation'] },
        })
          .populate('departmentId', 'name')
          .select('employeeCode firstName lastName designation departmentId leaveBalance')
          .lean(),
        Skill.find({}).select('employeeId skillName proficiency category').lean(),
        Shift.find({ isActive: true }).select('name workDays assignedEmployees departmentId').lean(),
      ]);

    const empIds = employees.map((e) => e._id);
    const allActiveIds = allActiveEmployees.map((e) => e._id);

    const deptHeadcounts = await Employee.aggregate([
      { $match: { employmentStatus: { $in: ['active', 'on_leave', 'probation'] } } },
      { $group: { _id: '$departmentId', count: { $sum: 1 } } },
    ]);
    const deptSizeMap = new Map(deptHeadcounts.map((d) => [String(d._id), d.count]));
    const deptNameMap = new Map(departments.map((d) => [String(d._id), d.name]));

    const [
      historicalAttendance,
      recentLeaves,
      openTasks,
      allActiveOpenTasks,
      upcomingLeaves,
      existingSnapshots,
    ] = await Promise.all([
      Attendance.find({
        employeeId: { $in: empIds },
        dateKey: { $gte: historyStartKey, $lte: todayKey },
      }).lean(),
      Leave.find({
        employeeId: { $in: empIds },
        status: 'approved',
        endDateKey: { $gte: historyStartKey },
      }).lean(),
      Task.find({
        assigneeId: { $in: empIds },
        status: { $ne: 'done' },
      }).lean(),
      Task.find({
        assigneeId: { $in: allActiveIds },
        status: { $ne: 'done' },
      })
        .select('assigneeId')
        .lean(),
      Leave.find({
        status: { $in: ['pending', 'approved'] },
        startDateKey: { $lte: lookaheadEndKey },
        endDateKey: { $gte: todayKey },
      })
        .populate('employeeId', 'employeeCode firstName lastName departmentId')
        .lean(),
      BurnoutSnapshot.find({
        employeeId: { $in: empIds },
        monthKey: { $in: monthKeys },
      }).lean(),
    ]);

    const snapshotLookup = new Map(
      existingSnapshots.map((s) => [`${String(s.employeeId)}::${s.monthKey}`, s])
    );

    const employeeRisks = employees
      .map((emp) => {
        const key = String(emp._id);
        const allAtt = historicalAttendance.filter((a) => String(a.employeeId) === key);
        const windowAtt = allAtt.filter((a) => a.dateKey >= windowStartKey);
        const leaves = recentLeaves.filter(
          (l) => String(l.employeeId) === key && l.endDateKey >= windowStartKey
        );
        const tasks = openTasks.filter((t) => String(t.assigneeId) === key);

        const overtimeDays = windowAtt.filter((a) => (a.totalWorkingMinutes || 0) > 540).length;
        const lateDays = windowAtt.filter((a) => a.status === 'late').length;
        const maxStreak = computeMaxConsecutiveDays(windowAtt.map((a) => a.dateKey));
        const urgentOrOverdueTasks = tasks.filter(
          (t) =>
            ['high', 'urgent'].includes(t.priority) ||
            (t.dueDate && new Date(t.dueDate) < now)
        ).length;
        const unusedEarned = emp.leaveBalance?.earned ?? 0;

        const { score, riskLevel, signals } = computeBurnoutScoreFromSignals({
          overtimeDays,
          lateDays,
          maxStreak,
          recentLeaveCount: leaves.length,
          unusedEarnedLeave: unusedEarned,
          urgentOrOverdueTasks,
        });

        // Build 4-month series merging persisted snapshots with historical month attendance buckets
        const monthlySeries = monthKeys.map((mKey) => {
          if (mKey === currentMonthKey) {
            return { monthKey: mKey, score };
          }
          const persisted = snapshotLookup.get(`${key}::${mKey}`);
          if (persisted) {
            return { monthKey: mKey, score: persisted.score };
          }
          const mAtt = allAtt.filter((a) => a.dateKey.startsWith(mKey));
          const mLeaves = recentLeaves.filter(
            (l) =>
              String(l.employeeId) === key &&
              (l.startDateKey.startsWith(mKey) || l.endDateKey.startsWith(mKey))
          );
          const mOvertime = mAtt.filter((a) => (a.totalWorkingMinutes || 0) > 540).length;
          const mLate = mAtt.filter((a) => a.status === 'late').length;
          const mStreak = computeMaxConsecutiveDays(mAtt.map((a) => a.dateKey));
          const mComputed = computeBurnoutScoreFromSignals({
            overtimeDays: mOvertime,
            lateDays: mLate,
            maxStreak: mStreak,
            recentLeaveCount: mLeaves.length,
            unusedEarnedLeave: mAtt.length > 0 ? unusedEarned : 0,
            urgentOrOverdueTasks: mAtt.length > 0 ? Math.max(0, urgentOrOverdueTasks - 1) : 0,
          });
          return { monthKey: mKey, score: mComputed.score };
        });

        const tenureDays = emp.joiningDate
          ? Math.max(1, Math.round((now.getTime() - new Date(emp.joiningDate).getTime()) / 86400000))
          : 365;

        const trend = computeMultiMonthTrend(monthlySeries, {
          unusedEarnedLeave: unusedEarned,
          urgentOrOverdueTasks,
          tenureDays,
        });

        let recommendation = 'Workload and recovery balance look healthy.';
        if (riskLevel === 'critical') {
          recommendation = 'Immediate manager check-in, task rebalancing, and recovery leave advised.';
        } else if (riskLevel === 'high') {
          recommendation = 'Suggest scheduling 1-2 days off and capping overtime hours.';
        } else if (trend.trajectory === 'rising' && trend.projectedNextScore >= 55) {
          recommendation = 'Burnout trajectory is climbing; proactively redistribute upcoming deliverables.';
        } else if (riskLevel === 'moderate') {
          recommendation = 'Monitor upcoming sprint deadlines and encourage regular breaks.';
        }

        return {
          employee: emp,
          score,
          riskLevel,
          trend,
          metrics: {
            overtimeDays,
            lateDays,
            maxStreak,
            openTaskCount: tasks.length,
            openUrgentTasks: urgentOrOverdueTasks,
            unusedEarnedLeave: unusedEarned,
          },
          signals,
          recommendation,
        };
      })
      .sort((a, b) => b.score - a.score);

    // Best-effort snapshot upsert for current month
    if (employeeRisks.length > 0) {
      BurnoutSnapshot.bulkWrite(
        employeeRisks.map((r) => ({
          updateOne: {
            filter: { employeeId: r.employee._id, monthKey: currentMonthKey },
            update: {
              $set: {
                score: r.score,
                riskLevel: r.riskLevel,
                attritionRiskScore: r.trend.attritionRiskScore,
                overtimeDays: r.metrics.overtimeDays,
                lateDays: r.metrics.lateDays,
                maxStreak: r.metrics.maxStreak,
                openUrgentTasks: r.metrics.openUrgentTasks,
                capturedAt: now,
              },
            },
            upsert: true,
          },
        }))
      ).catch(() => {});
    }

    // Attach Phase 5 One-Click Rebalance suggestions
    const rebalanceSuggestions = suggestRebalancePairs(employeeRisks, openTasks, now);
    const enrichedEmployeeRisks = employeeRisks.map((r) => {
      const suggestion = rebalanceSuggestions.get(String(r.employee._id));
      return {
        ...r,
        rebalanceableTasks: suggestion?.rebalanceableTasks || [],
        recommendedAssignees: suggestion?.recommendedAssignees || [],
      };
    });

    // Org-wide Multi-Month Forecast Chart
    const monthlyForecastChart = monthKeys.map((mKey, idx) => {
      const scores = enrichedEmployeeRisks.map((r) => r.trend.history[idx]?.score ?? 0);
      const avg =
        scores.length > 0
          ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
          : 0;
      return {
        month: mKey,
        averageScore: avg,
        projectedScore: idx === monthKeys.length - 1 ? avg : null,
        isForecast: false,
      };
    });

    const projectedAvgScore =
      enrichedEmployeeRisks.length > 0
        ? Math.round(
            enrichedEmployeeRisks.reduce((sum, r) => sum + r.trend.projectedNextScore, 0) /
              enrichedEmployeeRisks.length
          )
        : 0;

    monthlyForecastChart.push({
      month: `${nextMonthKey} (Forecast)`,
      averageScore: null,
      projectedScore: projectedAvgScore,
      isForecast: true,
    });

    // Build Skill, Shift, Open-Task & Leave-Absence lookups for Smart Leave-Coverage Suggester
    const skillsByEmployee = new Map();
    for (const sk of allSkills) {
      const key = String(sk.employeeId);
      if (!skillsByEmployee.has(key)) skillsByEmployee.set(key, []);
      skillsByEmployee.get(key).push(sk);
    }

    const shiftsByEmployee = new Map();
    for (const shift of activeShifts) {
      for (const assignedId of shift.assignedEmployees || []) {
        shiftsByEmployee.set(String(assignedId), shift);
      }
    }

    const openTaskCountByEmployee = new Map();
    for (const task of allActiveOpenTasks) {
      const key = String(task.assigneeId);
      openTaskCountByEmployee.set(key, (openTaskCountByEmployee.get(key) || 0) + 1);
    }

    const absentByDateMap = new Map();
    for (const leave of upcomingLeaves) {
      const empId = String(leave.employeeId?._id || leave.employeeId);
      const clampedStart = leave.startDateKey < todayKey ? todayKey : leave.startDateKey;
      const clampedEnd = leave.endDateKey > lookaheadEndKey ? lookaheadEndKey : leave.endDateKey;
      for (const dateKey of enumerateDateKeys(clampedStart, clampedEnd, lookaheadDays + 1)) {
        if (!absentByDateMap.has(dateKey)) absentByDateMap.set(dateKey, new Set());
        absentByDateMap.get(dateKey).add(empId);
      }
    }

    // Leave-Conflict Radar scoped by department
    const allowedDeptIds =
      actorUser.role === 'employee' && actorEmployee?.departmentId
        ? new Set([String(actorEmployee.departmentId)])
        : null;

    const conflictBuckets = new Map();
    for (const leave of upcomingLeaves) {
      const emp = leave.employeeId;
      if (!emp || !emp.departmentId) continue;
      const deptIdStr = String(emp.departmentId);
      if (allowedDeptIds && !allowedDeptIds.has(deptIdStr)) continue;

      const clampedStart = leave.startDateKey < todayKey ? todayKey : leave.startDateKey;
      const clampedEnd = leave.endDateKey > lookaheadEndKey ? lookaheadEndKey : leave.endDateKey;
      const dates = enumerateDateKeys(clampedStart, clampedEnd, lookaheadDays + 1);

      for (const dateKey of dates) {
        const bucketKey = `${deptIdStr}::${dateKey}`;
        if (!conflictBuckets.has(bucketKey)) {
          conflictBuckets.set(bucketKey, {
            departmentId: deptIdStr,
            departmentName: deptNameMap.get(deptIdStr) || 'Department',
            dateKey,
            members: [],
          });
        }
        const bucket = conflictBuckets.get(bucketKey);
        if (!bucket.members.some((m) => String(m._id) === String(emp._id))) {
          bucket.members.push({
            _id: emp._id,
            employeeCode: emp.employeeCode,
            firstName: emp.firstName,
            lastName: emp.lastName,
            leaveType: leave.leaveType,
            status: leave.status,
          });
        }
      }
    }

    const leaveConflicts = [];
    for (const bucket of conflictBuckets.values()) {
      const totalDeptSize = deptSizeMap.get(bucket.departmentId) || bucket.members.length;
      const absencePct =
        totalDeptSize > 0 ? Math.round((bucket.members.length / totalDeptSize) * 100) : 100;

      if (bucket.members.length >= 2 || (totalDeptSize >= 2 && absencePct >= 25)) {
        const unavailableEmployeeIds = absentByDateMap.get(bucket.dateKey) || new Set();
        const backupSuggestions = rankBackupCandidates({
          dateKey: bucket.dateKey,
          departmentId: bucket.departmentId,
          absentEmployees: bucket.members,
          skillsByEmployee,
          shiftsByEmployee,
          openTaskCountByEmployee,
          unavailableEmployeeIds,
          candidatePool: allActiveEmployees,
          limit: 3,
        });

        leaveConflicts.push({
          ...bucket,
          absentCount: bucket.members.length,
          departmentSize: totalDeptSize,
          absencePct,
          severity: absencePct >= 40 || bucket.members.length >= 3 ? 'high' : 'moderate',
          backupSuggestions,
        });
      }
    }

    leaveConflicts.sort((a, b) => a.dateKey.localeCompare(b.dateKey));

    const counts = {
      criticalCount: enrichedEmployeeRisks.filter((r) => r.riskLevel === 'critical').length,
      highCount: enrichedEmployeeRisks.filter((r) => r.riskLevel === 'high').length,
      moderateCount: enrichedEmployeeRisks.filter((r) => r.riskLevel === 'moderate').length,
      lowCount: enrichedEmployeeRisks.filter((r) => r.riskLevel === 'low').length,
      risingCount: enrichedEmployeeRisks.filter((r) => r.trend.trajectory === 'rising').length,
      recoveringCount: enrichedEmployeeRisks.filter((r) => r.trend.trajectory === 'recovering')
        .length,
      highAttritionCount: enrichedEmployeeRisks.filter(
        (r) => r.trend.attritionRiskScore >= 55
      ).length,
    };
    const averageBurnoutScore =
      enrichedEmployeeRisks.length > 0
        ? Math.round(
            enrichedEmployeeRisks.reduce((sum, r) => sum + r.score, 0) /
              enrichedEmployeeRisks.length
          )
        : 0;

    return {
      windowDays,
      lookaheadDays,
      summary: {
        evaluatedEmployees: enrichedEmployeeRisks.length,
        averageBurnoutScore,
        projectedNextMonthScore: projectedAvgScore,
        ...counts,
        conflictAlertsCount: leaveConflicts.length,
      },
      monthlyForecastChart,
      employeeRisks: enrichedEmployeeRisks,
      leaveConflicts: leaveConflicts.slice(0, 40),
    };
  },

  sendWellnessNudge: async ({ employeeId, message, actorUser, actorEmployee, req }) => {
    const emp = await Employee.findById(employeeId).lean();
    if (!emp) {
      throw new ApiError(404, 'Employee not found.');
    }

    if (
      actorUser.role === 'manager' &&
      actorEmployee &&
      String(emp.reportingManagerId) !== String(actorEmployee._id) &&
      String(emp._id) !== String(actorEmployee._id)
    ) {
      throw new ApiError(403, 'Managers can only send wellness check-ins to direct reports.');
    }

    await notificationService.createNotification({
      recipientId: emp.userId,
      title: 'Wellness & Workload Check-in',
      message,
      type: 'wellness_nudge',
      metadata: { sentBy: actorUser._id },
    });

    await Promise.all([
      redisManager.cacheInvalidatePrefix('radar:'),
      recordAuditLog({
        actorId: actorUser._id,
        action: 'WELLNESS_NUDGE_SENT',
        targetType: 'Employee',
        targetId: emp._id,
        details: { message },
        req,
      }),
    ]);

    return { sent: true, employeeId: emp._id };
  },

  rebalanceWorkload: async ({
    fromEmployeeId,
    toEmployeeId,
    taskIds = [],
    note = '',
    actorUser,
    actorEmployee,
    req,
  }) => {
    if (String(fromEmployeeId) === String(toEmployeeId)) {
      throw new ApiError(400, 'Target teammate must be different from the source employee.');
    }

    const [fromEmp, toEmp] = await Promise.all([
      Employee.findById(fromEmployeeId).lean(),
      Employee.findById(toEmployeeId).lean(),
    ]);

    if (!fromEmp || !toEmp) {
      throw new ApiError(404, 'Source or target employee not found.');
    }

    if (
      actorUser.role === 'manager' &&
      actorEmployee &&
      String(fromEmp.reportingManagerId) !== String(actorEmployee._id) &&
      String(fromEmp._id) !== String(actorEmployee._id)
    ) {
      throw new ApiError(403, 'Managers can only rebalance workload for direct reports.');
    }

    const filter = {
      assigneeId: fromEmp._id,
      status: { $ne: 'done' },
    };
    if (Array.isArray(taskIds) && taskIds.length > 0) {
      filter._id = { $in: taskIds };
    }

    let candidateTasks = await Task.find(filter)
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(taskIds.length > 0 ? taskIds.length : 2);

    if (candidateTasks.length === 0) {
      throw new ApiError(400, 'No eligible open tasks found to rebalance.');
    }

    const actorName = actorEmployee
      ? `${actorEmployee.firstName} ${actorEmployee.lastName}`.trim()
      : actorUser.email;

    const auditNote =
      note?.trim() ||
      `Workload rebalanced from ${fromEmp.firstName} ${fromEmp.lastName} to ${toEmp.firstName} ${toEmp.lastName} by ${actorName}.`;

    const movedTasks = [];
    for (const task of candidateTasks) {
      task.assigneeId = toEmp._id;
      task.comments.push({
        authorId: actorUser._id,
        authorName: actorName,
        text: auditNote,
      });
      await task.save();
      movedTasks.push({ _id: task._id, title: task.title, priority: task.priority });
    }

    await Promise.all([
      notificationService.createNotification({
        recipientId: toEmp.userId,
        title: `${movedTasks.length} Task(s) Assigned via Workload Rebalance`,
        message: `${movedTasks.map((t) => t.title).join(', ')} reassigned to help balance team capacity.`,
        type: 'task_assigned',
        metadata: { fromEmployeeId: fromEmp._id, taskIds: movedTasks.map((t) => t._id) },
      }),
      notificationService.createNotification({
        recipientId: fromEmp.userId,
        title: 'Workload Relief Update',
        message: `${movedTasks.length} task(s) reassigned to ${toEmp.firstName} ${toEmp.lastName} to ease your current load.`,
        type: 'wellness_nudge',
        metadata: { toEmployeeId: toEmp._id, taskIds: movedTasks.map((t) => t._id) },
      }),
    ]);

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'WORKLOAD_REBALANCED',
      targetType: 'Employee',
      targetId: fromEmp._id,
      details: {
        toEmployeeId: toEmp._id,
        movedCount: movedTasks.length,
        taskIds: movedTasks.map((t) => t._id),
      },
      req,
    });

    await redisManager.cacheInvalidatePrefix('radar:');
    realtimeHub.emitDomainUpdate('radar', { action: 'rebalance', fromEmployeeId: fromEmp._id });

    return {
      movedCount: movedTasks.length,
      movedTasks,
      fromEmployeeId: fromEmp._id,
      toEmployeeId: toEmp._id,
    };
  },
};

export default radarService;
