import env from '../config/environment.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import User from '../modules/users/user.model.js';
import Department from '../modules/departments/department.model.js';
import Employee from '../modules/employees/employee.model.js';
import generateEmployeeCode from '../utils/generateEmployeeCode.js';
import { runInTransaction, withSessionOption } from '../utils/transaction.js';

const seedAdmin = async () => {
  const { email, password, firstName, lastName } = env.seedAdmin;

  if (!email || !password) {
    console.error(
      '[Seed] SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be configured in environment variables.'
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error('[Seed] SEED_ADMIN_PASSWORD must be at least 8 characters long.');
    process.exit(1);
  }

  try {
    await connectDatabase();

    const normalizedEmail = email.trim().toLowerCase();
    const existingAdmin = await User.findOne({ email: normalizedEmail });

    if (existingAdmin) {
      console.log(`[Seed] Admin user (${normalizedEmail}) already exists. No changes made.`);
      await disconnectDatabase();
      process.exit(0);
    }

    const result = await runInTransaction(async (session) => {
      let adminDept = await Department.findOne(
        { normalizedName: 'administration' },
        null,
        withSessionOption(session)
      );

      if (!adminDept) {
        const [createdDept] = await Department.create(
          [
            {
              name: 'Administration',
              normalizedName: 'administration',
              description: 'Executive and system administration department',
              isActive: true,
            },
          ],
          withSessionOption(session)
        );
        adminDept = createdDept;
      }

      const [adminUser] = await User.create(
        [
          {
            email: normalizedEmail,
            password,
            role: 'admin',
            isActive: true,
          },
        ],
        withSessionOption(session)
      );

      const employeeCode = await generateEmployeeCode(session);
      const [adminEmployee] = await Employee.create(
        [
          {
            employeeCode,
            userId: adminUser._id,
            firstName,
            lastName,
            departmentId: adminDept._id,
            designation: 'System Administrator',
            joiningDate: new Date(),
            employmentStatus: 'active',
          },
        ],
        withSessionOption(session)
      );

      if (!adminDept.departmentHead) {
        adminDept.departmentHead = adminEmployee._id;
        await adminDept.save(withSessionOption(session));
      }

      return { adminUser, adminEmployee, adminDept };
    });

    console.log(
      `[Seed] Initial admin seeded successfully: ${result.adminUser.email} (${result.adminEmployee.employeeCode})`
    );
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    console.error('[Seed] Failed to seed admin user:', error.message);
    await disconnectDatabase();
    process.exit(1);
  }
};

seedAdmin();
