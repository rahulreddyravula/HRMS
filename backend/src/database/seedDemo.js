import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { formatDateKey } from '../utils/dateUtils.js';
import generateEmployeeCode from '../utils/generateEmployeeCode.js';
import User from '../modules/users/user.model.js';
import Department from '../modules/departments/department.model.js';
import Employee from '../modules/employees/employee.model.js';
import Attendance from '../modules/attendance/attendance.model.js';
import Leave from '../modules/leaves/leave.model.js';
import SalaryStructure from '../modules/payroll/salaryStructure.model.js';
import Payslip from '../modules/payroll/payslip.model.js';
import Goal from '../modules/performance/goal.model.js';
import PerformanceReview from '../modules/performance/performanceReview.model.js';
import Skill from '../modules/performance/skill.model.js';
import SuccessionPlan from '../modules/performance/successionPlan.model.js';
import Budget from '../modules/finance/budget.model.js';
import Expense from '../modules/finance/expense.model.js';
import Invoice from '../modules/finance/invoice.model.js';
import Channel from '../modules/collaboration/channel.model.js';
import Message from '../modules/collaboration/message.model.js';
import DirectMessage from '../modules/collaboration/directMessage.model.js';
import Task from '../modules/collaboration/task.model.js';
import Shift from '../modules/shifts/shift.model.js';
import Holiday from '../modules/shifts/holiday.model.js';
import JobPosting from '../modules/talent/jobPosting.model.js';
import Candidate from '../modules/talent/candidate.model.js';
import Checklist from '../modules/talent/checklist.model.js';
import Course from '../modules/talent/course.model.js';
import Enrollment from '../modules/talent/enrollment.model.js';
import Asset from '../modules/talent/asset.model.js';
import BurnoutSnapshot from '../modules/radar/burnoutSnapshot.model.js';

/**
 * Derives demo password in the format `<CapitalizedName>@1234` from an email
 * (e.g. `umar@gmail.com` -> `Umar@1234`).
 */
export const buildDemoPassword = (email) => {
  const rawName = String(email || 'user').split('@')[0].split('.')[0].trim();
  const base = rawName.charAt(0).toUpperCase() + rawName.slice(1).toLowerCase();
  return `${base}@1234`;
};

const ensureDepartment = async (name, description) => {
  const normalizedName = name.trim().replace(/\s+/g, ' ').toLowerCase();
  let dept = await Department.findOne({ normalizedName });
  if (!dept) {
    dept = await Department.create({
      name,
      normalizedName,
      description,
      isActive: true,
    });
  }
  return dept;
};

const ensureEmployeeUser = async ({
  email,
  role,
  firstName,
  lastName,
  departmentId,
  designation,
  joiningDate = '2025-03-15',
  reportingManagerId = null,
}) => {
  const normalizedEmail = email.toLowerCase();
  const password = buildDemoPassword(normalizedEmail);
  let user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    user = await User.create({
      email: normalizedEmail,
      password,
      role,
      isActive: true,
    });
  } else {
    user.role = role;
    user.password = password;
    user.isActive = true;
    await user.save();
  }

  let emp = await Employee.findOne({ userId: user._id });
  if (!emp) {
    const employeeCode = await generateEmployeeCode();
    emp = await Employee.create({
      employeeCode,
      userId: user._id,
      firstName,
      lastName,
      departmentId,
      designation,
      reportingManagerId,
      joiningDate: new Date(joiningDate),
      employmentStatus: 'active',
    });
  }
  return { user, emp, password };
};

const addDaysOffsetKey = (base, offset) =>
  formatDateKey(new Date(base.getTime() + offset * 86400000));

const seedDemo = async () => {
  try {
    await connectDatabase();
    console.log('[SeedDemo] Connected to MongoDB. Seeding PeopleHub demo data...');

    // 1. Departments (Organizations & Business Units)
    const engDept = await ensureDepartment(
      'Engineering',
      'Core product engineering, API platform, and reliability'
    );
    const hrDept = await ensureDepartment(
      'Human Resources',
      'People operations, talent acquisition, and L&D'
    );
    const finDept = await ensureDepartment(
      'Finance & Operations',
      'Accounting, payroll, budgeting, and compliance'
    );
    const prodDept = await ensureDepartment(
      'Product & Design',
      'Product strategy, UX research, and design systems'
    );
    const csDept = await ensureDepartment(
      'Customer Success',
      'Enterprise onboarding, support engineering, and renewals'
    );

    // 2. Demo Employees & Accounts (<name>@gmail.com / <Name>@1234)
    const demoPeople = [];

    const hannah = await ensureEmployeeUser({
      email: 'hannah@gmail.com',
      role: 'hr',
      firstName: 'Hannah',
      lastName: 'Reed',
      departmentId: hrDept._id,
      designation: 'HR Director',
      joiningDate: '2024-02-10',
    });
    demoPeople.push({ label: 'HR Director', email: 'hannah@gmail.com', ...hannah });

    const marcus = await ensureEmployeeUser({
      email: 'marcus@gmail.com',
      role: 'manager',
      firstName: 'Marcus',
      lastName: 'Vance',
      departmentId: engDept._id,
      designation: 'VP of Engineering',
      joiningDate: '2024-01-15',
    });
    demoPeople.push({ label: 'Manager (Eng)', email: 'marcus@gmail.com', ...marcus });

    const ananya = await ensureEmployeeUser({
      email: 'ananya@gmail.com',
      role: 'manager',
      firstName: 'Ananya',
      lastName: 'Rao',
      departmentId: prodDept._id,
      designation: 'Head of Product & Design',
      joiningDate: '2024-04-01',
    });
    demoPeople.push({ label: 'Manager (Prod)', email: 'ananya@gmail.com', ...ananya });

    const umar = await ensureEmployeeUser({
      email: 'umar@gmail.com',
      role: 'employee',
      firstName: 'Umar',
      lastName: 'Shaik',
      departmentId: csDept._id,
      designation: 'Lead Solutions Engineer',
      joiningDate: '2024-07-08',
      reportingManagerId: marcus.emp._id,
    });
    demoPeople.push({ label: 'Employee (CS)', email: 'umar@gmail.com', ...umar });

    const elena = await ensureEmployeeUser({
      email: 'elena@gmail.com',
      role: 'employee',
      firstName: 'Elena',
      lastName: 'Park',
      departmentId: engDept._id,
      designation: 'Senior Software Engineer',
      joiningDate: '2024-09-12',
      reportingManagerId: marcus.emp._id,
    });
    demoPeople.push({ label: 'Employee (Eng)', email: 'elena@gmail.com', ...elena });

    const liam = await ensureEmployeeUser({
      email: 'liam@gmail.com',
      role: 'employee',
      firstName: 'Liam',
      lastName: 'Carter',
      departmentId: engDept._id,
      designation: 'Frontend Engineer',
      joiningDate: '2025-01-20',
      reportingManagerId: marcus.emp._id,
    });
    demoPeople.push({ label: 'Employee (UI)', email: 'liam@gmail.com', ...liam });

    const priya = await ensureEmployeeUser({
      email: 'priya@gmail.com',
      role: 'employee',
      firstName: 'Priya',
      lastName: 'Nair',
      departmentId: finDept._id,
      designation: 'Senior Financial Analyst',
      joiningDate: '2024-06-03',
      reportingManagerId: hannah.emp._id,
    });
    demoPeople.push({ label: 'Employee (Fin)', email: 'priya@gmail.com', ...priya });

    const karthik = await ensureEmployeeUser({
      email: 'karthik@gmail.com',
      role: 'employee',
      firstName: 'Karthik',
      lastName: 'Menon',
      departmentId: prodDept._id,
      designation: 'Product Designer',
      joiningDate: '2025-02-17',
      reportingManagerId: ananya.emp._id,
    });
    demoPeople.push({ label: 'Employee (UX)', email: 'karthik@gmail.com', ...karthik });

    const sophia = await ensureEmployeeUser({
      email: 'sophia@gmail.com',
      role: 'hr',
      firstName: 'Sophia',
      lastName: 'Patel',
      departmentId: hrDept._id,
      designation: 'Talent Acquisition Specialist',
      joiningDate: '2024-11-04',
      reportingManagerId: hannah.emp._id,
    });
    demoPeople.push({ label: 'HR Recruiter', email: 'sophia@gmail.com', ...sophia });

    const additionalMemberConfigs = [
      {
        label: 'Employee (Eng)',
        email: 'suresh@gmail.com',
        role: 'employee',
        firstName: 'Suresh',
        lastName: 'Reddy',
        departmentId: engDept._id,
        designation: 'Backend Engineer',
        joiningDate: '2024-08-19',
        reportingManagerId: marcus.emp._id,
        shift: 'core',
        salary: { base: 6200, hra: 1240, allow: 480, pf: 310 },
        skill: { skillName: 'MongoDB & Microservices', category: 'technical', proficiency: 4, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (QA)',
        email: 'divya@gmail.com',
        role: 'employee',
        firstName: 'Divya',
        lastName: 'Sharma',
        departmentId: engDept._id,
        designation: 'QA Engineer',
        joiningDate: '2025-01-08',
        reportingManagerId: marcus.emp._id,
        shift: 'core',
        salary: { base: 5300, hra: 1060, allow: 400, pf: 265 },
        skill: { skillName: 'Playwright & Automated QA', category: 'technical', proficiency: 4, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (DevOps)',
        email: 'nikhil@gmail.com',
        role: 'employee',
        firstName: 'Nikhil',
        lastName: 'Kulkarni',
        departmentId: engDept._id,
        designation: 'DevOps Engineer',
        joiningDate: '2024-10-14',
        reportingManagerId: marcus.emp._id,
        shift: 'core',
        salary: { base: 6500, hra: 1300, allow: 520, pf: 325 },
        skill: { skillName: 'Kubernetes & Terraform', category: 'technical', proficiency: 5, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (SRE)',
        email: 'rachel@gmail.com',
        role: 'employee',
        firstName: 'Rachel',
        lastName: 'Morris',
        departmentId: engDept._id,
        designation: 'Site Reliability Engineer',
        joiningDate: '2024-11-18',
        reportingManagerId: marcus.emp._id,
        shift: 'core',
        salary: { base: 6400, hra: 1280, allow: 500, pf: 320 },
        skill: { skillName: 'Observability & Incident Response', category: 'technical', proficiency: 4, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (Fullstack)',
        email: 'farhan@gmail.com',
        role: 'employee',
        firstName: 'Farhan',
        lastName: 'Siddiqui',
        departmentId: engDept._id,
        designation: 'Full Stack Developer',
        joiningDate: '2025-02-10',
        reportingManagerId: marcus.emp._id,
        shift: 'core',
        salary: { base: 5800, hra: 1160, allow: 440, pf: 290 },
        skill: { skillName: 'TypeScript & GraphQL', category: 'technical', proficiency: 4, targetProficiency: 5, certified: false },
      },
      {
        label: 'Manager (Eng)',
        email: 'kiran@gmail.com',
        role: 'manager',
        firstName: 'Kiran',
        lastName: 'Deshmukh',
        departmentId: engDept._id,
        designation: 'Engineering Manager',
        joiningDate: '2024-03-11',
        reportingManagerId: marcus.emp._id,
        shift: 'ops',
        salary: { base: 7800, hra: 1560, allow: 700, pf: 390 },
        skill: { skillName: 'Engineering Delivery & Mentoring', category: 'leadership', proficiency: 5, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (UXR)',
        email: 'meera@gmail.com',
        role: 'employee',
        firstName: 'Meera',
        lastName: 'Krishnan',
        departmentId: prodDept._id,
        designation: 'UX Researcher',
        joiningDate: '2024-12-02',
        reportingManagerId: ananya.emp._id,
        shift: 'core',
        salary: { base: 5600, hra: 1120, allow: 420, pf: 280 },
        skill: { skillName: 'User Research & Usability Testing', category: 'domain', proficiency: 5, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (PM)',
        email: 'jason@gmail.com',
        role: 'employee',
        firstName: 'Jason',
        lastName: 'Miller',
        departmentId: prodDept._id,
        designation: 'Product Manager',
        joiningDate: '2024-07-22',
        reportingManagerId: ananya.emp._id,
        shift: 'ops',
        salary: { base: 6900, hra: 1380, allow: 560, pf: 345 },
        skill: { skillName: 'Product Roadmapping & Analytics', category: 'domain', proficiency: 4, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (UI)',
        email: 'sneha@gmail.com',
        role: 'employee',
        firstName: 'Sneha',
        lastName: 'Joshi',
        departmentId: prodDept._id,
        designation: 'UI Designer',
        joiningDate: '2025-01-27',
        reportingManagerId: ananya.emp._id,
        shift: 'core',
        salary: { base: 5200, hra: 1040, allow: 390, pf: 260 },
        skill: { skillName: 'Visual Design & Prototyping', category: 'tools', proficiency: 4, targetProficiency: 5, certified: false },
      },
      {
        label: 'Employee (CS)',
        email: 'imran@gmail.com',
        role: 'employee',
        firstName: 'Imran',
        lastName: 'Qureshi',
        departmentId: csDept._id,
        designation: 'Customer Support Specialist',
        joiningDate: '2025-02-03',
        reportingManagerId: marcus.emp._id,
        shift: 'core',
        salary: { base: 4900, hra: 980, allow: 360, pf: 245 },
        skill: { skillName: 'Customer Onboarding & Retention', category: 'communication', proficiency: 4, targetProficiency: 5, certified: false },
      },
      {
        label: 'Employee (TAM)',
        email: 'kevin@gmail.com',
        role: 'employee',
        firstName: 'Kevin',
        lastName: 'Thomas',
        departmentId: csDept._id,
        designation: 'Technical Account Manager',
        joiningDate: '2024-09-09',
        reportingManagerId: marcus.emp._id,
        shift: 'ops',
        salary: { base: 6100, hra: 1220, allow: 470, pf: 305 },
        skill: { skillName: 'Enterprise Account Management', category: 'communication', proficiency: 5, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (CS)',
        email: 'pooja@gmail.com',
        role: 'employee',
        firstName: 'Pooja',
        lastName: 'Verma',
        departmentId: csDept._id,
        designation: 'Onboarding Specialist',
        joiningDate: '2025-02-24',
        reportingManagerId: marcus.emp._id,
        shift: 'core',
        salary: { base: 5000, hra: 1000, allow: 380, pf: 250 },
        skill: { skillName: 'Client Training & Enablement', category: 'communication', proficiency: 4, targetProficiency: 5, certified: false },
      },
      {
        label: 'Manager (Fin)',
        email: 'deepak@gmail.com',
        role: 'manager',
        firstName: 'Deepak',
        lastName: 'Agarwal',
        departmentId: finDept._id,
        designation: 'Finance & Payroll Manager',
        joiningDate: '2024-05-12',
        reportingManagerId: hannah.emp._id,
        shift: 'ops',
        salary: { base: 7400, hra: 1480, allow: 620, pf: 370 },
        skill: { skillName: 'Payroll Controls & Statutory Audit', category: 'domain', proficiency: 5, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (Fin)',
        email: 'laura@gmail.com',
        role: 'employee',
        firstName: 'Laura',
        lastName: 'Jenkins',
        departmentId: finDept._id,
        designation: 'Accounts Payable Specialist',
        joiningDate: '2024-11-11',
        reportingManagerId: hannah.emp._id,
        shift: 'ops',
        salary: { base: 5100, hra: 1020, allow: 380, pf: 255 },
        skill: { skillName: 'Vendor Billing & Reconciliation', category: 'domain', proficiency: 4, targetProficiency: 5, certified: true },
      },
      {
        label: 'Employee (HR)',
        email: 'manish@gmail.com',
        role: 'employee',
        firstName: 'Manish',
        lastName: 'Tiwari',
        departmentId: hrDept._id,
        designation: 'People Operations Coordinator',
        joiningDate: '2025-03-01',
        reportingManagerId: hannah.emp._id,
        shift: 'ops',
        salary: { base: 4800, hra: 960, allow: 350, pf: 240 },
        skill: { skillName: 'HRIS Operations & Compliance', category: 'domain', proficiency: 4, targetProficiency: 5, certified: false },
      },
      {
        label: 'Employee (L&D)',
        email: 'nadia@gmail.com',
        role: 'employee',
        firstName: 'Nadia',
        lastName: 'Hussain',
        departmentId: hrDept._id,
        designation: 'Learning & Development Specialist',
        joiningDate: '2024-10-21',
        reportingManagerId: hannah.emp._id,
        shift: 'ops',
        salary: { base: 5200, hra: 1040, allow: 400, pf: 260 },
        skill: { skillName: 'Employee Training & Workshops', category: 'communication', proficiency: 5, targetProficiency: 5, certified: true },
      },
    ];

    const extraMembers = [];
    for (const cfg of additionalMemberConfigs) {
      const person = await ensureEmployeeUser(cfg);
      demoPeople.push({ label: cfg.label, email: cfg.email, ...person });
      extraMembers.push({ cfg, ...person });
    }

    await Promise.all([
      Department.updateOne({ _id: engDept._id }, { $set: { departmentHead: marcus.emp._id } }),
      Department.updateOne({ _id: hrDept._id }, { $set: { departmentHead: hannah.emp._id } }),
      Department.updateOne({ _id: finDept._id }, { $set: { departmentHead: priya.emp._id } }),
      Department.updateOne({ _id: prodDept._id }, { $set: { departmentHead: ananya.emp._id } }),
      Department.updateOne({ _id: csDept._id }, { $set: { departmentHead: umar.emp._id } }),
    ]);

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const prevDate = new Date(year, month - 2, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth() + 1;

    // 3. Shifts & Holidays
    const allEmpIds = demoPeople.map((p) => p.emp._id);
    const coreShiftEmployees = [
      umar.emp._id,
      elena.emp._id,
      liam.emp._id,
      karthik.emp._id,
      ...extraMembers.filter((m) => m.cfg.shift === 'core').map((m) => m.emp._id),
    ];
    const opsShiftEmployees = [
      hannah.emp._id,
      marcus.emp._id,
      ananya.emp._id,
      priya.emp._id,
      sophia.emp._id,
      ...extraMembers.filter((m) => m.cfg.shift === 'ops').map((m) => m.emp._id),
    ];
    if ((await Shift.countDocuments()) === 0) {
      await Shift.create([
        {
          name: 'Standard Core Shift',
          startTime: '09:30',
          endTime: '18:30',
          graceMinutes: 15,
          departmentId: engDept._id,
          assignedEmployees: coreShiftEmployees,
        },
        {
          name: 'Operations & Leadership Shift',
          startTime: '09:00',
          endTime: '18:00',
          graceMinutes: 15,
          departmentId: hrDept._id,
          assignedEmployees: opsShiftEmployees,
        },
      ]);
    } else {
      await Promise.all([
        Shift.updateOne(
          { name: 'Standard Core Shift' },
          { $addToSet: { assignedEmployees: { $each: coreShiftEmployees } } }
        ),
        Shift.updateOne(
          { name: 'Operations & Leadership Shift' },
          { $addToSet: { assignedEmployees: { $each: opsShiftEmployees } } }
        ),
      ]);
    }

    const demoHolidays = [
      { name: "New Year's Day", dateKey: `${year}-01-01`, type: 'public', description: 'National public holiday' },
      { name: 'Spring Wellness Day', dateKey: `${year}-04-14`, type: 'company', description: 'Company-wide recharge day' },
      { name: 'Annual Summit Offsite', dateKey: `${year}-12-25`, type: 'public', description: 'Year-end holiday break' },
    ];
    for (const h of demoHolidays) {
      await Holiday.findOneAndUpdate(
        { dateKey: h.dateKey },
        { $setOnInsert: { ...h, createdBy: hannah.user._id } },
        { upsert: true }
      );
    }

    // 4. Salary Structures & Payslips (current + previous month)
    const salaries = [
      { emp: hannah.emp, base: 7200, hra: 1440, allow: 600, pf: 360 },
      { emp: marcus.emp, base: 8800, hra: 1760, allow: 850, pf: 440 },
      { emp: ananya.emp, base: 8200, hra: 1640, allow: 750, pf: 410 },
      { emp: umar.emp, base: 6400, hra: 1280, allow: 550, pf: 320 },
      { emp: elena.emp, base: 6800, hra: 1360, allow: 550, pf: 340 },
      { emp: liam.emp, base: 5400, hra: 1080, allow: 400, pf: 270 },
      { emp: priya.emp, base: 6000, hra: 1200, allow: 450, pf: 300 },
      { emp: karthik.emp, base: 5600, hra: 1120, allow: 420, pf: 280 },
      { emp: sophia.emp, base: 5100, hra: 1020, allow: 380, pf: 255 },
      ...extraMembers.map((m) => ({ emp: m.emp, ...m.cfg.salary })),
    ];

    for (const s of salaries) {
      await SalaryStructure.findOneAndUpdate(
        { employeeId: s.emp._id },
        {
          $set: {
            baseSalary: s.base,
            hra: s.hra,
            allowances: s.allow,
            pfDeduction: s.pf,
            taxRate: 12,
            currency: 'USD',
            bankAccountLast4: '4821',
            updatedBy: hannah.user._id,
          },
        },
        { upsert: true }
      );

      const grossPay = s.base + s.hra + s.allow;
      const taxDeduction = Math.round(grossPay * 0.12);
      const netPay = grossPay - s.pf - taxDeduction;

      for (const period of [
        { year: prevYear, month: prevMonth, status: 'paid' },
        { year, month, status: 'paid' },
      ]) {
        await Payslip.findOneAndUpdate(
          { employeeId: s.emp._id, year: period.year, month: period.month },
          {
            $set: {
              workingDays: 22,
              presentDays: 21,
              halfDays: 0,
              leaveDays: 1,
              absentDays: 0,
              baseSalary: s.base,
              hra: s.hra,
              allowances: s.allow,
              bonus: 0,
              grossPay,
              pfDeduction: s.pf,
              taxDeduction,
              unpaidLeaveDeduction: 0,
              otherDeductions: 0,
              netPay,
              currency: 'USD',
              status: period.status,
              paidAt: now,
              processedBy: hannah.user._id,
            },
          },
          { upsert: true }
        );
      }
    }

    // 5. Goals, Performance Reviews, Skills & 9-Box Succession Plans
    if ((await Goal.countDocuments({ employeeId: elena.emp._id })) === 0) {
      await Goal.create([
        {
          employeeId: elena.emp._id,
          createdBy: marcus.user._id,
          title: 'Reduce core API P95 response time below 180ms',
          category: 'delivery',
          period: `Q4 ${year}`,
          targetValue: 100,
          currentValue: 82,
          unit: '%',
          progressPct: 82,
          status: 'in_progress',
        },
        {
          employeeId: umar.emp._id,
          createdBy: marcus.user._id,
          title: 'Deliver zero-downtime enterprise onboarding for 12 accounts',
          category: 'operations',
          period: `Q4 ${year}`,
          targetValue: 12,
          currentValue: 10,
          unit: 'accounts',
          progressPct: 83,
          status: 'in_progress',
        },
        {
          employeeId: liam.emp._id,
          createdBy: marcus.user._id,
          title: 'Complete WCAG AA accessibility audit across HRMS views',
          category: 'quality',
          period: `Q4 ${year}`,
          targetValue: 100,
          currentValue: 100,
          unit: '%',
          progressPct: 100,
          status: 'completed',
        },
        {
          employeeId: karthik.emp._id,
          createdBy: ananya.user._id,
          title: 'Ship unified Design System tokens in dark & light themes',
          category: 'quality',
          period: `Q4 ${year}`,
          targetValue: 100,
          currentValue: 90,
          unit: '%',
          progressPct: 90,
          status: 'in_progress',
        },
      ]);
    }

    const reviews = [
      {
        emp: elena.emp,
        reviewer: marcus.user,
        rating: 4.6,
        strengths: 'Strong architectural ownership and mentoring.',
        improvements: 'Delegate routine triage earlier.',
      },
      {
        emp: umar.emp,
        reviewer: marcus.user,
        rating: 4.5,
        strengths: 'Outstanding client escalations handling and technical demos.',
        improvements: 'Balance late-evening deployments with recovery time.',
      },
      {
        emp: karthik.emp,
        reviewer: ananya.user,
        rating: 4.3,
        strengths: 'Elevated product polish and component consistency.',
        improvements: 'Lead cross-functional design critiques.',
      },
    ];
    for (const r of reviews) {
      await PerformanceReview.findOneAndUpdate(
        { employeeId: r.emp._id, period: `Q4 ${year}` },
        {
          $set: {
            reviewerId: r.reviewer._id,
            selfRating: r.rating,
            managerRating: r.rating,
            finalRating: r.rating,
            strengths: r.strengths,
            improvements: r.improvements,
            status: 'finalized',
            finalizedAt: now,
          },
        },
        { upsert: true }
      );
    }

    const demoSkills = [
      { employeeId: elena.emp._id, skillName: 'Node.js & Distributed APIs', category: 'technical', proficiency: 5, targetProficiency: 5, certified: true },
      { employeeId: umar.emp._id, skillName: 'Solution Architecture', category: 'technical', proficiency: 5, targetProficiency: 5, certified: true },
      { employeeId: umar.emp._id, skillName: 'Enterprise Client Advisory', category: 'communication', proficiency: 4, targetProficiency: 5, certified: false },
      { employeeId: liam.emp._id, skillName: 'React & Accessibility', category: 'technical', proficiency: 4, targetProficiency: 5, certified: true },
      { employeeId: karthik.emp._id, skillName: 'Design Systems & Figma', category: 'tools', proficiency: 5, targetProficiency: 5, certified: true },
      { employeeId: priya.emp._id, skillName: 'FP&A Modeling & Tax Compliance', category: 'domain', proficiency: 5, targetProficiency: 5, certified: true },
      ...extraMembers.map((m) => ({ employeeId: m.emp._id, ...m.cfg.skill })),
    ];
    for (const sk of demoSkills) {
      await Skill.findOneAndUpdate(
        { employeeId: sk.employeeId, skillName: sk.skillName },
        { $set: sk },
        { upsert: true }
      );
    }

    const plans = [
      { employeeId: elena.emp._id, targetRole: 'Principal Engineer', performanceScore: 3, potentialScore: 3, nineBoxLabel: 'Future Leader / Star', readiness: 'ready_now', retentionRisk: 'medium', mentorId: marcus.emp._id },
      { employeeId: umar.emp._id, targetRole: 'Director of Solutions', performanceScore: 3, potentialScore: 3, nineBoxLabel: 'Future Leader / Star', readiness: 'ready_now', retentionRisk: 'low', mentorId: marcus.emp._id },
      { employeeId: liam.emp._id, targetRole: 'Senior Frontend Engineer', performanceScore: 2, potentialScore: 3, nineBoxLabel: 'High Potential', readiness: 'ready_1_year', retentionRisk: 'low', mentorId: elena.emp._id },
      { employeeId: karthik.emp._id, targetRole: 'Staff Product Designer', performanceScore: 3, potentialScore: 2, nineBoxLabel: 'High Performer', readiness: 'ready_1_year', retentionRisk: 'low', mentorId: ananya.emp._id },
    ];
    for (const p of plans) {
      await SuccessionPlan.findOneAndUpdate(
        { employeeId: p.employeeId },
        { $set: { ...p, updatedBy: hannah.user._id } },
        { upsert: true }
      );
    }

    // 6. Budgets, Expenses & Invoices
    const deptBudgets = [
      { departmentId: engDept._id, amount: 220000, notes: 'Cloud infrastructure, observability, and R&D' },
      { departmentId: hrDept._id, amount: 75000, notes: 'Talent sourcing, onboarding, and wellness' },
      { departmentId: prodDept._id, amount: 95000, notes: 'UX research panels and design tooling' },
      { departmentId: csDept._id, amount: 85000, notes: 'Enterprise enablement and customer workshops' },
      { departmentId: finDept._id, amount: 65000, notes: 'Audit, ERP licensing, and tax advisory' },
    ];
    for (const b of deptBudgets) {
      await Budget.findOneAndUpdate(
        { departmentId: b.departmentId, fiscalYear: year, quarter: 'ANNUAL' },
        { $set: { allocatedAmount: b.amount, currency: 'USD', notes: b.notes, createdBy: hannah.user._id } },
        { upsert: true }
      );
    }

    if ((await Expense.countDocuments()) === 0) {
      await Expense.create([
        {
          employeeId: elena.emp._id,
          departmentId: engDept._id,
          title: 'Production Monitoring & APM Suite',
          category: 'software',
          amount: 1250,
          expenseDate: now,
          receiptRef: 'REC-ENG-101',
          status: 'approved',
          reviewedBy: marcus.user._id,
          reviewedAt: now,
        },
        {
          employeeId: umar.emp._id,
          departmentId: csDept._id,
          title: 'Enterprise Client QBR Travel',
          category: 'travel',
          amount: 840,
          expenseDate: now,
          receiptRef: 'REC-CS-204',
          status: 'reimbursed',
          reviewedBy: hannah.user._id,
          reviewedAt: now,
        },
        {
          employeeId: liam.emp._id,
          departmentId: engDept._id,
          title: 'Frontend Conference Pass',
          category: 'training',
          amount: 690,
          expenseDate: now,
          receiptRef: 'REC-ENG-102',
          status: 'submitted',
        },
      ]);
    }

    if ((await Invoice.countDocuments()) === 0) {
      await Invoice.create([
        {
          invoiceNumber: `INV-${year}-0001`,
          clientName: 'Northstar Logistics',
          clientEmail: 'billing@northstar.example',
          departmentId: engDept._id,
          issueDate: now,
          dueDate: new Date(now.getTime() + 14 * 86400000),
          items: [{ description: 'Enterprise HRMS Implementation', quantity: 1, unitPrice: 28000 }],
          taxRate: 10,
          subtotal: 28000,
          taxAmount: 2800,
          totalAmount: 30800,
          status: 'paid',
          paidAt: now,
          createdBy: hannah.user._id,
        },
        {
          invoiceNumber: `INV-${year}-0002`,
          clientName: 'Meridian Health Systems',
          clientEmail: 'ap@meridianhealth.example',
          departmentId: csDept._id,
          issueDate: now,
          dueDate: new Date(now.getTime() + 21 * 86400000),
          items: [{ description: 'Annual Platform Retainer & SLA', quantity: 1, unitPrice: 18500 }],
          taxRate: 10,
          subtotal: 18500,
          taxAmount: 1850,
          totalAmount: 20350,
          status: 'sent',
          createdBy: hannah.user._id,
        },
      ]);
    }

    // 7. Talent, Onboarding, Courses & IT Assets
    if ((await JobPosting.countDocuments()) === 0) {
      const jobs = await JobPosting.create([
        { title: 'Senior Full-Stack Engineer', departmentId: engDept._id, location: 'Hybrid / Bengaluru', employmentType: 'full_time', openings: 2, salaryRange: '$110k - $140k', status: 'open', createdBy: hannah.user._id },
        { title: 'Staff Product Designer', departmentId: prodDept._id, location: 'Remote', employmentType: 'full_time', openings: 1, salaryRange: '$105k - $130k', status: 'open', createdBy: ananya.user._id },
        { title: 'Solutions Implementation Lead', departmentId: csDept._id, location: 'Hybrid', employmentType: 'full_time', openings: 1, salaryRange: '$95k - $120k', status: 'open', createdBy: hannah.user._id },
      ]);

      await Candidate.create([
        { jobId: jobs[0]._id, name: 'Aarav Mehta', email: 'aarav.mehta@example.com', stage: 'interview', rating: 5, notes: 'Strong distributed systems interview', updatedBy: sophia.user._id },
        { jobId: jobs[0]._id, name: 'Neha Kulkarni', email: 'neha.k@example.com', stage: 'offer', rating: 5, notes: 'Offer approved by Marcus', updatedBy: sophia.user._id },
        { jobId: jobs[1]._id, name: 'Daniel Brooks', email: 'daniel.b@example.com', stage: 'screening', rating: 4, notes: 'Clean design system portfolio', updatedBy: sophia.user._id },
      ]);
    }

    if ((await Checklist.countDocuments({ employeeId: karthik.emp._id })) === 0) {
      await Checklist.create({
        employeeId: karthik.emp._id,
        type: 'onboarding',
        status: 'in_progress',
        createdBy: hannah.user._id,
        items: [
          { title: 'Provision company email & SSO access', category: 'it', completed: true, completedAt: now },
          { title: 'Ship MacBook Pro workstation & security key', category: 'security', completed: true, completedAt: now },
          { title: 'Complete payroll & tax withholding profile', category: 'payroll', completed: false },
          { title: '1:1 design systems walkthrough with Ananya', category: 'manager', completed: false },
        ],
      });
    }

    if ((await Course.countDocuments()) === 0) {
      const courses = await Course.create([
        { title: 'SOC2 Security & Data Privacy', category: 'security', durationMinutes: 45, isMandatory: true, createdBy: hannah.user._id },
        { title: 'Distributed Systems Architecture', category: 'technical', durationMinutes: 120, isMandatory: false, createdBy: marcus.user._id },
        { title: 'Inclusive People Leadership', category: 'leadership', durationMinutes: 90, isMandatory: false, createdBy: hannah.user._id },
      ]);

      await Enrollment.create([
        { courseId: courses[0]._id, employeeId: umar.emp._id, status: 'completed', progressPct: 100, completedAt: now },
        { courseId: courses[0]._id, employeeId: elena.emp._id, status: 'completed', progressPct: 100, completedAt: now },
        { courseId: courses[1]._id, employeeId: liam.emp._id, status: 'in_progress', progressPct: 65 },
        { courseId: courses[2]._id, employeeId: ananya.emp._id, status: 'assigned', progressPct: 0 },
      ]);
    }

    const demoAssets = [
      { assetTag: 'AST-1001', name: 'MacBook Pro 16" M3 Pro', category: 'laptop', serialNumber: 'C02YM1A9JG5H', purchaseValue: 2699, assignedTo: elena.emp._id, assignedAt: now, status: 'assigned' },
      { assetTag: 'AST-1002', name: 'MacBook Pro 14" M3', category: 'laptop', serialNumber: 'C02ZN8K2MD6R', purchaseValue: 1999, assignedTo: umar.emp._id, assignedAt: now, status: 'assigned' },
      { assetTag: 'AST-1003', name: 'Dell UltraSharp 27" 4K', category: 'monitor', serialNumber: 'DL27U-88412', purchaseValue: 649, assignedTo: karthik.emp._id, assignedAt: now, status: 'assigned' },
      { assetTag: 'AST-1004', name: 'ThinkPad X1 Carbon Gen 11', category: 'laptop', serialNumber: 'PF4X1-99102', purchaseValue: 1750, assignedTo: null, status: 'available' },
    ];
    for (const a of demoAssets) {
      await Asset.findOneAndUpdate({ assetTag: a.assetTag }, { $setOnInsert: a }, { upsert: true });
    }

    // 8. Collaboration Channels, Messages, DMs & Tasks
    let genChannel = await Channel.findOne({ slug: 'general' });
    if (!genChannel) {
      genChannel = await Channel.create({
        name: 'general',
        slug: 'general',
        description: 'Company-wide team collaboration and daily check-ins',
        type: 'general',
      });
    }
    let annChannel = await Channel.findOne({ slug: 'announcements' });
    if (!annChannel) {
      annChannel = await Channel.create({
        name: 'announcements',
        slug: 'announcements',
        description: 'Official HR, leadership, and company policy updates',
        type: 'announcement',
      });
    }
    let engChannel = await Channel.findOne({ slug: 'engineering' });
    if (!engChannel) {
      engChannel = await Channel.create({
        name: 'engineering',
        slug: 'engineering',
        description: 'Architecture discussions, deploys, and incident reviews',
        type: 'department',
        departmentId: engDept._id,
      });
    }

    if ((await Message.countDocuments({ channelId: genChannel._id })) === 0) {
      await Message.create([
        {
          channelId: genChannel._id,
          senderId: marcus.user._id,
          senderEmployeeId: marcus.emp._id,
          content: 'Morning team! Payroll, Finance, Org & Performance, and Burnout Radar are live in PeopleHub.',
          isPinned: true,
        },
        {
          channelId: genChannel._id,
          senderId: umar.user._id,
          senderEmployeeId: umar.emp._id,
          content: 'Excited to onboard our enterprise accounts cleanly this week!',
        },
        {
          channelId: annChannel._id,
          senderId: hannah.user._id,
          senderEmployeeId: hannah.emp._id,
          content: `Q4 ${year} performance review cycle is open. Please submit self-assessments by Friday.`,
          isAnnouncement: true,
        },
        {
          channelId: engChannel._id,
          senderId: elena.user._id,
          senderEmployeeId: elena.emp._id,
          content: 'Redis caching + live WebSocket notifications deployed to staging cleanly.',
        },
      ]);
    }

    if ((await DirectMessage.countDocuments()) === 0) {
      await DirectMessage.create([
        {
          senderId: marcus.user._id,
          recipientId: umar.user._id,
          content: 'Hey Umar, great job on the enterprise onboarding walkthrough today!',
        },
        {
          senderId: umar.user._id,
          recipientId: marcus.user._id,
          content: 'Thanks Marcus! Sending over the QBR checklist shortly.',
        },
      ]);
    }

    if ((await Task.countDocuments()) === 0) {
      await Task.create([
        {
          title: 'Finalize Q4 deployment runbook',
          description: 'Review rollback steps with platform team',
          channelId: engChannel._id,
          departmentId: engDept._id,
          assigneeId: elena.emp._id,
          createdBy: marcus.user._id,
          priority: 'urgent',
          status: 'in_progress',
          dueDate: new Date(now.getTime() - 86400000),
        },
        {
          title: 'Lead Meridian Health client QBR',
          description: 'Prepare live metrics deck & renewal SLA options',
          channelId: genChannel._id,
          departmentId: csDept._id,
          assigneeId: umar.emp._id,
          createdBy: marcus.user._id,
          priority: 'high',
          status: 'in_review',
          dueDate: new Date(now.getTime() + 2 * 86400000),
        },
        {
          title: 'Audit mobile responsiveness on Finance dashboard',
          description: 'Check tablet & phone breakpoints',
          channelId: genChannel._id,
          departmentId: engDept._id,
          assigneeId: liam.emp._id,
          createdBy: marcus.user._id,
          priority: 'medium',
          status: 'todo',
          dueDate: new Date(now.getTime() + 3 * 86400000),
        },
        {
          title: 'Publish dark-mode token contrast guidelines',
          description: 'Share updated palette specs in team docs',
          channelId: genChannel._id,
          departmentId: prodDept._id,
          assigneeId: karthik.emp._id,
          createdBy: ananya.user._id,
          priority: 'low',
          status: 'done',
          dueDate: new Date(now.getTime() - 2 * 86400000),
        },
      ]);
    }

    // 9. Attendance Overtime Streak, Overlapping Leaves & Burnout Snapshots
    for (let d = 1; d <= 9; d += 1) {
      const dateKey = addDaysOffsetKey(now, -d);
      const checkIn = new Date(`${dateKey}T09:00:00Z`);
      const checkOut = new Date(`${dateKey}T19:30:00Z`);
      await Attendance.findOneAndUpdate(
        { employeeId: elena.emp._id, dateKey },
        {
          $set: {
            checkIn,
            checkOut,
            totalWorkingMinutes: 630,
            overtimeMinutes: 150,
            status: d <= 2 ? 'late' : 'present',
          },
        },
        { upsert: true }
      );
      await Attendance.findOneAndUpdate(
        { employeeId: umar.emp._id, dateKey },
        {
          $set: {
            checkIn: new Date(`${dateKey}T09:30:00Z`),
            checkOut: new Date(`${dateKey}T18:45:00Z`),
            totalWorkingMinutes: 555,
            overtimeMinutes: 75,
            status: d === 1 ? 'late' : 'present',
          },
        },
        { upsert: true }
      );
    }

    const overlapStart = addDaysOffsetKey(now, 5);
    const overlapEnd = addDaysOffsetKey(now, 7);
    if ((await Leave.countDocuments({ startDateKey: overlapStart })) === 0) {
      await Leave.create([
        {
          employeeId: elena.emp._id,
          leaveType: 'Casual Leave',
          startDateKey: overlapStart,
          endDateKey: overlapEnd,
          totalDays: 3,
          reason: 'Family travel',
          status: 'approved',
          reviewedBy: marcus.user._id,
          reviewedAt: now,
        },
        {
          employeeId: liam.emp._id,
          leaveType: 'Earned Leave',
          startDateKey: overlapStart,
          endDateKey: overlapEnd,
          totalDays: 3,
          reason: 'Personal time off',
          status: 'pending',
        },
        {
          employeeId: umar.emp._id,
          leaveType: 'Sick Leave',
          startDateKey: addDaysOffsetKey(now, 10),
          endDateKey: addDaysOffsetKey(now, 11),
          totalDays: 2,
          reason: 'Medical checkup',
          status: 'pending',
        },
      ]);
    }

    const currMonthKey = `${year}-${String(month).padStart(2, '0')}`;
    const prevMonthKey = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
    await BurnoutSnapshot.findOneAndUpdate(
      { employeeId: elena.emp._id, monthKey: prevMonthKey },
      { $set: { score: 58, riskLevel: 'moderate', attritionRiskScore: 42, overtimeDays: 5, lateDays: 1, maxStreak: 4, openUrgentTasks: 1 } },
      { upsert: true }
    );
    await BurnoutSnapshot.findOneAndUpdate(
      { employeeId: elena.emp._id, monthKey: currMonthKey },
      { $set: { score: 74, riskLevel: 'high', attritionRiskScore: 55, overtimeDays: 9, lateDays: 2, maxStreak: 9, openUrgentTasks: 1 } },
      { upsert: true }
    );

    console.log(`[SeedDemo] Demo data seeded successfully! (${allEmpIds.length} demo employees across 5 departments)`);
    console.log('Demo accounts (<name>@gmail.com / <Name>@1234):');
    for (const p of demoPeople) {
      console.log(`  ${p.label.padEnd(15)} ${p.email.padEnd(20)} Password: ${p.password}`);
    }
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('[SeedDemo] Failed:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
};

seedDemo();
