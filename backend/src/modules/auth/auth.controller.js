import env from '../../config/environment.js';
import { extractBearerOrCookieToken } from '../../middleware/authenticate.js';
import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import authService, { getAuthCookieOptions } from './auth.service.js';
import ssoService from './sso.service.js';

export const authController = {
  login: asyncHandler(async (req, res) => {
    const { email, password, totpCode } = req.body;
    const result = await authService.login({ email, password, totpCode, req });

    if (result.requiresTwoFactor) {
      return ApiResponse.send(res, 200, '2FA verification code required', {
        requiresTwoFactor: true,
      });
    }

    res.cookie(env.cookieName, result.token, getAuthCookieOptions());

    return ApiResponse.send(res, 200, 'Login successful', {
      requiresTwoFactor: false,
      user: result.user,
      employee: result.employee,
    });
  }),

  setupTwoFactor: asyncHandler(async (req, res) => {
    const setup = await authService.setupTwoFactor({ userId: req.user._id });
    return ApiResponse.send(res, 200, '2FA setup initialized', setup);
  }),

  enableTwoFactor: asyncHandler(async (req, res) => {
    const result = await authService.enableTwoFactor({
      userId: req.user._id,
      code: req.body.code,
      req,
    });
    return ApiResponse.send(res, 200, 'Two-factor authentication enabled', result);
  }),

  disableTwoFactor: asyncHandler(async (req, res) => {
    const result = await authService.disableTwoFactor({
      userId: req.user._id,
      code: req.body.code,
      req,
    });
    return ApiResponse.send(res, 200, 'Two-factor authentication disabled', result);
  }),

  logout: asyncHandler(async (req, res) => {
    const token = extractBearerOrCookieToken(req);
    await authService.logoutByToken(token, req);

    const cookieOptions = getAuthCookieOptions();
    res.clearCookie(env.cookieName, {
      httpOnly: cookieOptions.httpOnly,
      secure: cookieOptions.secure,
      sameSite: cookieOptions.sameSite,
      path: cookieOptions.path,
    });

    return ApiResponse.send(res, 200, 'Logged out successfully', {});
  }),

  me: asyncHandler(async (req, res) => {
    const profile = await authService.getCurrentUserProfile(req.user);
    return ApiResponse.send(res, 200, 'Authenticated user profile retrieved', profile);
  }),

  changePassword: asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const { token } = await authService.changePassword({
      userId: req.user._id,
      currentPassword,
      newPassword,
      authToken: req.authToken,
      req,
    });

    res.cookie(env.cookieName, token, getAuthCookieOptions());

    return ApiResponse.send(res, 200, 'Password changed successfully', {});
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    await authService.forgotPassword({
      email: req.body.email,
      req,
    });

    return ApiResponse.send(
      res,
      200,
      'If an active account with that email exists, password reset instructions have been generated.',
      {}
    );
  }),

  resetPassword: asyncHandler(async (req, res) => {
    const { token, newPassword } = req.body;
    await authService.resetPassword({ token, newPassword, req });

    return ApiResponse.send(
      res,
      200,
      'Password has been reset successfully. You may now log in.',
      {}
    );
  }),

  getSsoProviders: asyncHandler(async (_req, res) => {
    const status = ssoService.getProviderStatus();
    return ApiResponse.send(res, 200, 'Enterprise SSO providers retrieved', status);
  }),

  startSso: asyncHandler(async (req, res) => {
    const { provider } = req.params;
    const result = ssoService.startSsoFlow(provider);
    if (req.query.redirect === '1') {
      return res.redirect(result.authorizeUrl);
    }
    return ApiResponse.send(res, 200, 'SSO authorization URL generated', result);
  }),

  ssoOAuthCallback: asyncHandler(async (req, res) => {
    const { provider } = req.params;
    try {
      const { code, state } = req.query;
      const result = await ssoService.handleOAuthCallback({ provider, code, state, req });
      res.cookie(env.cookieName, result.token, getAuthCookieOptions());
      return res.redirect(`${env.clientUrl}/login?sso=success&provider=${encodeURIComponent(provider)}`);
    } catch (error) {
      return res.redirect(
        `${env.clientUrl}/login?sso_error=${encodeURIComponent(error.message || 'SSO login failed')}`
      );
    }
  }),

  ssoSamlAcs: asyncHandler(async (req, res) => {
    try {
      const { SAMLResponse, RelayState } = req.body;
      const result = await ssoService.handleSamlCallback({
        samlResponse: SAMLResponse,
        relayState: RelayState,
        req,
      });
      res.cookie(env.cookieName, result.token, getAuthCookieOptions());
      return res.redirect(`${env.clientUrl}/login?sso=success&provider=saml`);
    } catch (error) {
      return res.redirect(
        `${env.clientUrl}/login?sso_error=${encodeURIComponent(error.message || 'SAML login failed')}`
      );
    }
  }),
};

export default authController;
