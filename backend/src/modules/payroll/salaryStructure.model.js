import mongoose from 'mongoose';

const salaryStructureSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      required: true,
      unique: true,
      index: true,
    },
    baseSalary: {
      type: Number,
      required: true,
      min: 0,
    },
    hra: {
      type: Number,
      default: 0,
      min: 0,
    },
    allowances: {
      type: Number,
      default: 0,
      min: 0,
    },
    pfDeduction: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxRate: {
      type: Number,
      default: 10,
      min: 0,
      max: 60,
    },
    taxMode: {
      type: String,
      enum: ['progressive', 'flat'],
      default: 'progressive',
    },
    overtimeHourlyRate: {
      type: Number,
      default: 0,
      min: 0,
    },
    currency: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'USD',
      maxlength: 10,
    },
    bankName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    bankAccountNumber: {
      type: String,
      trim: true,
      maxlength: 34,
      default: '',
    },
    ifscOrRoutingCode: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 20,
      default: '',
    },
    bankAccountLast4: {
      type: String,
      trim: true,
      maxlength: 4,
      default: '',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const SalaryStructure =
  mongoose.models.SalaryStructure ||
  mongoose.model('SalaryStructure', salaryStructureSchema);

export default SalaryStructure;
