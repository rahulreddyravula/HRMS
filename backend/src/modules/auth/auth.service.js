import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../../config/environment.js';
import ApiError from '../../utils/ApiError.js';
import userRepository from '../users/user.repository.js';
import Employee from '../employees/employee.model.js';
import RevokedToken from './revokedToken.model.js';
import { recordAuditLog } from '../audit/auditLog.service.js';
import { notificationService } from '../notifications/notification.service.js';
import { sendPasswordResetEmail } from '../../utils/mailer.js';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const DUMMY_BCRYPT_HASH =
  '$2a$12$C6UzMDM.H6dfI/f/IKcEeO6q8y2x6sY0qM6iY5vM7o2N9m8zR7e5C';

const parseDurationMs = (expiresIn) => {
  if (typeof expiresIn === 'number') return expiresIn * 1000;
  const match = /^(\d+)([smhd])$/i.exec(String(expiresIn).trim());
  if (!match) return 24 * 60 * 60 * 1000;
  const value = Number.parseInt(match[1], 10);
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * multipliers[match[2].toLowerCase()];
};

export const signAccessToken = (user) => {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
    },
    env.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn,
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
      jwtid: crypto.randomUUID(),
    }
  );
};

export const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'none' : 'lax',
  path: '/',
  maxAge: parseDurationMs(env.jwtExpiresIn),
});

export const revokeToken = async ({ jti, userId, exp, reason = 'logout' }) => {
  if (!jti || !userId) return;
  const expiresAt = exp
    ? new Date(exp * 1000)
    : new Date(Date.now() + parseDurationMs(env.jwtExpiresIn));

  try {
    await RevokedToken.updateOne(
      { jti },
      { $setOnInsert: { jti, userId, reason, expiresAt } },
      { upsert: true }
    );
  } catch (error) {
    console.error('[Auth] Failed to revoke token:', error.message);
  }
};

export const authService = {
  login: async ({ email, password, req }) => {
    const user = await userRepository.findByEmail(email, { includeSecrets: true });
    if (!user) {
      // Constant-time mitigation so unknown emails do not respond noticeably faster
      await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
      await recordAuditLog({
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'User',
        details: { email, reason: 'user_not_found' },
        req,
      });
      throw new ApiError(401, 'Invalid email or password.');
    }

    if (!user.isActive) {
      await recordAuditLog({
        actorId: user._id,
        action: 'AUTH_LOGIN_BLOCKED_INACTIVE',
        targetType: 'User',
        targetId: user._id,
        details: { email },
        req,
      });
      throw new ApiError(403, 'Your account is deactivated. Please contact an administrator.');
    }

    if (user.isAccountLocked()) {
      const remainingMinutes = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      throw new ApiError(
        429,
        `Account temporarily locked due to multiple failed login attempts. Try again in ${remainingMinutes} minute(s).`
      );
    }

    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
      }
      await user.save({ validateBeforeSave: false });

      await recordAuditLog({
        actorId: user._id,
        action: 'AUTH_LOGIN_FAILED',
        targetType: 'User',
        targetId: user._id,
        details: { email, attempts: user.failedLoginAttempts },
        req,
      });

      throw new ApiError(401, 'Invalid email or password.');
    }

    const employee = await Employee.findOne({ userId: user._id })
      .populate('departmentId', 'name isActive')
      .populate('reportingManagerId', 'employeeCode firstName lastName designation')
      .lean();

    if (employee && ['inactive', 'terminated'].includes(employee.employmentStatus)) {
      throw new ApiError(403, 'Your employee record is inactive. Please contact HR/Admin.');
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signAccessToken(user);

    await recordAuditLog({
      actorId: user._id,
      action: 'AUTH_LOGIN',
      targetType: 'User',
      targetId: user._id,
      details: { email: user.email, role: user.role },
      req,
    });

    return {
      token,
      user: user.toJSON(),
      employee: employee || null,
    };
  },

  logoutByToken: async (token, req) => {
    if (!token) return;
    try {
      const decoded = jwt.verify(token, env.jwtSecret, {
        algorithms: ['HS256'],
        issuer: env.jwtIssuer,
        audience: env.jwtAudience,
      });
      await revokeToken({
        jti: decoded.jti,
        userId: decoded.sub,
        exp: decoded.exp,
        reason: 'logout',
      });
      await recordAuditLog({
        actorId: decoded.sub,
        action: 'AUTH_LOGOUT',
        targetType: 'User',
        targetId: decoded.sub,
        req,
      });
    } catch {
      // Token may already be expired or invalid; cookie will still be cleared cleanly.
    }
  },

  getCurrentUserProfile: async (user) => {
    const employee = await Employee.findOne({ userId: user._id })
      .populate('departmentId', 'name description isActive')
      .populate('reportingManagerId', 'employeeCode firstName lastName designation')
      .lean();

    return {
      user: user.toJSON(),
      employee: employee
        ? {
            ...employee,
            email: user.email,
          }
        : null,
    };
  },

  changePassword: async ({ userId, currentPassword, newPassword, authToken, req }) => {
    const user = await userRepository.findById(userId, { includeSecrets: true });
    if (!user) {
      throw new ApiError(404, 'User not found.');
    }

    const matches = await user.comparePassword(currentPassword);
    if (!matches) {
      await recordAuditLog({
        actorId: user._id,
        action: 'AUTH_PASSWORD_CHANGE_FAILED',
        targetType: 'User',
        targetId: user._id,
        req,
      });
      throw new ApiError(400, 'Current password is incorrect.');
    }

    user.password = newPassword;
    await user.save();

    if (authToken?.jti) {
      await revokeToken({
        jti: authToken.jti,
        userId: user._id,
        exp: authToken.exp,
        reason: 'password_change',
      });
    }

    const token = signAccessToken(user);

    await notificationService.createNotification({
      recipientId: user._id,
      title: 'Password Changed',
      message: 'Your PeopleHub account password was changed successfully.',
      type: 'account_updated',
    });

    await recordAuditLog({
      actorId: user._id,
      action: 'AUTH_PASSWORD_CHANGE',
      targetType: 'User',
      targetId: user._id,
      req,
    });

    return { token };
  },

  forgotPassword: async ({ email, req }) => {
    const user = await userRepository.findByEmail(email);
    if (!user || !user.isActive) {
      return { generated: false };
    }

    const rawToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });

    void sendPasswordResetEmail({ to: user.email, rawToken });

    if (env.nodeEnv === 'development') {
      console.info(
        `[Auth] Password reset requested for ${user.email}. Token (dev log only, 15m TTL): ${rawToken}`
      );
    }

    await recordAuditLog({
      actorId: user._id,
      action: 'AUTH_FORGOT_PASSWORD_REQUEST',
      targetType: 'User',
      targetId: user._id,
      details: { email: user.email },
      req,
    });

    return { generated: true };
  },

  resetPassword: async ({ token, newPassword, req }) => {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await userRepository.findByValidResetToken(hashedToken);

    if (!user) {
      throw new ApiError(400, 'Password reset token is invalid or has expired.');
    }

    if (!user.isActive) {
      throw new ApiError(403, 'Account is deactivated. Contact an administrator.');
    }

    user.password = newPassword;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    await notificationService.createNotification({
      recipientId: user._id,
      title: 'Password Reset Completed',
      message: 'Your PeopleHub password has been reset successfully.',
      type: 'account_updated',
    });

    await recordAuditLog({
      actorId: user._id,
      action: 'AUTH_PASSWORD_RESET',
      targetType: 'User',
      targetId: user._id,
      req,
    });

    return { email: user.email };
  },
};

export default authService;
