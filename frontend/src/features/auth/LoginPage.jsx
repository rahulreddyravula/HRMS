import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { useAuth } from '../../hooks/useAuth';
import { getDefaultDashboardPath } from '../../utils/permissions';
import { extractApiErrorMessage } from '../../utils/formatters';
import {
  getMeRequest,
  getSsoProvidersRequest,
  loginRequest,
  startSsoRequest,
} from './authApi';
import { setAuthSession } from './authSlice';

const REMEMBERED_EMAIL_KEY = 'peoplehub_remembered_email';

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid work email address'),
  password: z.string().min(1, 'Password is required'),
  totpCode: z.string().trim().optional(),
  rememberMe: z.boolean().optional(),
});

export const LoginPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, role } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [ssoProviders, setSsoProviders] = useState({
    google: false,
    microsoft: false,
    saml: false,
  });
  const [ssoLoading, setSsoLoading] = useState('');

  useEffect(() => {
    let active = true;
    getSsoProvidersRequest()
      .then((res) => {
        if (active && res?.data?.providers) {
          setSsoProviders(res.data.providers);
        }
      })
      .catch(() => {});

    const params = new URLSearchParams(location.search);
    const ssoStatus = params.get('sso');
    const ssoError = params.get('sso_error');
    if (ssoError) {
      toast.error(ssoError);
    } else if (ssoStatus === 'success') {
      getMeRequest()
        .then((res) => {
          if (!active || !res?.data) return;
          dispatch(setAuthSession(res.data));
          toast.success('Signed in via Enterprise SSO');
          navigate(getDefaultDashboardPath(res.data.user.role), { replace: true });
        })
        .catch(() => {
          toast.error('SSO session could not be verified.');
        });
    }
    return () => {
      active = false;
    };
  }, [dispatch, location.search, navigate]);

  const handleSsoClick = async (provider) => {
    setSsoLoading(provider);
    try {
      const res = await startSsoRequest(provider);
      const url = res?.data?.authorizeUrl;
      if (url) {
        window.location.assign(url);
        return;
      }
      toast.error('SSO authorization URL was not returned.');
    } catch (error) {
      toast.error(extractApiErrorMessage(error, `${provider.toUpperCase()} SSO is unavailable.`));
    } finally {
      setSsoLoading('');
    }
  };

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
        ...(values.totpCode ? { totpCode: values.totpCode } : {}),
      });

      if (response.data?.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        toast.info('Enter your 6-digit authenticator verification code.');
        return;
      }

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

            {requiresTwoFactor && (
              <Input
                label="2FA Authenticator Code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit code"
                required
                error={errors.totpCode?.message}
                {...register('totpCode')}
              />
            )}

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

          <div className="mt-5">
            <div className="relative flex items-center py-2">
              <div className="grow border-t border-border" />
              <span className="mx-3 shrink text-[11px] font-medium uppercase tracking-wider text-muted">
                Or continue with Enterprise SSO
              </span>
              <div className="grow border-t border-border" />
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                { key: 'google', label: 'Google' },
                { key: 'microsoft', label: 'Microsoft' },
                { key: 'saml', label: 'SAML 2.0' },
              ].map((item) => (
                <Button
                  key={item.key}
                  type="button"
                  size="sm"
                  variant="secondary"
                  isLoading={ssoLoading === item.key}
                  title={
                    ssoProviders[item.key]
                      ? `Sign in with ${item.label}`
                      : `Configure ${item.label.toUpperCase()} SSO credentials in backend .env`
                  }
                  onClick={() => handleSsoClick(item.key)}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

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
