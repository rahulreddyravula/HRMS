import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultDashboardPath } from '../../utils/permissions';
import { extractApiErrorMessage } from '../../utils/formatters';
import { loginRequest } from './authApi';
import { setAuthSession } from './authSlice';

const REMEMBERED_EMAIL_KEY = 'peoplehub_remembered_email';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid work email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional(),
});

export const LoginPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, role } = useAuth();
  const [showPassword, setShowPassword] = useState(false);

  const savedEmail = (() => {
    try {
      return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  })();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: savedEmail,
      password: '',
      rememberMe: Boolean(savedEmail),
    },
  });

  if (isAuthenticated && role) {
    return <Navigate to={getDefaultDashboardPath(role)} replace />;
  }

  const onSubmit = async (values) => {
    try {
      const response = await loginRequest({
        email: values.email,
        password: values.password,
      });

      try {
        if (values.rememberMe) {
          window.localStorage.setItem(REMEMBERED_EMAIL_KEY, values.email);
        } else {
          window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
        }
      } catch {
        // Ignore storage errors in restricted browser contexts
      }

      const sessionData = response.data;
      dispatch(setAuthSession(sessionData));
      toast.success('Welcome back to PeopleHub');

      const defaultPath = getDefaultDashboardPath(sessionData.user.role);
      const fromPath = location.state?.from?.pathname;
      const shouldUseFrom =
        fromPath &&
        !fromPath.startsWith('/dashboard') &&
        fromPath !== '/login' &&
        fromPath !== '/';

      navigate(shouldUseFrom ? fromPath : defaultPath, { replace: true });
    } catch (error) {
      toast.error(extractApiErrorMessage(error, 'Invalid email or password.'));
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
            Sign in to PeopleHub
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Human Resource Management System
          </p>
        </div>

        <div className="ph-auth-card">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <Input
              label="Work Email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              required
              error={errors.email?.message}
              {...register('email')}
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              required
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

            <div className="flex items-center justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                  {...register('rememberMe')}
                />
                <span>Remember email</span>
              </label>

              <Link
                to="/forgot-password"
                className="text-sm font-medium text-primary hover:text-primary-hover"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              isLoading={isSubmitting}
              className="w-full"
              size="lg"
              leftIcon={<Lock className="h-4 w-4" />}
            >
              Sign in
            </Button>
          </form>

          <div className="mt-6 flex items-center gap-2 rounded-lg border border-border bg-surface-subtle px-3.5 py-2.5 text-xs text-muted">
            <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
            <span>
              Protected by HttpOnly cookie sessions and role-based access control.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
