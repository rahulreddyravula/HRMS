import jwt from 'jsonwebtoken';
import env from '../config/environment.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import User from '../modules/users/user.model.js';
import Employee from '../modules/employees/employee.model.js';
import RevokedToken from '../modules/auth/revokedToken.model.js';

export const extractBearerOrCookieToken = (req) => {
  let token = req.cookies?.[env.cookieName];
  if (!token && req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }
  return token || null;
};

/**
 * Verifies JWT signature, algorithm, issuer, audience, and server-side revocation status,
 * loads the user from MongoDB, ensures account and employment status are active, and binds
 * req.user, req.employee, and req.authToken from trusted database records.
 */
export const authenticate = asyncHandler(async (req, res, next) => {
  const token = extractBearerOrCookieToken(req);

  if (!token) {
    throw new ApiError(401, 'Authentication required. Please log in.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret, {
      algorithms: ['HS256'],
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
    });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Session expired. Please log in again.');
    }
    throw new ApiError(401, 'Invalid authentication token.');
  }

  if (!decoded.sub || !decoded.jti) {
    throw new ApiError(401, 'Malformed authentication token.');
  }

  const isRevoked = await RevokedToken.exists({ jti: decoded.jti });
  if (isRevoked) {
    throw new ApiError(401, 'Session has been revoked. Please log in again.');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'Account associated with this token no longer exists.');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account is deactivated. Contact an administrator.');
  }

  if (user.changedPasswordAfter(decoded.iat)) {
    throw new ApiError(401, 'Password was recently changed. Please log in again.');
  }

  const employee = await Employee.findOne({ userId: user._id })
    .select('_id employeeCode firstName lastName departmentId reportingManagerId employmentStatus')
    .lean();

  if (employee && ['inactive', 'terminated'].includes(employee.employmentStatus)) {
    throw new ApiError(403, 'Your employee record is inactive. Contact HR/Admin.');
  }

  req.user = user;
  req.employee = employee || null;
  req.authToken = {
    jti: decoded.jti,
    exp: decoded.exp,
  };
  next();
});

export default authenticate;
