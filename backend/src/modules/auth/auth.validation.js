import { z } from 'zod';
import { strongPasswordSchema } from '../../utils/commonSchemas.js';

export const loginValidation = {
  body: z
    .object({
      email: z.string().trim().email('Please provide a valid email address').max(254).toLowerCase(),
      password: z.string().min(1, 'Password is required').max(128),
      totpCode: z
        .string()
        .trim()
        .regex(/^\d{6}$/, '2FA code must be 6 digits')
        .optional(),
    })
    .strict(),
};

export const verifyTwoFactorValidation = {
  body: z
    .object({
      code: z.string().trim().regex(/^\d{6}$/, '2FA code must be 6 digits'),
    })
    .strict(),
};

export const changePasswordValidation = {
  body: z
    .object({
      currentPassword: z.string().min(1, 'Current password is required').max(128),
      newPassword: strongPasswordSchema,
    })
    .strict()
    .refine((data) => data.currentPassword !== data.newPassword, {
      message: 'New password must be different from current password',
      path: ['newPassword'],
    }),
};

export const forgotPasswordValidation = {
  body: z
    .object({
      email: z.string().trim().email('Please provide a valid email address').max(254).toLowerCase(),
    })
    .strict(),
};

export const resetPasswordValidation = {
  body: z
    .object({
      token: z
        .string()
        .trim()
        .regex(/^[0-9a-fA-F]{64}$/, 'Invalid reset token format'),
      newPassword: strongPasswordSchema,
    })
    .strict(),
};
