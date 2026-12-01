import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import { useAuth } from '../../hooks/useAuth';
import { canViewEmployeeDirectory } from '../../utils/permissions';
import { extractApiErrorMessage, formatFullName } from '../../utils/formatters';
import { getEmployees } from '../employees/employeeApi';
import { createDepartment, updateDepartment } from './departmentApi';

const departmentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Department name must be at least 2 characters')
    .max(100),
  description: z.string().trim().max(500).optional(),
  departmentHead: z.string().optional(),
  isActive: z.boolean().optional(),
});

export const DepartmentForm = ({ isOpen, onClose, department = null }) => {
  const isEdit = Boolean(department?._id);
  const queryClient = useQueryClient();
  const { role } = useAuth();

  const { data: empRes } = useQuery({
    queryKey: ['employees', 'dept-head-options'],
    queryFn: () => getEmployees({ page: 1, limit: 100, employmentStatus: 'active' }),
    enabled: isOpen && canViewEmployeeDirectory(role),
  });

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      name: '',
      description: '',
      departmentHead: '',
      isActive: true,
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    if (department) {
      reset({
        name: department.name || '',
        description: department.description || '',
        departmentHead:
          department.departmentHead?._id || department.departmentHead || '',
        isActive: department.isActive ?? true,
      });
    } else {
      reset({
        name: '',
        description: '',
        departmentHead: '',
        isActive: true,
      });
    }
  }, [department, isOpen, reset]);

  const mutation = useMutation({
    mutationFn: (payload) =>
      isEdit ? updateDepartment(department._id, payload) : createDepartment(payload),
    onSuccess: () => {
      toast.success(
        isEdit ? 'Department updated successfully' : 'Department created successfully'
      );
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Failed to save department.'));
    },
  });

  const onSubmit = (values) => {
    mutation.mutate({
      name: values.name,
      description: values.description || '',
      departmentHead: values.departmentHead || null,
      isActive: values.isActive ?? true,
    });
  };

  const headOptions = (empRes?.data?.employees || []).map((emp) => ({
    value: emp._id,
    label: `${formatFullName(emp)} (${emp.employeeCode})`,
  }));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? 'Edit Department' : 'Add Department'}
      description={
        isEdit
          ? `Update details for ${department?.name}`
          : 'Create a new organizational department'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="department-form"
            isLoading={mutation.isPending}
          >
            {isEdit ? 'Save Changes' : 'Create Department'}
          </Button>
        </>
      }
    >
      <form id="department-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Department Name"
          required
          placeholder="e.g. Engineering"
          error={errors.name?.message}
          {...register('name')}
        />

        <div>
          <label className="ph-label">
            Description
          </label>
          <textarea
            rows={3}
            placeholder="Brief description of department responsibilities"
            className="ph-textarea"
            {...register('description')}
          />
          {errors.description?.message && (
            <p className="mt-1 text-xs font-medium text-danger">
              {errors.description.message}
            </p>
          )}
        </div>

        <Controller
          name="departmentHead"
          control={control}
          render={({ field }) => (
            <Select
              label="Department Head"
              options={headOptions}
              placeholder="Unassigned"
              error={errors.departmentHead?.message}
              value={field.value ?? ''}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />

        {isEdit && (
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              {...register('isActive')}
            />
            <span>Department is active</span>
          </label>
        )}
      </form>
    </Modal>
  );
};

export default DepartmentForm;
