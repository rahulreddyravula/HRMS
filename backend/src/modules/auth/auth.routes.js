import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import validate from '../../middleware/validate.js';
import {
  authLimiter,
  passwordResetLimiter,
  sensitiveMutationLimiter,
} from '../../middleware/rateLimiter.js';
import { noCacheHeaders } from '../../middleware/security.js';
import authController from './auth.controller.js';
import {
  changePasswordValidation,
  forgotPasswordValidation,
  loginValidation,
  resetPasswordValidation,
} from './auth.validation.js';

const router = Router();

router.use(noCacheHeaders);

router.post('/login', authLimiter, validate(loginValidation), authController.login);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);
router.post(
  '/change-password',
  authenticate,
  sensitiveMutationLimiter,
  validate(changePasswordValidation),
  authController.changePassword
);
router.post(
  '/forgot-password',
  passwordResetLimiter,
  validate(forgotPasswordValidation),
  authController.forgotPassword
);
router.post(
  '/reset-password',
  passwordResetLimiter,
  validate(resetPasswordValidation),
  authController.resetPassword
);

export default router;
