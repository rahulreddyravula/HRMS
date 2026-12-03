import ApiError from '../../utils/ApiError.js';
import Holiday from './holiday.model.js';
import Shift from './shift.model.js';

export const shiftsService = {
  listHolidays: async ({ year }) => {
    const filter = year ? { dateKey: { $regex: `^${year}-` } } : {};
    const holidays = await Holiday.find(filter).sort({ dateKey: 1 }).lean();
    return { holidays };
  },

  createHoliday: async ({ payload, actorUser }) => {
    const exists = await Holiday.exists({ dateKey: payload.dateKey });
    if (exists) {
      throw new ApiError(409, `A holiday already exists on ${payload.dateKey}.`);
    }
    const holiday = await Holiday.create({
      ...payload,
      createdBy: actorUser._id,
    });
    return holiday.toObject();
  },

  deleteHoliday: async ({ id }) => {
    const deleted = await Holiday.findByIdAndDelete(id);
    if (!deleted) throw new ApiError(404, 'Holiday not found.');
    return { deleted: true };
  },

  listShifts: async () => {
    const shifts = await Shift.find({ isActive: true })
      .populate('departmentId', 'name')
      .populate('assignedEmployees', 'employeeCode firstName lastName designation')
      .sort({ name: 1 })
      .lean();
    return { shifts };
  },

  createShift: async ({ payload }) => {
    const shift = await Shift.create(payload);
    return Shift.findById(shift._id)
      .populate('departmentId', 'name')
      .populate('assignedEmployees', 'employeeCode firstName lastName designation')
      .lean();
  },

  assignShiftEmployees: async ({ id, assignedEmployees }) => {
    const shift = await Shift.findByIdAndUpdate(
      id,
      { $set: { assignedEmployees } },
      { new: true }
    )
      .populate('departmentId', 'name')
      .populate('assignedEmployees', 'employeeCode firstName lastName designation')
      .lean();
    if (!shift) throw new ApiError(404, 'Shift not found.');
    return shift;
  },
};

export default shiftsService;
