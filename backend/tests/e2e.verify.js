import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import env from '../src/config/environment.js';
import User from '../src/modules/users/user.model.js';
import Employee from '../src/modules/employees/employee.model.js';
import Department from '../src/modules/departments/department.model.js';
import Attendance from '../src/modules/attendance/attendance.model.js';
import Leave from '../src/modules/leaves/leave.model.js';
import Notification from '../src/modules/notifications/notification.model.js';
import AuditLog from '../src/modules/audit/auditLog.model.js';
import RevokedToken from '../src/modules/auth/revokedToken.model.js';
import SalaryStructure from '../src/modules/payroll/salaryStructure.model.js';
import Payslip from '../src/modules/payroll/payslip.model.js';
import Goal from '../src/modules/performance/goal.model.js';
import PerformanceReview from '../src/modules/performance/performanceReview.model.js';
import Budget from '../src/modules/finance/budget.model.js';
import Expense from '../src/modules/finance/expense.model.js';
import Invoice from '../src/modules/finance/invoice.model.js';
import Channel from '../src/modules/collaboration/channel.model.js';
import Message from '../src/modules/collaboration/message.model.js';
import Task from '../src/modules/collaboration/task.model.js';

const createClient = (baseUrl) => {
  let cookieHeader = '';

  const request = async (method, path, body = null, extraHeaders = {}) => {
    const headers = { 'Content-Type': 'application/json', ...extraHeaders };
    if (cookieHeader && !headers.Cookie) {
      headers.Cookie = cookieHeader;
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    const setCookie = res.headers.getSetCookie?.() || [];
    for (const raw of setCookie) {
      const pair = raw.split(';')[0];
      if (pair.startsWith(`${env.cookieName}=`)) {
        const val = pair.slice(env.cookieName.length + 1);
        cookieHeader = val ? pair : '';
      }
    }

    const json = await res.json();
    return {
      status: res.status,
      json,
      setCookie,
      headers: res.headers,
      getCookieHeader: () => cookieHeader,
    };
  };

  return {
    get: (path, extraHeaders) => request('GET', path, null, extraHeaders),
    post: (path, body, extraHeaders) => request('POST', path, body, extraHeaders),
    patch: (path, body, extraHeaders) => request('PATCH', path, body, extraHeaders),
    delete: (path, extraHeaders) => request('DELETE', path, null, extraHeaders),
    getCookieHeader: () => cookieHeader,
  };
};

const runTests = async () => {
  await connectDatabase();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const createdUserIds = [];
  const createdEmployeeIds = [];
  const createdDeptIds = [];

  try {
    console.log(`[E2E] Running PeopleHub API & Security verification suite on ${baseUrl}`);

    const anon = createClient(baseUrl);
    const admin = createClient(baseUrl);
    const hr = createClient(baseUrl);
    const manager = createClient(baseUrl);
    const employee = createClient(baseUrl);

    // 1. Health & Security Headers check
    const health = await anon.get('/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.success, true);
    assert.equal(health.json.data.database, 'connected');
    assert.ok(health.headers.get('x-request-id'));
    assert.equal(health.headers.get('x-powered-by'), null);
    assert.equal(health.headers.get('x-frame-options'), 'DENY');
    console.log('✓ Health & security headers verified');

    // 2. Unauthorized access & forged token rejection
    const unauth = await anon.get('/employees');
    assert.equal(unauth.status, 401);
    const forgedJwt = await anon.get('/auth/me', {
      Authorization: 'Bearer eyJhbGciOiJub25lIn0.eyJzdWIiOiIxMjMifQ.',
    });
    assert.equal(forgedJwt.status, 401);
    console.log('✓ Unauthorized & forged JWT access rejected (401)');

    // 3. NoSQL injection, HPP, CSRF origin, and Content-Type guards
    const nosqlLogin = await anon.post('/auth/login', {
      email: { $ne: null },
      password: 'Password#123',
    });
    assert.equal(nosqlLogin.status, 400);

    const hppCheck = await anon.get('/employees?role=employee&role=admin');
    assert.equal(hppCheck.status, 400);

    const csrfOriginCheck = await anon.post(
      '/auth/login',
      { email: env.seedAdmin.email, password: env.seedAdmin.password },
      { Origin: 'https://malicious-site.example' }
    );
    assert.equal(csrfOriginCheck.status, 403);

    const secFetchCrossSite = await anon.post(
      '/auth/login',
      { email: env.seedAdmin.email, password: env.seedAdmin.password },
      { 'Sec-Fetch-Site': 'cross-site' }
    );
    assert.equal(secFetchCrossSite.status, 403);
    console.log('✓ NoSQL injection, HPP, and CSRF/CORS origin guards verified');

    // 4. Incorrect credentials
    const badLogin = await anon.post('/auth/login', {
      email: env.seedAdmin.email,
      password: 'WrongPassword123!',
    });
    assert.equal(badLogin.status, 401);
    console.log('✓ Incorrect credentials rejected (401)');

    // 5. Admin login + HttpOnly cookie + no-store header check
    const adminLogin = await admin.post('/auth/login', {
      email: env.seedAdmin.email,
      password: env.seedAdmin.password,
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.json.data.user.role, 'admin');
    assert.equal(adminLogin.json.data.user.password, undefined);
    assert.ok(adminLogin.setCookie.some((c) => c.includes('HttpOnly')));
    assert.ok(adminLogin.headers.get('cache-control')?.includes('no-store'));
    console.log('✓ Admin login, HttpOnly cookie & Cache-Control: no-store verified');

    // 6. Get current user
    const me = await admin.get('/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.json.data.user.email, env.seedAdmin.email);

    // 7. Department CRUD
    const uniqueSuffix = Date.now();
    const deptName = `E2E Engineering ${uniqueSuffix}`;
    const createDept = await admin.post('/departments', {
      name: deptName,
      description: 'Verification Engineering Dept',
    });
    assert.equal(createDept.status, 201);
    const deptId = createDept.json.data.department._id;
    createdDeptIds.push(deptId);

    const dupDept = await admin.post('/departments', {
      name: `  ${deptName.toLowerCase()}  `,
    });
    assert.equal(dupDept.status, 409);

    const patchDept = await admin.patch(`/departments/${deptId}`, {
      description: 'Updated Engineering Dept',
    });
    assert.equal(patchDept.status, 200);
    console.log('✓ Department CRUD & duplicate prevention verified');

    // 8. Weak password & Mass Assignment protection
    const weakPwdEmp = await admin.post('/employees', {
      email: `weak.${uniqueSuffix}@peoplehub.local`,
      password: 'weakpassword',
      role: 'employee',
      firstName: 'Weak',
      lastName: 'Pass',
      departmentId: deptId,
      designation: 'Tester',
      joiningDate: '2026-01-10',
    });
    assert.equal(weakPwdEmp.status, 400);

    // 9. Create HR, Manager, and Employee accounts
    const hrEmail = `hr.e2e.${uniqueSuffix}@peoplehub.local`;
    const mgrEmail = `mgr.e2e.${uniqueSuffix}@peoplehub.local`;
    const empEmail = `emp.e2e.${uniqueSuffix}@peoplehub.local`;

    const createHr = await admin.post('/employees', {
      email: hrEmail,
      password: 'Password#123',
      role: 'hr',
      firstName: 'Hannah',
      lastName: 'Reed',
      departmentId: deptId,
      designation: 'HR Manager',
      joiningDate: '2026-01-10',
    });
    assert.equal(createHr.status, 201);
    const hrEmpId = createHr.json.data.employee._id;
    createdUserIds.push(createHr.json.data.employee.userId._id);
    createdEmployeeIds.push(hrEmpId);

    const createMgr = await admin.post('/employees', {
      email: mgrEmail,
      password: 'Password#123',
      role: 'manager',
      firstName: 'Marcus',
      lastName: 'Vance',
      departmentId: deptId,
      designation: 'Engineering Manager',
      joiningDate: '2026-01-12',
    });
    assert.equal(createMgr.status, 201);
    const mgrEmpId = createMgr.json.data.employee._id;
    createdUserIds.push(createMgr.json.data.employee.userId._id);
    createdEmployeeIds.push(mgrEmpId);

    await admin.patch(`/departments/${deptId}/head`, { departmentHead: mgrEmpId });

    const manualCode = `CUSTOM-${String(uniqueSuffix).slice(-4)}`;
    const createEmp = await admin.post('/employees', {
      employeeCode: manualCode,
      email: empEmail,
      password: 'Password#123',
      role: 'employee',
      firstName: 'Elena',
      lastName: 'Park',
      phone: '+91-9988776655',
      departmentId: deptId,
      designation: 'Software Engineer',
      reportingManagerId: mgrEmpId,
      joiningDate: '2026-02-01',
    });
    assert.equal(createEmp.status, 201);
    assert.equal(createEmp.json.data.employee.employeeCode, manualCode);
    const empId = createEmp.json.data.employee._id;
    const empUserId = createEmp.json.data.employee.userId._id;
    createdUserIds.push(empUserId);
    createdEmployeeIds.push(empId);

    // Duplicate employee code rejected
    const dupCodeEmp = await admin.post('/employees', {
      employeeCode: manualCode,
      email: `dupcode.${uniqueSuffix}@peoplehub.local`,
      password: 'Password#123',
      role: 'employee',
      firstName: 'Dup',
      lastName: 'Code',
      departmentId: deptId,
      designation: 'QA',
      joiningDate: '2026-02-01',
    });
    assert.equal(dupCodeEmp.status, 409);

    // Mass-assignment attempt on employee update
    const massAssignEmp = await admin.patch(`/employees/${empId}`, {
      designation: 'Senior Engineer',
      role: 'admin',
    });
    assert.equal(massAssignEmp.status, 400);

    // Duplicate email
    const dupEmp = await admin.post('/employees', {
      email: empEmail,
      password: 'Password#123',
      role: 'employee',
      firstName: 'Dup',
      lastName: 'Email',
      departmentId: deptId,
      designation: 'QA',
      joiningDate: '2026-02-01',
    });
    assert.equal(dupEmp.status, 409);
    console.log('✓ Employee CRUD, password policy, mass-assignment block & duplicate email check verified');

    // 10. Role logins & RBAC restrictions
    assert.equal((await hr.post('/auth/login', { email: hrEmail, password: 'Password#123' })).status, 200);
    assert.equal((await manager.post('/auth/login', { email: mgrEmail, password: 'Password#123' })).status, 200);
    assert.equal((await employee.post('/auth/login', { email: empEmail, password: 'Password#123' })).status, 200);

    assert.equal((await employee.get('/employees')).status, 403);
    assert.equal((await employee.get(`/employees/${mgrEmpId}`)).status, 403);
    assert.equal((await employee.get(`/employees/${empId}`)).status, 200);
    assert.equal((await employee.get('/dashboard/admin')).status, 403);
    assert.equal((await hr.get('/audit-logs')).status, 403);
    assert.equal((await admin.get('/audit-logs')).status, 200);
    // HR cannot modify or deactivate an admin employee
    const adminEmpId = adminLogin.json.data.employee._id;
    assert.equal((await hr.patch(`/employees/${adminEmpId}`, { designation: 'Hacked' })).status, 403);
    assert.equal((await hr.delete(`/employees/${adminEmpId}`)).status, 403);
    console.log('✓ RBAC, HR-admin protection & Admin-only audit-log restrictions verified');

    // 11. Attendance workflow
    const checkIn = await employee.post('/attendance/check-in', { notes: 'E2E check-in' });
    assert.equal(checkIn.status, 201);
    const attendanceId = checkIn.json.data.attendance._id;
    assert.equal((await employee.post('/attendance/check-in', {})).status, 409);

    await new Promise((r) => setTimeout(r, 25));
    const checkOut = await employee.patch('/attendance/check-out', { notes: 'E2E check-out' });
    assert.equal(checkOut.status, 200);
    assert.equal((await hr.patch(`/attendance/${attendanceId}`, { status: 'present' })).status, 200);
    console.log('✓ Attendance workflow verified');

    // 12. Leave workflow + mass-assignment guard
    const massAssignLeave = await employee.post('/leaves', {
      leaveType: 'Casual Leave',
      startDateKey: '2026-12-15',
      endDateKey: '2026-12-16',
      reason: 'Tampering check',
      status: 'approved',
      balanceDeducted: true,
    });
    assert.equal(massAssignLeave.status, 400);

    const invalidLeave = await employee.post('/leaves', {
      leaveType: 'Casual Leave',
      startDateKey: '2026-12-20',
      endDateKey: '2026-12-18',
      reason: 'Invalid range',
    });
    assert.equal(invalidLeave.status, 400);

    const applyLeave = await employee.post('/leaves', {
      leaveType: 'Casual Leave',
      startDateKey: '2026-12-15',
      endDateKey: '2026-12-16',
      reason: 'Family event',
    });
    assert.equal(applyLeave.status, 201);
    const leaveId1 = applyLeave.json.data.leave._id;

    assert.equal((await employee.patch(`/leaves/${leaveId1}/approve`, {})).status, 403);
    assert.equal((await manager.patch(`/leaves/${leaveId1}/approve`, { reviewComment: 'OK' })).status, 200);
    assert.equal((await manager.patch(`/leaves/${leaveId1}/approve`, {})).status, 409);
    assert.equal((await employee.get(`/employees/${empId}`)).json.data.employee.leaveBalance.casual, 10);

    assert.equal((await employee.patch(`/leaves/${leaveId1}/cancel`)).status, 200);
    assert.equal((await employee.get(`/employees/${empId}`)).json.data.employee.leaveBalance.casual, 12);

    const applyLeave2 = await employee.post('/leaves', {
      leaveType: 'Sick Leave',
      startDateKey: '2026-12-22',
      endDateKey: '2026-12-22',
      reason: 'Medical checkup',
    });
    assert.equal(applyLeave2.status, 201);
    assert.equal(
      (await manager.patch(`/leaves/${applyLeave2.json.data.leave._id}/reject`, { reviewComment: 'Busy day' })).status,
      200
    );
    console.log('✓ Leave workflow, mass-assignment block & balance logic verified');

    // 13. Dashboards, Reports & Notifications
    assert.equal((await admin.get('/dashboard/admin')).status, 200);
    assert.equal((await hr.get('/dashboard/hr')).status, 200);
    assert.equal((await manager.get('/dashboard/manager')).status, 200);
    assert.equal((await employee.get('/dashboard/employee')).status, 200);
    assert.equal((await hr.get('/reports/attendance')).status, 200);
    assert.equal((await hr.get('/reports/employees')).status, 200);
    assert.equal((await hr.get('/reports/leaves')).status, 200);

    const notifs = await employee.get('/notifications');
    assert.equal(notifs.status, 200);
    assert.ok(notifs.json.data.notifications.length >= 3);
    assert.equal((await employee.patch(`/notifications/${notifs.json.data.notifications[0]._id}/read`)).status, 200);
    console.log('✓ Dashboards, reports & notifications verified');

    const createdGoalIds = [];
    const createdReviewIds = [];
    const createdBudgetIds = [];
    const createdExpenseIds = [];
    const createdInvoiceIds = [];
    const createdChannelIds = [];
    const createdTaskIds = [];

    // 13b. Payroll module (Salary structure, payroll run, employee payslip, paid status)
    const upsertStruct = await hr.put(`/payroll/structures/${empId}`, {
      baseSalary: 6000,
      hra: 1200,
      allowances: 800,
      pfDeduction: 300,
      taxRate: 10,
      currency: 'USD',
    });
    assert.equal(upsertStruct.status, 200);
    assert.equal((await employee.get('/payroll/structures')).status, 403);

    const payrollRun = await hr.post('/payroll/run', {
      month: 11,
      year: 2026,
      employeeId: empId,
      bonus: 500,
    });
    assert.equal(payrollRun.status, 201);
    assert.equal(payrollRun.json.data.count, 1);

    const myPayslips = await employee.get('/payroll/payslips/my');
    assert.equal(myPayslips.status, 200);
    assert.ok(myPayslips.json.data.payslips.length >= 1);
    const payslipId = myPayslips.json.data.payslips[0]._id;
    assert.equal(
      (await hr.patch(`/payroll/payslips/${payslipId}/status`, { status: 'paid' })).status,
      200
    );
    console.log('✓ Payroll structures, monthly run & payslip payout verified');

    // 13c. Organization Chart & Performance (OKRs & Reviews)
    const orgChart = await employee.get('/performance/org-chart');
    assert.equal(orgChart.status, 200);
    assert.ok(Array.isArray(orgChart.json.data.hierarchy));

    const createGoalRes = await employee.post('/performance/goals', {
      title: 'Ship API security tests',
      category: 'quality',
      period: 'Q4 2026',
      targetValue: 100,
      currentValue: 50,
      unit: '%',
    });
    assert.equal(createGoalRes.status, 201);
    const goalId = createGoalRes.json.data.goal._id;
    createdGoalIds.push(goalId);
    assert.equal(
      (await employee.patch(`/performance/goals/${goalId}`, { currentValue: 100 })).json.data.goal
        .progressPct,
      100
    );

    const createReviewRes = await manager.post('/performance/reviews', {
      employeeId: empId,
      period: 'Q4 2026',
      managerRating: 4.5,
      finalRating: 4.5,
      strengths: 'Strong ownership',
      status: 'finalized',
    });
    assert.equal(createReviewRes.status, 201);
    createdReviewIds.push(createReviewRes.json.data.review._id);
    console.log('✓ Org chart, goals & performance reviews verified');

    // 13d. Accounting & Finance (Budgets, Expenses, Invoices, Financial Summary)
    const budgetRes = await admin.put('/finance/budgets', {
      departmentId: deptId,
      fiscalYear: 2026,
      quarter: 'ANNUAL',
      allocatedAmount: 50000,
    });
    assert.equal(budgetRes.status, 200);
    createdBudgetIds.push(budgetRes.json.data.budget._id);

    const expenseRes = await employee.post('/finance/expenses', {
      title: 'Cloud Test Environment',
      category: 'software',
      amount: 250,
      expenseDate: '2026-11-15',
    });
    assert.equal(expenseRes.status, 201);
    const expenseId = expenseRes.json.data.expense._id;
    createdExpenseIds.push(expenseId);
    assert.equal(
      (await manager.patch(`/finance/expenses/${expenseId}/status`, { status: 'approved' })).status,
      200
    );

    const invoiceRes = await admin.post('/finance/invoices', {
      clientName: 'Acme Corp',
      issueDate: '2026-11-01',
      dueDate: '2026-11-30',
      taxRate: 10,
      items: [{ description: 'Platform Consulting', quantity: 1, unitPrice: 5000 }],
    });
    assert.equal(invoiceRes.status, 201);
    const invoiceId = invoiceRes.json.data.invoice._id;
    createdInvoiceIds.push(invoiceId);
    assert.equal((await admin.patch(`/finance/invoices/${invoiceId}/status`, { status: 'paid' })).status, 200);

    const finSummary = await admin.get('/finance/summary?fiscalYear=2026');
    assert.equal(finSummary.status, 200);
    assert.ok(finSummary.json.data.kpis.totalCollected >= 5500);
    console.log('✓ Accounting & Finance (budgets, expenses, invoices, summary) verified');

    // 13e. Business Communication & Task Coordination
    const channelRes = await manager.post('/collaboration/channels', {
      name: `sprint-${String(uniqueSuffix).slice(-4)}`,
      type: 'project',
    });
    assert.equal(channelRes.status, 201);
    const channelId = channelRes.json.data.channel._id;
    createdChannelIds.push(channelId);

    const msgRes = await employee.post(`/collaboration/channels/${channelId}/messages`, {
      content: 'Ready for sprint review!',
    });
    assert.equal(msgRes.status, 201);

    const taskRes = await manager.post('/collaboration/tasks', {
      title: 'Verify release checklist',
      assigneeId: empId,
      priority: 'high',
      channelId,
    });
    assert.equal(taskRes.status, 201);
    const taskId = taskRes.json.data.task._id;
    createdTaskIds.push(taskId);
    assert.equal((await employee.patch(`/collaboration/tasks/${taskId}`, { status: 'done' })).status, 200);
    console.log('✓ Business communication channels, messages & tasks verified');

    // 13f. Workforce Burnout & Leave-Conflict Radar
    const radarRes = await manager.get('/radar?windowDays=30&lookaheadDays=30');
    assert.equal(radarRes.status, 200);
    assert.ok(Array.isArray(radarRes.json.data.employeeRisks));
    assert.ok(Array.isArray(radarRes.json.data.leaveConflicts));

    const nudgeRes = await manager.post(`/radar/nudge/${empId}`, {
      message: 'Great work lately — remember to take time to recharge.',
    });
    assert.equal(nudgeRes.status, 200);
    console.log('✓ Workforce Burnout & Leave-Conflict Radar verified');

    // 14. Password flows (zero reset-token leakage in HTTP response) + JWT revocation on logout
    const chPwd = await employee.post('/auth/change-password', {
      currentPassword: 'Password#123',
      newPassword: 'Password#456',
    });
    assert.equal(chPwd.status, 200);

    const forgot = await anon.post('/auth/forgot-password', { email: empEmail });
    assert.equal(forgot.status, 200);
    assert.equal(forgot.json.data.resetToken, undefined);

    const empUserDoc = await User.findById(empUserId);
    const testResetToken = empUserDoc.createPasswordResetToken();
    await empUserDoc.save({ validateBeforeSave: false });

    const reset = await anon.post('/auth/reset-password', {
      token: testResetToken,
      newPassword: 'Password#789',
    });
    assert.equal(reset.status, 200);

    // Permanent delete blocked & soft deactivation
    assert.equal((await admin.delete(`/employees/${empId}?permanent=true`)).status, 409);
    assert.equal((await admin.delete(`/employees/${empId}`)).status, 200);
    assert.equal((await anon.post('/auth/login', { email: empEmail, password: 'Password#789' })).status, 403);

    // Deactivate remaining test employees and dept
    assert.equal((await admin.delete(`/employees/${hrEmpId}`)).status, 200);
    assert.equal((await admin.delete(`/employees/${mgrEmpId}`)).status, 200);
    assert.equal((await admin.delete(`/departments/${deptId}`)).status, 200);

    // Logout & verify captured token is revoked server-side!
    const capturedAdminCookie = admin.getCookieHeader();
    assert.ok(capturedAdminCookie);
    assert.equal((await admin.post('/auth/logout')).status, 200);
    const replayAfterLogout = await anon.get('/auth/me', { Cookie: capturedAdminCookie });
    assert.equal(replayAfterLogout.status, 401);
    console.log('✓ Zero-leakage password reset, deactivation & server-side JWT revocation on logout verified');

    console.log('\nALL E2E & SECURITY VERIFICATION CHECKS PASSED!');
  } finally {
    await SalaryStructure.deleteMany({ employeeId: { $in: createdEmployeeIds } });
    await Payslip.deleteMany({ employeeId: { $in: createdEmployeeIds } });
    await Goal.deleteMany({ employeeId: { $in: createdEmployeeIds } });
    await PerformanceReview.deleteMany({ employeeId: { $in: createdEmployeeIds } });
    await Budget.deleteMany({ departmentId: { $in: createdDeptIds } });
    await Expense.deleteMany({ employeeId: { $in: createdEmployeeIds } });
    await Invoice.deleteMany({ _id: { $in: createdInvoiceIds } });
    await Message.deleteMany({ channelId: { $in: createdChannelIds } });
    await Channel.deleteMany({ _id: { $in: createdChannelIds } });
    await Task.deleteMany({ _id: { $in: createdTaskIds } });
    await Attendance.deleteMany({ employeeId: { $in: createdEmployeeIds } });
    await Leave.deleteMany({ employeeId: { $in: createdEmployeeIds } });
    await Notification.deleteMany({ recipientId: { $in: createdUserIds } });
    await RevokedToken.deleteMany({ userId: { $in: [...createdUserIds, env.seedAdmin.email ? undefined : null].filter(Boolean) } });
    await Employee.deleteMany({ _id: { $in: createdEmployeeIds } });
    await User.deleteMany({ _id: { $in: createdUserIds } });
    await Department.deleteMany({ _id: { $in: createdDeptIds } });
    await AuditLog.deleteMany({
      $or: [
        { actorId: { $in: createdUserIds } },
        { targetId: { $in: [...createdUserIds, ...createdEmployeeIds, ...createdDeptIds] } },
      ],
    });

    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  }
};

runTests().catch((error) => {
  console.error('[E2E] Test failed:', error);
  process.exit(1);
});
