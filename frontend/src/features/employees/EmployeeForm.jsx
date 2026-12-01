import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import { useAuth } from '../../hooks/useAuth';
import { canCreateAdminRole } from '../../utils/permissions';
import { EMPLOYMENT_STATUS_OPTIONS } from '../../utils/constants';
import { formatInputDate, getTodayInputDate } from '../../utils/dateUtils';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';
import { getDepartments } from '../departments/departmentApi';
import { createEmployee, getEmployees, updateEmployee } from './employeeApi';

const baseFields = {
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  phone: z.string().trim().max(25).optional(),
  departmentId: z.string().min(1, 'Department is required'),
  designation: z.string().trim().min(2, 'Designation is required').max(100),
  reportingManagerId: z.string().optional(),
  joiningDate: z.string().min(1, 'Joining date is required'),
  employmentStatus: z.enum(['active', 'on_leave', 'probation', 'inactive', 'terminated']),
};

const createSchema = z.object({
  ...baseFields,
  employeeCode: z
    .string()
    .trim()
    .refine(
      (val) => !val || /^[A-Za-z0-9-]{3,20}$/.test(val),
      'Employee ID must be 3-20 letters, numbers, or hyphens'
    )
    .optional(),
  email: z.string().trim().email('Valid email is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .refine((v) => !/\s/.test(v), 'No spaces allowed')
    .refine((v) => /[A-Z]/.test(v), 'Include an uppercase letter')
    .refine((v) => /[a-z]/.test(v), 'Include a lowercase letter')
    .refine((v) => /[0-9]/.test(v), 'Include a number')
    .refine((v) => /[^A-Za-z0-9]/.test(v), 'Include a special character'),
  role: z.enum(['admin', 'hr', 'manager', 'employee']),
});

const editSchema = z.object(baseFields);

export const EmployeeForm = ({ isOpen, onClose, employee = null }) => {
  const isEdit = Boolean(employee?._id);
  const queryClient = useQueryClient();
  const { role: currentUserRole } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const { data: deptRes } = useQuery({
    queryKey: ['departments', 'form-options'],
    queryFn: () => getDepartments({ page: 1, limit: 100, isActive: 'true' }),
    enabled: isOpen,
  });

  const { data: empRes } = useQuery({
    queryKey: ['employees', 'manager-options'],
    queryFn: () => getEmployees({ page: 1, limit: 100, employmentStatus: 'active' }),
    enabled: isOpen,
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isEdit ? editSchema : createSchema),
    defaultValues: {
      employeeCode: '',
      firstName: '',
      lastName: '',
      email: '',
      password: '',
      phone: '',
      departmentId: '',
      designation: '',
      reportingManagerId: '',
      joiningDate: getTodayInputDate(),
      employmentStatus: 'active',
      role: 'employee',
    },
  });

  useEffect(() => {
    if (!isOpen) {
      setShowPassword(false);
      return;
    }
    setShowPassword(false);
    if (employee) {
      reset({
        firstName: employee.firstName || '',
        lastName: employee.lastName || '',
        phone: employee.phone || '',
        departmentId: employee.departmentId?._id || employee.departmentId || '',
        designation: employee.designation || '',
        reportingManagerId:
          employee.reportingManagerId?._id || employee.reportingManagerId || '',
        joiningDate: formatInputDate(employee.joiningDate) || getTodayInputDate(),
        employmentStatus: employee.employmentStatus || 'active',
      });
    } else {
      reset({
        employeeCode: '',
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        phone: '',
        departmentId: '',
        designation: '',
        reportingManagerId: '',
        joiningDate: getTodayInputDate(),
        employmentStatus: 'active',
        role: 'employee',
      });
    }
  }, [employee, isOpen, reset]);

  const mutation = useMutation({
    mutationFn: (payload) =>
      isEdit ? updateEmployee(employee._id, payload) : createEmployee(payload),
    onSuccess: () => {
      toast.success(isEdit ? 'Employee updated successfully' : 'Employee created successfully');
      queryClient.invalidateQueries({ queryKey: ['employees'] });
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Failed to save employee.'));
    },
  });

  const onSubmit = (values) => {
    if (isEdit) {
      mutation.mutate({
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone || '',
        departmentId: values.departmentId,
        designation: values.designation,
        reportingManagerId: values.reportingManagerId || null,
        joiningDate: values.joiningDate,
        employmentStatus: values.employmentStatus,
      });
    } else {
      const trimmedCode = values.employeeCode?.trim();
      mutation.mutate({
        ...(trimmedCode ? { employeeCode: trimmedCode.toUpperCase() } : {}),
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        password: values.password,
        phone: values.phone || '',
        departmentId: values.departmentId,
        designation: values.designation,
        reportingManagerId: values.reportingManagerId || null,
        joiningDate: values.joiningDate,
        employmentStatus: values.employmentStatus,
        role: values.role,
      });
    }
  };

  const departmentOptions = (deptRes?.data?.departments || []).map((d) => ({
    value: d._id,
    label: d.name,
  }));

  const managerOptions = (empRes?.data?.employees || [])
    .filter((m) => !employee || m._id !== employee._id)
    .map((m) => ({
      value: m._id,
      label: `${formatFullName(m)} (${m.employeeCode})`,
    }));

  const roleOptions = [
    { value: 'employee', label: 'Employee' },
    { value: 'manager', label: 'Manager' },
    { value: 'hr', label: 'HR' },
    ...(canCreateAdminRole(currentUserRole) ? [{ value: 'admin', label: 'Admin' }] : []),
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Employee' : 'Add New Employee'}
      description={
        isEdit
          ? `Updating profile for ${formatFullName(employee)} (${employee?.employeeCode})`
          : 'Create a linked user account and employee profile'
      }
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="employee-form"
            isLoading={mutation.isPending}
          >
            {isEdit ? 'Save Changes' : 'Create Employee'}
          </Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {!isEdit && currentUserRole === 'admin' && (
          <Input
            label="Employee ID (Optional)"
            placeholder="e.g. EMP-1001 (leave blank to auto-generate)"
            helperText="3-20 letters, numbers, or hyphens; automatically converted to uppercase"
            error={errors.employeeCode?.message}
            {...register('employeeCode')}
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="First Name"
            required
            error={errors.firstName?.message}
            {...register('firstName')}
          />
          <Input
            label="Last Name"
            required
            error={errors.lastName?.message}
            {...register('lastName')}
          />
        </div>

        {!isEdit && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Work Email"
              type="email"
              required
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Initial Password"
              type={showPassword ? 'text' : 'password'}
              required
              helperText="Min 8 chars, upper, lower, number & symbol"
              error={errors.password?.message}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="text-muted hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              }
              {...register('password')}
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Phone"
            placeholder="+91-9876543210"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <Controller
            name="departmentId"
            control={control}
            render={({ field }) => (
              <Select
                label="Department"
                required
                options={departmentOptions}
                placeholder="Select department"
                error={errors.departmentId?.message}
                value={field.value ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Designation"
            required
            placeholder="e.g. Software Engineer"
            error={errors.designation?.message}
            {...register('designation')}
          />
          <Controller
            name="reportingManagerId"
            control={control}
            render={({ field }) => (
              <Select
                label="Reporting Manager"
                options={managerOptions}
                placeholder="No reporting manager"
                error={errors.reportingManagerId?.message}
                value={field.value ?? ''}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Input
            label="Joining Date"
            type="date"
            required
            error={errors.joiningDate?.message}
            {...register('joiningDate')}
          />
          <Controller
            name="employmentStatus"
            control={control}
            render={({ field }) => (
              <Select
                label="Employment Status"
                required
                options={EMPLOYMENT_STATUS_OPTIONS}
                placeholder=""
                error={errors.employmentStatus?.message}
                value={field.value ?? 'active'}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          {!isEdit && (
            <Controller
              name="role"
              control={control}
              render={({ field }) => (
                <Select
                  label="System Role"
                  required
                  options={roleOptions}
                  placeholder=""
                  error={errors.role?.message}
                  value={field.value ?? 'employee'}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
          )}
        </div>
      </form>
    </Modal>
  );
};

export default EmployeeForm;
