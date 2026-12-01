import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import { extractApiErrorMessage } from '../../utils/formatters';
import { forgotPasswordRequest } from './authApi';

const forgotSchema = z.object({
  email: z.string().trim().email('Please enter a valid work email address'),
});

export const ForgotPasswordPage = () => {
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values) => {
    try {
      await forgotPasswordRequest({ email: values.email });
      setSubmitted(true);
      toast.success('Password reset instructions generated if account exists.');
    } catch (error) {
      toast.error(extractApiErrorMessage(error, 'Unable to process request.'));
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
            Reset your password
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Enter your work email to receive password reset instructions
          </p>
        </div>

        <div className="ph-auth-card">
          {submitted ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success-light text-success">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-base font-semibold text-ink">Check your instructions</h2>
              <p className="text-sm text-muted">
                If an active PeopleHub account exists for that email, a 15-minute reset
                token has been generated.
              </p>
              <div className="flex flex-col gap-2 pt-2">
                <Link to="/reset-password">
                  <Button className="w-full">Enter Reset Token</Button>
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-1.5 py-2 text-sm font-medium text-muted hover:text-ink"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to sign in</span>
                </Link>
              </div>
            </div>
          ) : (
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

              <Button
                type="submit"
                isLoading={isSubmitting}
                className="w-full"
                size="lg"
                leftIcon={<Mail className="h-4 w-4" />}
              >
                Request Reset Token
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
          )}
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
