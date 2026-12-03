import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canConductReviews,
  canManageFinance,
  canManagePayroll,
  canSendWellnessNudge,
  getDefaultDashboardPath,
} from '../src/utils/permissions.js';
import {
  formatFullName,
  formatStatusLabel,
  formatWorkingMinutes,
  getInitials,
} from '../src/utils/formatters.js';
import { calculateInclusiveDays } from '../src/utils/dateUtils.js';
import {
  CHAT_NOTIFICATION_TYPES,
  getWebNotificationPermission,
  resolveNotificationTargetPath,
} from '../src/utils/webNotifications.js';

test('Role permissions resolve accurately across modules', () => {
  assert.equal(canManagePayroll('admin'), true);
  assert.equal(canManagePayroll('hr'), true);
  assert.equal(canManagePayroll('employee'), false);

  assert.equal(canManageFinance('hr'), true);
  assert.equal(canManageFinance('manager'), false);

  assert.equal(canConductReviews('manager'), true);
  assert.equal(canSendWellnessNudge('manager'), true);
  assert.equal(canSendWellnessNudge('employee'), false);

  assert.equal(getDefaultDashboardPath('admin'), '/dashboard/admin');
  assert.equal(getDefaultDashboardPath('employee'), '/dashboard/employee');
});

test('Formatters & date helpers behave deterministically', () => {
  assert.equal(formatWorkingMinutes(135), '2h 15m');
  assert.equal(formatFullName({ firstName: 'Elena', lastName: 'Park' }), 'Elena Park');
  assert.equal(getInitials({ firstName: 'Elena', lastName: 'Park' }), 'EP');
  assert.equal(formatStatusLabel('in_progress'), 'In Progress');
  assert.equal(calculateInclusiveDays('2026-11-10', '2026-11-12'), 3);
});

test('Chat notification routing and web notification helpers resolve safely', () => {
  assert.equal(getWebNotificationPermission(), 'unsupported');
  assert.equal(CHAT_NOTIFICATION_TYPES.has('direct_message'), true);
  assert.equal(CHAT_NOTIFICATION_TYPES.has('channel_message'), true);

  assert.equal(
    resolveNotificationTargetPath({
      type: 'direct_message',
      metadata: { senderId: 'user-123' },
    }),
    '/workspace?tab=dm&peer=user-123'
  );
  assert.equal(
    resolveNotificationTargetPath({
      type: 'channel_message',
      metadata: { channelId: 'chan-456' },
    }),
    '/workspace?tab=channels&channel=chan-456'
  );
  assert.equal(resolveNotificationTargetPath({ type: 'leave_approved' }), '/notifications');
});
