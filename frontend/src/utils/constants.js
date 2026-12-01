export const ROLES = Object.freeze({
  ADMIN: 'admin',
  HR: 'hr',
  MANAGER: 'manager',
  EMPLOYEE: 'employee',
});

export const ROLE_LABELS = Object.freeze({
  admin: 'Admin',
  hr: 'HR',
  manager: 'Manager',
  employee: 'Employee',
});

export const EMPLOYMENT_STATUS_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'on_leave', label: 'On Leave' },
  { value: 'probation', label: 'Probation' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'terminated', label: 'Terminated' },
];

export const ATTENDANCE_STATUS_OPTIONS = [
  { value: 'present', label: 'Present' },
  { value: 'late', label: 'Late' },
  { value: 'half_day', label: 'Half Day' },
  { value: 'absent', label: 'Absent' },
  { value: 'on_leave', label: 'On Leave' },
];

export const LEAVE_TYPE_OPTIONS = [
  { value: 'Casual Leave', label: 'Casual Leave' },
  { value: 'Sick Leave', label: 'Sick Leave' },
  { value: 'Earned Leave', label: 'Earned Leave' },
];

export const LEAVE_STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];
