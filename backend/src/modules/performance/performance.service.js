import ApiError from '../../utils/ApiError.js';
import Employee from '../employees/employee.model.js';
import Department from '../departments/department.model.js';
import Goal from './goal.model.js';
import PerformanceReview from './performanceReview.model.js';
import PeerFeedback from './peerFeedback.model.js';
import Skill from './skill.model.js';
import CareerEvent from './careerEvent.model.js';
import SuccessionPlan from './successionPlan.model.js';
import notificationService from '../notifications/notification.service.js';
import { recordAuditLog } from '../audit/auditLog.service.js';

const NINE_BOX_LABELS = Object.freeze({
  '3-3': 'Top Talent / Star',
  '3-2': 'High Potential',
  '3-1': 'Rough Diamond',
  '2-3': 'High Performer',
  '2-2': 'Core Contributor',
  '2-1': 'Inconsistent Performer',
  '1-3': 'Trusted Specialist',
  '1-2': 'Effective Contributor',
  '1-1': 'Underperformer',
});

export const classifyNineBox = (performanceScore, potentialScore) => {
  const perf = Math.min(3, Math.max(1, Number(performanceScore) || 1));
  const pot = Math.min(3, Math.max(1, Number(potentialScore) || 1));
  return NINE_BOX_LABELS[`${pot}-${perf}`] || 'Core Contributor';
};

const getScopedEmployeeIds = async ({ actorUser, actorEmployee }) => {
  if (['admin', 'hr'].includes(actorUser.role)) return null;
  if (!actorEmployee) return [];
  if (actorUser.role === 'manager') {
    const team = await Employee.find({
      $or: [{ reportingManagerId: actorEmployee._id }, { _id: actorEmployee._id }],
    })
      .select('_id')
      .lean();
    return team.map((e) => e._id);
  }
  return [actorEmployee._id];
};

export const performanceService = {
  getOrgChart: async () => {
    const [departments, employees] = await Promise.all([
      Department.find({ isActive: true })
        .populate('departmentHead', 'employeeCode firstName lastName designation')
        .sort({ name: 1 })
        .lean(),
      Employee.find({ employmentStatus: { $in: ['active', 'on_leave', 'probation'] } })
        .populate('departmentId', 'name')
        .select(
          'employeeCode firstName lastName designation departmentId reportingManagerId employmentStatus'
        )
        .sort({ firstName: 1, lastName: 1 })
        .lean(),
    ]);

    const nodeMap = new Map(
      employees.map((emp) => [
        String(emp._id),
        {
          ...emp,
          children: [],
        },
      ])
    );

    const roots = [];
    for (const emp of employees) {
      const node = nodeMap.get(String(emp._id));
      const managerId = emp.reportingManagerId ? String(emp.reportingManagerId) : null;
      if (managerId && managerId !== String(emp._id) && nodeMap.has(managerId)) {
        nodeMap.get(managerId).children.push(node);
      } else {
        roots.push(node);
      }
    }

    const departmentSummaries = departments.map((dept) => {
      const members = employees.filter(
        (e) => String(e.departmentId?._id || e.departmentId) === String(dept._id)
      );
      return {
        ...dept,
        memberCount: members.length,
        members,
      };
    });

    return {
      totalEmployees: employees.length,
      totalDepartments: departments.length,
      hierarchy: roots,
      departments: departmentSummaries,
    };
  },

  createGoal: async ({ payload, actorUser, actorEmployee }) => {
    let targetEmployeeId = payload.employeeId;
    if (!targetEmployeeId) {
      if (!actorEmployee) {
        throw new ApiError(400, 'Employee profile is required to create a goal.');
      }
      targetEmployeeId = actorEmployee._id;
    } else if (!['admin', 'hr', 'manager'].includes(actorUser.role)) {
      if (!actorEmployee || String(targetEmployeeId) !== String(actorEmployee._id)) {
        throw new ApiError(403, 'You can only create goals for yourself.');
      }
    }

    const empExists = await Employee.exists({ _id: targetEmployeeId });
    if (!empExists) {
      throw new ApiError(404, 'Target employee not found.');
    }

    const targetValue = Number(payload.targetValue) || 100;
    const currentValue = Math.min(targetValue, Math.max(0, Number(payload.currentValue) || 0));
    const progressPct = Math.min(100, Math.round((currentValue / targetValue) * 100));
    const status =
      payload.status ||
      (progressPct >= 100 ? 'completed' : progressPct > 0 ? 'in_progress' : 'not_started');

    const goal = await Goal.create({
      ...payload,
      employeeId: targetEmployeeId,
      createdBy: actorUser._id,
      targetValue,
      currentValue,
      progressPct,
      status,
      dueDate: payload.dueDate ? new Date(payload.dueDate) : null,
    });

    return Goal.findById(goal._id)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .lean();
  },

  listGoals: async ({ query, actorUser, actorEmployee }) => {
    const filter = {};
    if (query.period) filter.period = query.period;
    if (query.status) filter.status = query.status;

    const scopedIds = await getScopedEmployeeIds({ actorUser, actorEmployee });
    if (scopedIds !== null) {
      if (query.employeeId) {
        const allowed = scopedIds.some((id) => String(id) === String(query.employeeId));
        if (!allowed) {
          throw new ApiError(403, 'Not authorized to view goals for this employee.');
        }
        filter.employeeId = query.employeeId;
      } else {
        filter.employeeId = { $in: scopedIds };
      }
    } else if (query.employeeId) {
      filter.employeeId = query.employeeId;
    }

    const skip = (query.page - 1) * query.limit;
    const [goals, total] = await Promise.all([
      Goal.find(filter)
        .populate('employeeId', 'employeeCode firstName lastName designation departmentId')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      Goal.countDocuments(filter),
    ]);

    return {
      goals,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  updateGoal: async ({ id, payload, actorUser, actorEmployee }) => {
    const goal = await Goal.findById(id).populate('employeeId', 'reportingManagerId');
    if (!goal) {
      throw new ApiError(404, 'Goal not found.');
    }

    const isSelf = actorEmployee && String(goal.employeeId?._id) === String(actorEmployee._id);
    const isAdminOrHr = ['admin', 'hr'].includes(actorUser.role);
    const isManager =
      actorUser.role === 'manager' &&
      actorEmployee &&
      String(goal.employeeId?.reportingManagerId) === String(actorEmployee._id);

    if (!isSelf && !isAdminOrHr && !isManager) {
      throw new ApiError(403, 'Not authorized to update this goal.');
    }

    if (payload.title !== undefined) goal.title = payload.title;
    if (payload.description !== undefined) goal.description = payload.description;
    if (payload.targetValue !== undefined) {
      goal.targetValue = Math.max(1, Number(payload.targetValue) || 1);
    }
    if (payload.currentValue !== undefined) {
      goal.currentValue = Math.max(0, Number(payload.currentValue) || 0);
    }

    goal.progressPct = Math.min(
      100,
      Math.max(0, Math.round((goal.currentValue / Math.max(1, goal.targetValue)) * 100))
    );

    if (payload.status !== undefined) {
      goal.status = payload.status;
    } else if (goal.progressPct >= 100) {
      goal.status = 'completed';
    } else if (goal.progressPct > 0 && goal.status === 'not_started') {
      goal.status = 'in_progress';
    }

    await goal.save();
    return Goal.findById(goal._id)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .lean();
  },

  createReview: async ({ payload, actorUser, actorEmployee, req }) => {
    const targetEmp = await Employee.findById(payload.employeeId).lean();
    if (!targetEmp) {
      throw new ApiError(404, 'Employee not found.');
    }

    if (
      actorUser.role === 'manager' &&
      actorEmployee &&
      String(targetEmp.reportingManagerId) !== String(actorEmployee._id) &&
      String(targetEmp._id) !== String(actorEmployee._id)
    ) {
      throw new ApiError(403, 'Managers can only review their direct reports.');
    }

    const review = await PerformanceReview.findOneAndUpdate(
      { employeeId: payload.employeeId, period: payload.period },
      {
        $set: {
          ...payload,
          reviewerId: actorUser._id,
          finalizedAt: payload.status === 'finalized' ? new Date() : null,
        },
      },
      { new: true, upsert: true, runValidators: true }
    )
      .populate('employeeId', 'employeeCode firstName lastName designation userId')
      .populate('reviewerId', 'email role')
      .lean();

    if (payload.status === 'finalized' && targetEmp.userId) {
      await notificationService.createNotification({
        recipientId: targetEmp.userId,
        title: 'Performance Review Finalized',
        message: `Your performance review for ${payload.period} has been finalized.`,
        type: 'review_finalized',
        metadata: { reviewId: review._id, period: payload.period },
      });
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'PERFORMANCE_REVIEW_SAVED',
      targetType: 'PerformanceReview',
      targetId: review._id,
      details: { employeeId: payload.employeeId, period: payload.period, status: payload.status },
      req,
    });

    return review;
  },

  listReviews: async ({ query, actorUser, actorEmployee }) => {
    const filter = {};
    if (query.period) filter.period = query.period;
    if (query.status) filter.status = query.status;

    const scopedIds = await getScopedEmployeeIds({ actorUser, actorEmployee });
    if (scopedIds !== null) {
      if (query.employeeId) {
        const allowed = scopedIds.some((id) => String(id) === String(query.employeeId));
        if (!allowed) {
          throw new ApiError(403, 'Not authorized to view reviews for this employee.');
        }
        filter.employeeId = query.employeeId;
      } else {
        filter.employeeId = { $in: scopedIds };
      }
    } else if (query.employeeId) {
      filter.employeeId = query.employeeId;
    }

    const skip = (query.page - 1) * query.limit;
    const [reviews, total] = await Promise.all([
      PerformanceReview.find(filter)
        .populate('employeeId', 'employeeCode firstName lastName designation departmentId')
        .populate('reviewerId', 'email role')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(query.limit)
        .lean(),
      PerformanceReview.countDocuments(filter),
    ]);

    return {
      reviews,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit) || 1,
      },
    };
  },

  updateReview: async ({ id, payload, actorUser, actorEmployee, req }) => {
    const review = await PerformanceReview.findById(id).populate(
      'employeeId',
      'userId reportingManagerId'
    );
    if (!review) {
      throw new ApiError(404, 'Performance review not found.');
    }

    const isSelf = actorEmployee && String(review.employeeId?._id) === String(actorEmployee._id);
    const isAdminOrHr = ['admin', 'hr'].includes(actorUser.role);
    const isManager =
      actorUser.role === 'manager' &&
      actorEmployee &&
      String(review.employeeId?.reportingManagerId) === String(actorEmployee._id);

    if (!isSelf && !isAdminOrHr && !isManager) {
      throw new ApiError(403, 'Not authorized to update this review.');
    }

    if (isSelf && !isAdminOrHr && !isManager) {
      if (payload.selfRating !== undefined) review.selfRating = payload.selfRating;
      if (payload.strengths !== undefined) review.strengths = payload.strengths;
      if (payload.improvements !== undefined) review.improvements = payload.improvements;
    } else {
      Object.assign(review, payload);
      if (payload.status === 'finalized' && !review.finalizedAt) {
        review.finalizedAt = new Date();
      }
    }

    await review.save();

    if (payload.status === 'finalized' && review.employeeId?.userId) {
      await notificationService.createNotification({
        recipientId: review.employeeId.userId,
        title: 'Performance Review Finalized',
        message: `Your performance review for ${review.period} has been finalized.`,
        type: 'review_finalized',
        metadata: { reviewId: review._id, period: review.period },
      });
    }

    await recordAuditLog({
      actorId: actorUser._id,
      action: 'PERFORMANCE_REVIEW_UPDATED',
      targetType: 'PerformanceReview',
      targetId: review._id,
      details: { status: review.status },
      req,
    });

    return PerformanceReview.findById(review._id)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .populate('reviewerId', 'email role')
      .lean();
  },

  createPeerFeedback: async ({ payload, actorEmployee }) => {
    if (!actorEmployee) {
      throw new ApiError(400, 'Employee profile required to submit peer feedback.');
    }
    if (String(actorEmployee._id) === String(payload.toEmployeeId)) {
      throw new ApiError(400, 'You cannot submit 360 peer feedback for yourself.');
    }
    const fb = await PeerFeedback.create({
      ...payload,
      fromEmployeeId: actorEmployee._id,
    });
    return PeerFeedback.findById(fb._id)
      .populate('fromEmployeeId', 'employeeCode firstName lastName designation')
      .populate('toEmployeeId', 'employeeCode firstName lastName designation')
      .lean();
  },

  listPeerFeedback: async ({ actorUser, actorEmployee }) => {
    const filter = ['admin', 'hr'].includes(actorUser.role)
      ? {}
      : actorEmployee
      ? { $or: [{ toEmployeeId: actorEmployee._id }, { fromEmployeeId: actorEmployee._id }] }
      : { _id: null };

    const feedbacks = await PeerFeedback.find(filter)
      .populate('fromEmployeeId', 'employeeCode firstName lastName designation')
      .populate('toEmployeeId', 'employeeCode firstName lastName designation')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return { feedbacks };
  },

  upsertSkill: async ({ payload, actorUser, actorEmployee }) => {
    const targetEmpId =
      payload.employeeId && ['admin', 'hr', 'manager'].includes(actorUser.role)
        ? payload.employeeId
        : actorEmployee?._id;
    if (!targetEmpId) throw new ApiError(400, 'Target employee is required.');

    const skill = await Skill.findOneAndUpdate(
      { employeeId: targetEmpId, skillName: payload.skillName.trim() },
      {
        $set: {
          category: payload.category,
          proficiency: payload.proficiency,
          targetProficiency: payload.targetProficiency,
          certified: payload.certified,
        },
      },
      { new: true, upsert: true, runValidators: true }
    )
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .lean();
    return skill;
  },

  listSkills: async ({ actorUser, actorEmployee, employeeId }) => {
    const scopedIds = await getScopedEmployeeIds({ actorUser, actorEmployee });
    const filter = {};
    if (scopedIds !== null) {
      if (employeeId) {
        const allowed = scopedIds.some((id) => String(id) === String(employeeId));
        if (!allowed) {
          throw new ApiError(403, 'Not authorized to view skills for this employee.');
        }
        filter.employeeId = employeeId;
      } else {
        filter.employeeId = { $in: scopedIds };
      }
    } else if (employeeId) {
      filter.employeeId = employeeId;
    }
    const skills = await Skill.find(filter)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .sort({ proficiency: -1, skillName: 1 })
      .limit(200)
      .lean();
    return { skills };
  },

  createCareerEvent: async ({ payload, actorUser }) => {
    const ev = await CareerEvent.create({
      ...payload,
      effectiveDate: new Date(payload.effectiveDate),
      recordedBy: actorUser._id,
    });
    return CareerEvent.findById(ev._id)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .lean();
  },

  listCareerEvents: async ({ actorUser, actorEmployee }) => {
    const scopedIds = await getScopedEmployeeIds({ actorUser, actorEmployee });
    const filter = scopedIds !== null ? { employeeId: { $in: scopedIds } } : {};
    const events = await CareerEvent.find(filter)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .sort({ effectiveDate: -1 })
      .limit(100)
      .lean();
    return { events };
  },

  upsertSuccessionPlan: async ({ payload, actorUser }) => {
    const nineBoxLabel = classifyNineBox(
      payload.performanceScore,
      payload.potentialScore
    );
    const plan = await SuccessionPlan.findOneAndUpdate(
      { employeeId: payload.employeeId },
      {
        $set: {
          ...payload,
          nineBoxLabel,
          updatedBy: actorUser._id,
        },
      },
      { new: true, upsert: true, runValidators: true }
    )
      .populate('employeeId', 'employeeCode firstName lastName designation departmentId')
      .populate('mentorId', 'employeeCode firstName lastName designation')
      .lean();
    return plan;
  },

  listSuccessionPlans: async ({ actorUser, actorEmployee }) => {
    const scopedIds = await getScopedEmployeeIds({ actorUser, actorEmployee });
    const filter = scopedIds !== null ? { employeeId: { $in: scopedIds } } : {};
    const plans = await SuccessionPlan.find(filter)
      .populate({
        path: 'employeeId',
        select: 'employeeCode firstName lastName designation departmentId',
        populate: { path: 'departmentId', select: 'name' },
      })
      .populate('mentorId', 'employeeCode firstName lastName designation')
      .sort({ potentialScore: -1, performanceScore: -1 })
      .lean();
    return { plans };
  },
};

export default performanceService;
