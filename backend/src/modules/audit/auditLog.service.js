import AuditLog from './auditLog.model.js';

/**
 * Records sensitive security and administrative operations.
 * Failures are logged without breaking primary business transactions.
 */
export const recordAuditLog = async ({
  actorId = null,
  action,
  targetType = null,
  targetId = null,
  details = {},
  req = null,
}) => {
  try {
    await AuditLog.create({
      requestId: req?.requestId || null,
      actorId,
      action,
      targetType,
      targetId,
      details,
      ipAddress: req?.ip || null,
      userAgent: req?.get?.('user-agent')?.slice(0, 256) || null,
    });
  } catch (error) {
    console.error('[AuditLog] Failed to record audit entry:', error.message);
  }
};
