import mongoose from 'mongoose';

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      trim: true,
      maxlength: [100, 'Department name cannot exceed 100 characters'],
    },
    normalizedName: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    departmentHead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Employee',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

departmentSchema.pre('validate', function normalizeDepartmentName(next) {
  if (this.name) {
    this.normalizedName = this.name.trim().replace(/\s+/g, ' ').toLowerCase();
    this.name = this.name.trim().replace(/\s+/g, ' ');
  }
  next();
});

const Department =
  mongoose.models.Department || mongoose.model('Department', departmentSchema);

export default Department;
