import { Link, useNavigate } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarCheck2 } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import { applyLeave, getMyLeaves } from './leaveApi';
import { LEAVE_TYPE_OPTIONS } from '../../utils/constants';
import { calculateInclusiveDays, getTodayInputDate } from '../../utils/dateUtils';
import { extractApiErrorMessage } from '../../utils/formatters';

const applyLeaveSchema = z
  .object({
    leaveType: z.enum(['Casual Leave', 'Sick Leave', 'Earned Leave'], {
      message: 'Please select a leave type',
    }),
    startDateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date is required'),
    endDateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date is required'),
    reason: z
      .string()
      .trim()
      .min(3, 'Reason must be at least 3 characters')
      .max(1000, 'Reason cannot exceed 1000 characters'),
  })
  .refine((data) => data.endDateKey >= data.startDateKey, {
    message: 'End date cannot be earlier than start date',
    path: ['endDateKey'],
  });

export const ApplyLeave = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const today = getTodayInputDate();

  const { data: myLeavesRes } = useQuery({
    queryKey: ['leaves', 'my', 'balance-check'],
    queryFn: () => getMyLeaves({ page: 1, limit: 1 }),
  });

  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(applyLeaveSchema),
    defaultValues: {
      leaveType: 'Casual Leave',
      startDateKey: today,
      endDateKey: today,
      reason: '',
    },
  });

  const startDateKey = watch('startDateKey');
  const endDateKey = watch('endDateKey');
  const leaveType = watch('leaveType');
  const requestedDays = calculateInclusiveDays(startDateKey, endDateKey);

  const balance = myLeavesRes?.data?.leaveBalance || {
    casual: 0,
    sick: 0,
    earned: 0,
  };

  const balanceMap = {
    'Casual Leave': balance.casual ?? 0,
    'Sick Leave': balance.sick ?? 0,
    'Earned Leave': balance.earned ?? 0,
  };
  const availableForSelected = balanceMap[leaveType] ?? 0;

  const mutation = useMutation({
    mutationFn: (payload) => applyLeave(payload),
    onSuccess: () => {
      toast.success('Leave request submitted successfully');
      queryClient.invalidateQueries({ queryKey: ['leaves'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      navigate('/leaves');
    },
    onError: (err) => {
      toast.error(extractApiErrorMessage(err, 'Unable to submit leave request.'));
    },
  });

  const onSubmit = (values) => {
    mutation.mutate({
      leaveType: values.leaveType,
      startDateKey: values.startDateKey,
      endDateKey: values.endDateKey,
      reason: values.reason,
    });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        to="/leaves"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Leaves</span>
      </Link>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="ph-filter-bar">
          <p className="text-xs font-medium text-muted">Casual Balance</p>
          <p className="mt-1 text-xl font-bold text-ink">{balance.casual ?? 0} days</p>
        </div>
        <div className="ph-filter-bar">
          <p className="text-xs font-medium text-muted">Sick Balance</p>
          <p className="mt-1 text-xl font-bold text-ink">{balance.sick ?? 0} days</p>
        </div>
        <div className="ph-filter-bar">
          <p className="text-xs font-medium text-muted">Earned Balance</p>
          <p className="mt-1 text-xl font-bold text-ink">{balance.earned ?? 0} days</p>
        </div>
      </div>

      <div className="ph-card-section">
        <h1 className="ph-page-title">Apply for Leave</h1>
        <p className="mt-1 text-sm text-muted">
          Submit a leave request for manager or HR approval
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5">
          <Controller
            name="leaveType"
            control={control}
            render={({ field }) => (
              <Select
                label="Leave Type"
                required
                options={LEAVE_TYPE_OPTIONS}
                placeholder=""
                error={errors.leaveType?.message}
                value={field.value ?? 'Casual Leave'}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Start Date"
              type="date"
              required
              error={errors.startDateKey?.message}
              {...register('startDateKey')}
            />
            <Input
              label="End Date"
              type="date"
              required
              error={errors.endDateKey?.message}
              {...register('endDateKey')}
            />
          </div>

          <div className="rounded-lg border border-border bg-surface-subtle px-4 py-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted">Requested duration:</span>
              <span className="font-semibold text-ink">
                {requestedDays} day{requestedDays === 1 ? '' : 's'}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-muted">Available {leaveType}:</span>
              <span
                className={`font-semibold ${
                  requestedDays > availableForSelected ? 'text-danger' : 'text-success'
                }`}
              >
                {availableForSelected} day{availableForSelected === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <div>
            <label className="ph-label">
              Reason <span className="text-danger">*</span>
            </label>
            <textarea
              rows={4}
              placeholder="Provide a brief reason for your leave request..."
              className="ph-textarea"
              {...register('reason')}
            />
            {errors.reason?.message && (
              <p className="mt-1 text-xs font-medium text-danger" role="alert">
                {errors.reason.message}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Link to="/leaves">
              <Button variant="secondary">Cancel</Button>
            </Link>
            <Button
              type="submit"
              isLoading={mutation.isPending}
              leftIcon={<CalendarCheck2 className="h-4 w-4" />}
            >
              Submit Request
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ApplyLeave;
