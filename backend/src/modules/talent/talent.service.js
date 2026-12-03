import ApiError from '../../utils/ApiError.js';
import JobPosting from './jobPosting.model.js';
import Candidate from './candidate.model.js';
import Checklist from './checklist.model.js';
import Course from './course.model.js';
import Enrollment from './enrollment.model.js';
import Asset from './asset.model.js';

const DEFAULT_ONBOARDING_ITEMS = [
  { title: 'Collect signed offer letter & NDA', category: 'hr' },
  { title: 'Provision laptop, work email & SSO access', category: 'it' },
  { title: 'Configure payroll bank & tax details', category: 'payroll' },
  { title: 'Assign onboarding buddy & 30-60-90 day goals', category: 'manager' },
];

const DEFAULT_OFFBOARDING_ITEMS = [
  { title: 'Conduct exit interview & knowledge handover', category: 'hr' },
  { title: 'Revoke VPN, email & production credentials', category: 'security' },
  { title: 'Retrieve company laptop & badge', category: 'it' },
  { title: 'Process final settlement & prorated leave payout', category: 'payroll' },
];

export const talentService = {
  listJobs: async () => {
    const jobs = await JobPosting.find()
      .populate('departmentId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    return { jobs };
  },

  createJob: async ({ payload, actorUser }) => {
    const job = await JobPosting.create({ ...payload, createdBy: actorUser._id });
    return JobPosting.findById(job._id).populate('departmentId', 'name').lean();
  },

  listCandidates: async ({ jobId }) => {
    const filter = jobId ? { jobId } : {};
    const candidates = await Candidate.find(filter)
      .populate('jobId', 'title location')
      .sort({ createdAt: -1 })
      .lean();
    return { candidates };
  },

  createCandidate: async ({ payload, actorUser }) => {
    const job = await JobPosting.findById(payload.jobId).lean();
    if (!job) throw new ApiError(404, 'Job posting not found.');
    const candidate = await Candidate.create({
      ...payload,
      interviewDate: payload.interviewDate ? new Date(payload.interviewDate) : null,
      updatedBy: actorUser._id,
    });
    return Candidate.findById(candidate._id).populate('jobId', 'title location').lean();
  },

  updateCandidateStage: async ({ id, payload, actorUser }) => {
    const candidate = await Candidate.findById(id);
    if (!candidate) throw new ApiError(404, 'Candidate not found.');

    Object.assign(candidate, {
      ...payload,
      ...(payload.interviewDate !== undefined
        ? {
            interviewDate: payload.interviewDate
              ? new Date(payload.interviewDate)
              : null,
          }
        : {}),
      updatedBy: actorUser._id,
    });
    await candidate.save();
    return Candidate.findById(candidate._id).populate('jobId', 'title location').lean();
  },

  listChecklists: async ({ actorUser, actorEmployee }) => {
    const filter = ['admin', 'hr', 'manager'].includes(actorUser.role)
      ? {}
      : { employeeId: actorEmployee?._id || null };

    const checklists = await Checklist.find(filter)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .sort({ createdAt: -1 })
      .lean();
    return { checklists };
  },

  createChecklist: async ({ payload, actorUser }) => {
    const baseItems =
      payload.items && payload.items.length > 0
        ? [...payload.items]
        : payload.type === 'onboarding'
        ? [...DEFAULT_ONBOARDING_ITEMS]
        : [...DEFAULT_OFFBOARDING_ITEMS];

    if (payload.type === 'offboarding') {
      const assignedAssets = await Asset.find({
        assignedTo: payload.employeeId,
        status: 'assigned',
      }).lean();
      for (const asset of assignedAssets) {
        baseItems.push({
          title: `Retrieve assigned asset: ${asset.assetTag} — ${asset.name}`,
          category: 'it',
        });
      }
    }

    const checklist = await Checklist.create({
      employeeId: payload.employeeId,
      type: payload.type,
      items: baseItems,
      createdBy: actorUser._id,
    });

    return Checklist.findById(checklist._id)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .lean();
  },

  toggleChecklistItem: async ({ id, itemId }) => {
    const checklist = await Checklist.findById(id);
    if (!checklist) throw new ApiError(404, 'Checklist not found.');

    const item = checklist.items.id(itemId);
    if (!item) throw new ApiError(404, 'Checklist item not found.');

    item.completed = !item.completed;
    item.completedAt = item.completed ? new Date() : null;
    checklist.status = checklist.items.every((i) => i.completed)
      ? 'completed'
      : 'in_progress';
    await checklist.save();

    return Checklist.findById(checklist._id)
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .lean();
  },

  listCourses: async () => {
    const courses = await Course.find().sort({ isMandatory: -1, createdAt: -1 }).lean();
    return { courses };
  },

  createCourse: async ({ payload, actorUser }) => {
    const course = await Course.create({ ...payload, createdBy: actorUser._id });
    return course.toObject();
  },

  listEnrollments: async ({ actorUser, actorEmployee }) => {
    const filter = ['admin', 'hr', 'manager'].includes(actorUser.role)
      ? {}
      : { employeeId: actorEmployee?._id || null };

    const enrollments = await Enrollment.find(filter)
      .populate('courseId', 'title category durationMinutes isMandatory validityDays')
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .sort({ createdAt: -1 })
      .lean();

    const nowMs = Date.now();
    const soonThresholdMs = nowMs + 30 * 86400000;
    const enriched = enrollments.map((enr) => {
      const expMs = enr.expiresAt ? new Date(enr.expiresAt).getTime() : null;
      return {
        ...enr,
        expiringSoon: Boolean(expMs && expMs > nowMs && expMs <= soonThresholdMs),
        isExpired: Boolean(expMs && expMs <= nowMs),
      };
    });

    return { enrollments: enriched };
  },

  assignOrEnrollCourse: async ({ payload, actorUser, actorEmployee }) => {
    const course = await Course.findById(payload.courseId).lean();
    if (!course) throw new ApiError(404, 'Course not found.');

    const targetEmpId =
      payload.employeeId && ['admin', 'hr', 'manager'].includes(actorUser.role)
        ? payload.employeeId
        : actorEmployee?._id;
    if (!targetEmpId) throw new ApiError(400, 'Employee profile required.');

    const enrollment = await Enrollment.findOneAndUpdate(
      { courseId: course._id, employeeId: targetEmpId },
      { $setOnInsert: { courseId: course._id, employeeId: targetEmpId, status: 'assigned' } },
      { new: true, upsert: true }
    )
      .populate('courseId', 'title category durationMinutes isMandatory validityDays')
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .lean();

    return enrollment;
  },

  updateEnrollmentProgress: async ({ id, payload, actorUser, actorEmployee }) => {
    const enr = await Enrollment.findById(id).populate('courseId', 'validityDays');
    if (!enr) throw new ApiError(404, 'Enrollment not found.');

    const isSelf = actorEmployee && String(enr.employeeId) === String(actorEmployee._id);
    if (!isSelf && !['admin', 'hr', 'manager'].includes(actorUser.role)) {
      throw new ApiError(403, 'Not authorized to update this enrollment.');
    }

    if (payload.progressPct !== undefined) {
      enr.progressPct = payload.progressPct;
      if (payload.progressPct >= 100) {
        enr.status = 'completed';
      } else if (payload.progressPct > 0 && enr.status === 'assigned') {
        enr.status = 'in_progress';
      }
    }
    if (payload.status !== undefined) enr.status = payload.status;
    if (payload.certificateRef !== undefined) enr.certificateRef = payload.certificateRef;

    if (enr.status === 'completed') {
      enr.progressPct = 100;
      if (!enr.completedAt) enr.completedAt = new Date();
      const validityDays = Number(enr.courseId?.validityDays || 0);
      if (validityDays > 0 && !enr.expiresAt) {
        enr.expiresAt = new Date(enr.completedAt.getTime() + validityDays * 86400000);
      }
    }

    await enr.save();
    return Enrollment.findById(enr._id)
      .populate('courseId', 'title category durationMinutes isMandatory validityDays')
      .populate('employeeId', 'employeeCode firstName lastName designation')
      .lean();
  },

  listAssets: async ({ actorUser, actorEmployee }) => {
    const filter = ['admin', 'hr', 'manager'].includes(actorUser.role)
      ? {}
      : { assignedTo: actorEmployee?._id || null };

    const assets = await Asset.find(filter)
      .populate('assignedTo', 'employeeCode firstName lastName designation')
      .sort({ assetTag: 1 })
      .lean();
    return { assets };
  },

  createAsset: async ({ payload }) => {
    const exists = await Asset.exists({ assetTag: payload.assetTag.toUpperCase() });
    if (exists) throw new ApiError(409, `Asset tag ${payload.assetTag} already exists.`);

    const asset = await Asset.create({
      ...payload,
      assetTag: payload.assetTag.toUpperCase(),
      status: payload.assignedTo ? 'assigned' : 'available',
      assignedAt: payload.assignedTo ? new Date() : null,
    });

    return Asset.findById(asset._id)
      .populate('assignedTo', 'employeeCode firstName lastName designation')
      .lean();
  },

  assignAsset: async ({ id, employeeId, status }) => {
    const asset = await Asset.findById(id);
    if (!asset) throw new ApiError(404, 'Asset not found.');

    asset.assignedTo = employeeId || null;
    asset.assignedAt = employeeId ? new Date() : null;
    asset.status = status || (employeeId ? 'assigned' : 'available');
    await asset.save();

    return Asset.findById(asset._id)
      .populate('assignedTo', 'employeeCode firstName lastName designation')
      .lean();
  },
};

export default talentService;
