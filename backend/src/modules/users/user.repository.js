import User from './user.model.js';
import { withSessionOption } from '../../utils/transaction.js';

export const userRepository = {
  create: async (data, session = null) => {
    const [user] = await User.create([data], withSessionOption(session));
    return user;
  },

  findById: async (id, { includeSecrets = false, session = null } = {}) => {
    const query = User.findById(id, null, withSessionOption(session));
    if (includeSecrets) {
      query.select('+password +failedLoginAttempts +lockUntil');
    }
    return query;
  },

  findByEmail: async (email, { includeSecrets = false, session = null } = {}) => {
    const query = User.findOne(
      { email: String(email).trim().toLowerCase() },
      null,
      withSessionOption(session)
    );
    if (includeSecrets) {
      query.select('+password +failedLoginAttempts +lockUntil');
    }
    return query;
  },

  findByValidResetToken: async (hashedToken) => {
    return User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    }).select('+password +passwordResetToken +passwordResetExpires');
  },

  findActiveByRoles: async (roles) => {
    return User.find({ role: { $in: roles }, isActive: true }).select('_id email role');
  },

  findActiveEmailsByIds: async (ids) => {
    const users = await User.find({ _id: { $in: ids }, isActive: true })
      .select('email')
      .lean();
    return users.map((u) => u.email).filter(Boolean);
  },

  findPaginated: async ({ filter = {}, sort = { createdAt: -1 }, page = 1, limit = 10 }) => {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      User.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    return { items, total };
  },

  updateById: async (id, updateData, session = null) => {
    return User.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
      ...withSessionOption(session),
    });
  },
};

export default userRepository;
