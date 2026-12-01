import env from '../../config/environment.js';
import { extractBearerOrCookieToken } from '../../middleware/authenticate.js';
import asyncHandler from '../../utils/asyncHandler.js';
import ApiResponse from '../../utils/ApiResponse.js';
import authService, { getAuthCookieOptions } from './auth.service.js';

export const authController = {
  login: asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const { token, user, employee } = await authService.login({ email, password, req });

    res.cookie(env.cookieName, token, getAuthCookieOptions());

    return ApiResponse.send(res, 200, 'Login successful', {
      user,
      employee,
    });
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
};

export default authController;
