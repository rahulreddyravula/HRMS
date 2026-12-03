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
  verifyTwoFactorValidation,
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
router.post('/2fa/setup', authenticate, sensitiveMutationLimiter, authController.setupTwoFactor);
router.post(
  '/2fa/enable',
  authenticate,
  sensitiveMutationLimiter,
  validate(verifyTwoFactorValidation),
  authController.enableTwoFactor
);
router.post(
  '/2fa/disable',
  authenticate,
  sensitiveMutationLimiter,
  validate(verifyTwoFactorValidation),
  authController.disableTwoFactor
);

router.get('/sso/providers', authController.getSsoProviders);
router.get('/sso/:provider/start', authLimiter, authController.startSso);
router.get('/sso/:provider/callback', authLimiter, authController.ssoOAuthCallback);
router.post('/sso/saml/acs', authLimiter, authController.ssoSamlAcs);

export default router;
