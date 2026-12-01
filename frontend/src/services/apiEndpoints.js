export const API_ENDPOINTS = Object.freeze({
  HEALTH: '/health',
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
    CHANGE_PASSWORD: '/auth/change-password',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
  },
  USERS: {
    BASE: '/users',
    BY_ID: (id) => `/users/${id}`,
    STATUS: (id) => `/users/${id}/status`,
    ROLE: (id) => `/users/${id}/role`,
  },
  EMPLOYEES: {
    BASE: '/employees',
    BY_ID: (id) => `/employees/${id}`,
  },
  DEPARTMENTS: {
    BASE: '/departments',
    BY_ID: (id) => `/departments/${id}`,
    HEAD: (id) => `/departments/${id}/head`,
    EMPLOYEES: (id) => `/departments/${id}/employees`,
  },
  ATTENDANCE: {
    BASE: '/attendance',
    MY: '/attendance/my',
    CHECK_IN: '/attendance/check-in',
    CHECK_OUT: '/attendance/check-out',
    BY_ID: (id) => `/attendance/${id}`,
  },
  LEAVES: {
    BASE: '/leaves',
    MY: '/leaves/my',
    BY_ID: (id) => `/leaves/${id}`,
    APPROVE: (id) => `/leaves/${id}/approve`,
    REJECT: (id) => `/leaves/${id}/reject`,
    CANCEL: (id) => `/leaves/${id}/cancel`,
  },
  DASHBOARD: {
    ADMIN: '/dashboard/admin',
    HR: '/dashboard/hr',
    MANAGER: '/dashboard/manager',
    EMPLOYEE: '/dashboard/employee',
  },
  NOTIFICATIONS: {
    BASE: '/notifications',
    READ: (id) => `/notifications/${id}/read`,
    READ_ALL: '/notifications/read-all',
  },
  REPORTS: {
    ATTENDANCE: '/reports/attendance',
    EMPLOYEES: '/reports/employees',
    LEAVES: '/reports/leaves',
  },
  AUDIT_LOGS: {
    BASE: '/audit-logs',
  },
});
