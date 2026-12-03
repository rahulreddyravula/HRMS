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
