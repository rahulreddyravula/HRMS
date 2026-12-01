import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 0 },
  },
  { versionKey: false }
);

const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

/**
 * Generates sequential unique employee codes such as EMP-0001, EMP-0002, etc.
 * Uses an atomic counter document and skips any codes already assigned manually.
 */
export const generateEmployeeCode = async (session = null) => {
  const options = {
    new: true,
    upsert: true,
    setDefaultsOnInsert: true,
    ...(session ? { session } : {}),
  };

  const EmployeeModel = mongoose.models.Employee;

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const counter = await Counter.findByIdAndUpdate(
      'employee_code',
      { $inc: { seq: 1 } },
      options
    );
    const candidate = `EMP-${String(counter.seq).padStart(4, '0')}`;

    if (!EmployeeModel) {
      return candidate;
    }

    const exists = await EmployeeModel.exists({ employeeCode: candidate });
    if (!exists) {
      return candidate;
    }
  }

  throw new Error('Unable to generate a unique employee code.');
};

export default generateEmployeeCode;
