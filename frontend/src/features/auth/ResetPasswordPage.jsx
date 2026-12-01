import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { extractApiErrorMessage } from '../../utils/formatters';
import { resetPasswordRequest } from './authApi';

const resetSchema = z
  .object({
    token: z
      .string()
      .trim()
      .regex(/^[0-9a-fA-F]{64}$/, 'Reset token must be a valid 64-character hex token'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .refine((v) => !/\s/.test(v), 'Password must not contain spaces')
      .refine((v) => /[A-Z]/.test(v), 'Include at least one uppercase letter')
      .refine((v) => /[a-z]/.test(v), 'Include at least one lowercase letter')
      .refine((v) => /[0-9]/.test(v), 'Include at least one number')
      .refine((v) => /[^A-Za-z0-9]/.test(v), 'Include at least one special character'),
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      token: searchParams.get('token') || '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values) => {
    try {
      await resetPasswordRequest({
        token: values.token,
        newPassword: values.newPassword,
      });
      toast.success('Password reset successfully. Please sign in.');
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error(extractApiErrorMessage(error, 'Failed to reset password.'));
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-white shadow-sm">
            P
          </div>
          <h1 className="ph-page-title mt-4">
            Set a new password
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Paste your reset token and choose a strong password
          </p>
        </div>

        <div className="ph-auth-card">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <Input
              label="Reset Token"
              placeholder="64-character reset token"
              required
              error={errors.token?.message}
              {...register('token')}
            />

            <Input
              label="New Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Min 8 chars, upper, lower, number & symbol"
              required
              error={errors.newPassword?.message}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              {...register('newPassword')}
            />

            <Input
              label="Confirm New Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Re-enter your new password"
              required
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <Button
              type="submit"
              isLoading={isSubmitting}
              className="w-full"
              size="lg"
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Reset Password
            </Button>

            <div className="pt-1 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back to sign in</span>
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
