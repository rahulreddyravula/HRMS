import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInvoicePdf,
  buildPayslipPdf,
  buildSimplePdfBuffer,
} from '../src/utils/pdfGenerator.js';
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from '../src/utils/totp.js';
import {
  computeProgressiveAnnualTax,
  computeProRataFactor,
  countWorkingDaysInMonth,
} from '../src/modules/payroll/payroll.service.js';
import {
  evaluateShiftCheckIn,
  evaluateShiftStandardMinutes,
  haversineDistanceMeters,
} from '../src/modules/attendance/attendance.service.js';
import { classifyNineBox } from '../src/modules/performance/performance.service.js';
import {
  computeTaxSummary,
  parseBankCsvLines,
} from '../src/modules/finance/finance.service.js';
import { extractMentionTokens } from '../src/modules/collaboration/collaboration.service.js';
import { NOTIFICATION_TYPES } from '../src/modules/notifications/notification.model.js';
import {
  computeBurnoutScoreFromSignals,
  computeMultiMonthTrend,
  rankBackupCandidates,
  suggestRebalancePairs,
} from '../src/modules/radar/radar.service.js';
import crypto from 'node:crypto';
import {
  buildSamlAuthnRequestUrl,
  parseAndVerifySamlResponse,
  signOAuthState,
  verifyOAuthState,
} from '../src/modules/auth/sso.service.js';
import {
  buildS3ObjectKey,
  createPresignedS3Url,
} from '../src/utils/s3Signer.js';
import {
  encodeRespCommand,
  parseRespReply,
  redisManager,
} from '../src/utils/redisClient.js';
import { realtimeHub } from '../src/utils/realtimeHub.js';

test('PDF generator emits valid PDF 1.4 binary header & EOF', () => {
  const buf = buildSimplePdfBuffer({
    title: 'Test Document',
    subtitle: 'Subtitle line',
    lines: ['Line 1', '---', { text: 'Bold Line', bold: true }],
  });
  const text = buf.toString('utf8');
  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('%%EOF'));
  assert.ok(text.includes('Test Document'));
});

test('Payslip & Invoice PDF builders include key amounts', () => {
  const payslipBuf = buildPayslipPdf({
    month: 11,
    year: 2026,
    status: 'paid',
    currency: 'USD',
    workingDays: 22,
    presentDays: 21,
    leaveDays: 1,
    absentDays: 0,
    baseSalary: 5000,
    hra: 1000,
    allowances: 500,
    bonus: 0,
    grossPay: 6500,
    pfDeduction: 200,
    taxDeduction: 650,
    unpaidLeaveDeduction: 0,
    otherDeductions: 0,
    netPay: 5650,
    employeeId: { firstName: 'Elena', lastName: 'Park', employeeCode: 'EMP-001' },
  });
  assert.ok(payslipBuf.toString('utf8').includes('5650.00'));

  const invoiceBuf = buildInvoicePdf({
    invoiceNumber: 'INV-2026-0001',
    clientName: 'Acme Corp',
    status: 'paid',
    currency: 'USD',
    subtotal: 1000,
    taxRate: 10,
    taxAmount: 100,
    totalAmount: 1100,
    items: [{ description: 'Advisory', quantity: 1, unitPrice: 1000 }],
  });
  assert.ok(invoiceBuf.toString('utf8').includes('INV-2026-0001'));
  assert.ok(invoiceBuf.toString('utf8').includes('1100.00'));
});

test('TOTP Base32, code generation, verification, and otpauth URI', () => {
  const raw = Buffer.from('12345678901234567890');
  const encoded = base32Encode(raw);
  assert.deepEqual(base32Decode(encoded), raw);

  const secret = generateTotpSecret();
  assert.ok(secret.length >= 16);
  const now = 1700000000000;
  const code = generateTotpCode(secret, now);
  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotpCode(secret, code, 1, now), true);
  assert.equal(verifyTotpCode(secret, '000000', 0, now + 900000), false);

  const uri = buildOtpAuthUri({ email: 'alice@peoplehub.local', secret });
  assert.ok(uri.startsWith('otpauth://totp/'));
  assert.ok(uri.includes(secret));
});

test('Phase 1 statutory payroll progressive tax, holiday working days & pro-rata factor', () => {
  assert.equal(computeProgressiveAnnualTax(20000), 0);
  assert.equal(computeProgressiveAnnualTax(44000), 2000);
  assert.equal(computeProgressiveAnnualTax(80000), 7600);

  const holidays = new Set(['2026-11-26']);
  const fullMonth = countWorkingDaysInMonth(2026, 11, holidays, 1);
  assert.equal(fullMonth, 20);

  const fullFactor = computeProRataFactor({
    joiningDate: new Date('2025-05-01T00:00:00Z'),
    year: 2026,
    month: 11,
    holidayKeys: holidays,
  });
  assert.equal(fullFactor, 1);

  const midFactor = computeProRataFactor({
    joiningDate: new Date('2026-11-16T00:00:00Z'),
    year: 2026,
    month: 11,
    holidayKeys: holidays,
  });
  assert.ok(midFactor > 0 && midFactor < 1);
});

test('Phase 1 geofence haversine distance & shift timing evaluation', () => {
  const zeroDist = haversineDistanceMeters(37.7749, -122.4194, 37.7749, -122.4194);
  assert.equal(Math.round(zeroDist), 0);

  const farDist = haversineDistanceMeters(37.7749, -122.4194, 37.7849, -122.4194);
  assert.ok(farDist > 1000 && farDist < 1200);

  assert.equal(
    evaluateShiftStandardMinutes({ startTime: '09:00', endTime: '17:30' }),
    510
  );

  const onTime = evaluateShiftCheckIn(new Date('2026-11-16T09:10:00+05:30'), {
    startTime: '09:00',
    graceMinutes: 15,
  });
  assert.equal(onTime.status, 'present');
  assert.equal(onTime.lateMinutes, 0);
});

test('Phase 2 9-Box talent & succession classification', () => {
  assert.equal(classifyNineBox(3, 3), 'Top Talent / Star');
  assert.equal(classifyNineBox(3, 2), 'High Performer');
  assert.equal(classifyNineBox(2, 3), 'High Potential');
  assert.equal(classifyNineBox(1, 1), 'Underperformer');
});

test('Phase 3 bank CSV parser & automated tax summary calculation', () => {
  const csv = [
    'Date,Description,Amount,Reference',
    '2026-11-28,Northstar Invoice,30800,INV-2026-0001',
    '2026-11-29,AWS Cloud Bill,-1100,BILL-2026-0001',
  ].join('\n');

  const parsed = parseBankCsvLines(csv, 'USD');
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].direction, 'credit');
  assert.equal(parsed[0].amount, 30800);
  assert.equal(parsed[1].direction, 'debit');
  assert.equal(parsed[1].amount, 1100);

  const tax = computeTaxSummary({
    invoices: [
      { status: 'paid', taxAmount: 2800 },
      { status: 'cancelled', taxAmount: 500 },
    ],
    bills: [{ status: 'approved', taxAmount: 300 }],
    payslips: [{ status: 'paid', taxDeduction: 1200 }],
  });
  assert.equal(tax.outputTaxCollected, 2800);
  assert.equal(tax.inputTaxCredits, 300);
  assert.equal(tax.netIndirectTaxPayable, 2500);
  assert.equal(tax.payrollTaxWithheld, 1200);
  assert.equal(tax.totalTaxRemittanceDue, 3700);
});

test('Phase 4 @mention token extraction', () => {
  const tokens = extractMentionTokens(
    'Hey @Elena and @EMP-002 please review with @elena before EOD!'
  );
  assert.deepEqual(tokens.sort(), ['elena', 'emp-002']);
});

test('Phase 5 predictive burnout trend, attrition risk, backup matcher & rebalancer', () => {
  const burned = computeBurnoutScoreFromSignals({
    overtimeDays: 4,
    lateDays: 3,
    maxStreak: 8,
    recentLeaveCount: 0,
    unusedEarnedLeave: 16,
    urgentOrOverdueTasks: 2,
  });
  assert.equal(burned.score, 80);
  assert.equal(burned.riskLevel, 'critical');

  const risingTrend = computeMultiMonthTrend(
    [
      { monthKey: '2026-09', score: 25 },
      { monthKey: '2026-10', score: 45 },
      { monthKey: '2026-11', score: 65 },
      { monthKey: '2026-12', score: 80 },
    ],
    { unusedEarnedLeave: 16, urgentOrOverdueTasks: 3 }
  );
  assert.equal(risingTrend.trajectory, 'rising');
  assert.ok(risingTrend.projectedNextScore > 80);
  assert.ok(risingTrend.attritionRiskScore >= 55);

  const recoveringTrend = computeMultiMonthTrend([
    { monthKey: '2026-09', score: 70 },
    { monthKey: '2026-10', score: 50 },
    { monthKey: '2026-11', score: 35 },
    { monthKey: '2026-12', score: 20 },
  ]);
  assert.equal(recoveringTrend.trajectory, 'recovering');
  assert.ok(recoveringTrend.projectedNextScore < 20);

  const skillsByEmployee = new Map([
    ['absent-1', [{ skillName: 'React', proficiency: 5 }, { skillName: 'Node.js', proficiency: 4 }]],
    ['cand-strong', [{ skillName: 'React', proficiency: 5 }, { skillName: 'Node.js', proficiency: 4 }]],
    ['cand-weak', [{ skillName: 'Figma', proficiency: 3 }]],
    ['cand-away', [{ skillName: 'React', proficiency: 5 }]],
  ]);
  const shiftDay = { _id: 'shift-1', name: 'Day Shift', workDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'] };
  const shiftsByEmployee = new Map([
    ['absent-1', shiftDay],
    ['cand-strong', shiftDay],
    ['cand-weak', shiftDay],
  ]);
  const openTasksMap = new Map([
    ['cand-strong', 1],
    ['cand-weak', 4],
  ]);

  const backups = rankBackupCandidates({
    dateKey: '2026-12-07', // Monday
    departmentId: 'dept-eng',
    absentEmployees: [{ _id: 'absent-1' }],
    skillsByEmployee,
    shiftsByEmployee,
    openTaskCountByEmployee: openTasksMap,
    unavailableEmployeeIds: new Set(['absent-1', 'cand-away']),
    candidatePool: [
      { _id: 'cand-away', employeeCode: 'EMP-9', firstName: 'Away', lastName: 'User', departmentId: { _id: 'dept-eng', name: 'Engineering' } },
      { _id: 'cand-weak', employeeCode: 'EMP-2', firstName: 'Weak', lastName: 'Match', departmentId: { _id: 'dept-eng', name: 'Engineering' } },
      { _id: 'cand-strong', employeeCode: 'EMP-1', firstName: 'Strong', lastName: 'Match', departmentId: { _id: 'dept-eng', name: 'Engineering' } },
    ],
  });
  assert.equal(backups.length, 2);
  assert.equal(backups[0].employeeCode, 'EMP-1');
  assert.deepEqual(backups[0].matchedSkills, ['React', 'Node.js']);
  assert.ok(backups[0].matchScore > backups[1].matchScore);

  const suggestions = suggestRebalancePairs(
    [
      {
        employee: { _id: 'emp-heavy', employeeCode: 'EMP-1', firstName: 'Elena', lastName: 'Park', departmentId: 'dept-eng' },
        score: 82,
        metrics: { openTaskCount: 4 },
      },
      {
        employee: { _id: 'emp-light', employeeCode: 'EMP-2', firstName: 'Marcus', lastName: 'Reed', departmentId: 'dept-eng' },
        score: 20,
        metrics: { openTaskCount: 1 },
      },
    ],
    [
      { _id: 'task-1', title: 'Fix Auth', priority: 'urgent', status: 'in_progress', assigneeId: 'emp-heavy', dueDate: new Date('2026-11-30') },
    ],
    new Date('2026-12-01')
  );
  const pair = suggestions.get('emp-heavy');
  assert.ok(pair);
  assert.equal(pair.rebalanceableTasks[0]._id, 'task-1');
  assert.equal(pair.recommendedAssignees[0].employeeId, 'emp-light');
});

test('Phase 6 enterprise SSO state, SAML XML signature verification, AWS SigV4 URLs & Redis RESP2', () => {
  // 1. Signed OAuth2 state integrity
  const secret = 'test_enterprise_sso_hmac_secret_64_characters_long_for_unit_test';
  const state = signOAuthState({ provider: 'google' }, secret);
  const parsedState = verifyOAuthState(state, secret);
  assert.equal(parsedState.provider, 'google');
  assert.equal(verifyOAuthState(`${state}tamper`, secret), null);

  // 2. SAML AuthnRequest URL + XML RSA-SHA256 Assertion Verification
  const samlUrl = buildSamlAuthnRequestUrl({
    entryPoint: 'https://idp.example.com/sso/saml',
    issuer: 'peoplehub-sp',
    acsUrl: 'http://localhost:5000/api/v1/auth/sso/saml/acs',
    state,
  });
  assert.ok(samlUrl.startsWith('https://idp.example.com/sso/saml?'));
  assert.ok(samlUrl.includes('SAMLRequest='));

  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const signedInfo = '<ds:SignedInfo><ds:CanonicalizationMethod/></ds:SignedInfo>';
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(signedInfo);
  signer.end();
  const signatureB64 = signer.sign(privateKey, 'base64');
  const samlXml = `<samlp:Response><saml:Issuer>https://idp.example.com</saml:Issuer><samlp:Status><samlp:StatusCode Value="urn:oasis:names:tc:SAML:2.0:status:Success"/></samlp:Status><saml:Assertion><ds:Signature>${signedInfo}<ds:SignatureValue>${signatureB64}</ds:SignatureValue></ds:Signature><saml:Subject><saml:NameID>elena.park@peoplehub.local</saml:NameID></saml:Subject></saml:Assertion></samlp:Response>`;
  const samlParsed = parseAndVerifySamlResponse(
    Buffer.from(samlXml, 'utf8').toString('base64'),
    publicKey
  );
  assert.equal(samlParsed.email, 'elena.park@peoplehub.local');

  // 3. AWS SigV4 Pre-signed S3 URLs (Cloudflare R2 / MinIO path-style)
  const key = buildS3ObjectKey({ category: 'contract', userId: 'u1', fileName: 'NDA File.pdf' });
  assert.ok(key.startsWith('peoplehub/contract/u1/'));
  assert.ok(key.endsWith('NDA_File.pdf'));

  const presigned = createPresignedS3Url({
    method: 'PUT',
    bucket: 'peoplehub-docs',
    region: 'us-east-1',
    endpoint: 'http://minio:9000',
    accessKeyId: 'AKIAEXAMPLE',
    secretAccessKey: 'SECRETEXAMPLE',
    forcePathStyle: true,
    objectKey: key,
    expiresSeconds: 300,
    nowDate: new Date('2026-12-01T00:00:00Z'),
  });
  assert.ok(presigned.includes('X-Amz-Algorithm=AWS4-HMAC-SHA256'));
  assert.ok(presigned.includes('X-Amz-Signature='));
  assert.ok(presigned.startsWith('http://minio:9000/peoplehub-docs/'));

  // 4. Redis RESP2 command encoder & reply parser
  const cmdBuf = encodeRespCommand(['INCR', 'peoplehub:api:127.0.0.1']);
  assert.equal(
    cmdBuf.toString('utf8'),
    '*2\r\n$4\r\nINCR\r\n$23\r\npeoplehub:api:127.0.0.1\r\n'
  );
  const intReply = parseRespReply(Buffer.from(':42\r\n', 'utf8'));
  assert.equal(intReply.value, 42);
  const arrReply = parseRespReply(
    Buffer.from('*3\r\n$7\r\nmessage\r\n$12\r\npeoplehub:ws\r\n$2\r\nhi\r\n', 'utf8')
  );
  assert.deepEqual(arrReply.value, ['message', 'peoplehub:ws', 'hi']);
});

test('redisManager caches JSON values, remembers computations, invalidates prefixes, and tracks revoked JWTs', async () => {
  await redisManager.cacheInvalidatePrefix('testmod:');

  await redisManager.cacheSetJson('testmod:item1', { count: 42 }, 30);
  const cached = await redisManager.cacheGetJson('testmod:item1');
  assert.deepEqual(cached, { count: 42 });

  let fetcherCalls = 0;
  const first = await redisManager.cacheRemember('testmod:computed', 30, async () => {
    fetcherCalls += 1;
    return { status: 'fresh', run: fetcherCalls };
  });
  const second = await redisManager.cacheRemember('testmod:computed', 30, async () => {
    fetcherCalls += 1;
    return { status: 'stale', run: fetcherCalls };
  });
  assert.equal(fetcherCalls, 1);
  assert.deepEqual(first, { status: 'fresh', run: 1 });
  assert.deepEqual(second, { status: 'fresh', run: 1 });

  await redisManager.cacheInvalidatePrefix('testmod:');
  assert.equal(await redisManager.cacheGetJson('testmod:item1'), null);
  assert.equal(await redisManager.cacheGetJson('testmod:computed'), null);

  const jti = `test-jti-${Date.now()}`;
  assert.equal(await redisManager.isTokenRevokedFast(jti), false);
  assert.equal(await redisManager.setRevokedTokenFlag(jti, 60), true);
  assert.equal(await redisManager.isTokenRevokedFast(jti), true);

  const metrics = redisManager.getMetrics();
  assert.equal(typeof metrics.connected, 'boolean');
  assert.ok(['redis', 'memory_fallback'].includes(metrics.mode));
  assert.ok(metrics.cacheHits >= 2);
  assert.ok(metrics.cacheMisses >= 1);
});

test('realtimeHub keeps presence count minimal globally and strips details from domain:update', () => {
  const sentFrames = [];
  const fakeClient = {
    userId: 'user-1',
    presenceSubscribed: false,
    socket: {
      destroyed: false,
      write: (buf) => {
        const len = buf[1] & 0x7f;
        const headerLen = len === 126 ? 4 : 2;
        sentFrames.push(JSON.parse(buf.subarray(headerLen).toString('utf8')));
      },
    },
  };

  realtimeHub.clients.add(fakeClient);
  try {
    realtimeHub.broadcastPresence();
    realtimeHub.emitDomainUpdate('leaves', { action: 'approved', employeeId: 'secret-emp-1' });

    assert.deepEqual(sentFrames[0], { type: 'presence', onlineCount: 1 });
    assert.equal('onlineUserIds' in sentFrames[0], false);

    assert.equal(sentFrames[1].type, 'domain:update');
    assert.equal(sentFrames[1].module, 'leaves');
    assert.equal('employeeId' in sentFrames[1], false);
    assert.equal('action' in sentFrames[1], false);
    assert.ok(sentFrames[1].timestamp);
  } finally {
    realtimeHub.clients.delete(fakeClient);
  }
});

test('Notification types include direct_message and channel_message, and emitNotification targets only recipients', () => {
  assert.ok(NOTIFICATION_TYPES.includes('direct_message'));
  assert.ok(NOTIFICATION_TYPES.includes('channel_message'));

  const user1Frames = [];
  const user2Frames = [];
  const mkClient = (userId, frames) => ({
    userId,
    socket: {
      destroyed: false,
      write: (buf) => {
        const len = buf[1] & 0x7f;
        const headerLen = len === 126 ? 4 : 2;
        frames.push(JSON.parse(buf.subarray(headerLen).toString('utf8')));
      },
    },
  });

  const c1 = mkClient('user-dm-1', user1Frames);
  const c2 = mkClient('user-dm-2', user2Frames);
  realtimeHub.clients.add(c1);
  realtimeHub.clients.add(c2);

  try {
    realtimeHub.emitNotification('user-dm-2', {
      title: 'New message from Alice',
      message: 'Hello there',
      type: 'direct_message',
      metadata: { senderId: 'user-dm-1' },
    });

    assert.equal(user1Frames.length, 0);
    assert.equal(user2Frames.length, 1);
    assert.equal(user2Frames[0].type, 'notification:new');
    assert.equal(user2Frames[0].notification.type, 'direct_message');
    assert.equal(user2Frames[0].notification.metadata.senderId, 'user-dm-1');
  } finally {
    realtimeHub.clients.delete(c1);
    realtimeHub.clients.delete(c2);
  }
});
