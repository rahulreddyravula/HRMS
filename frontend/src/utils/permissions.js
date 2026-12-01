import { ROLES } from './constants';

export const hasAnyRole = (role, allowedRoles = []) => {
  if (!role) return false;
  return allowedRoles.includes(role);
};

export const canManageEmployees = (role) => hasAnyRole(role, [ROLES.ADMIN, ROLES.HR]);

export const canViewEmployeeDirectory = (role) =>
  hasAnyRole(role, [ROLES.ADMIN, ROLES.HR, ROLES.MANAGER]);

export const canManageDepartments = (role) => hasAnyRole(role, [ROLES.ADMIN, ROLES.HR]);

export const canViewDepartmentRoster = (role) =>
  hasAnyRole(role, [ROLES.ADMIN, ROLES.HR, ROLES.MANAGER]);

export const canViewTeamAttendance = (role) =>
  hasAnyRole(role, [ROLES.ADMIN, ROLES.HR, ROLES.MANAGER]);

export const canCorrectAttendance = (role) => hasAnyRole(role, [ROLES.ADMIN, ROLES.HR]);

export const canReviewLeaves = (role) =>
  hasAnyRole(role, [ROLES.ADMIN, ROLES.HR, ROLES.MANAGER]);

export const canViewReports = (role) =>
  hasAnyRole(role, [ROLES.ADMIN, ROLES.HR, ROLES.MANAGER]);

export const canViewEmployeesReport = (role) =>
  hasAnyRole(role, [ROLES.ADMIN, ROLES.HR]);

export const canManageUsers = (role) => hasAnyRole(role, [ROLES.ADMIN, ROLES.HR]);

export const canViewAuditLogs = (role) => hasAnyRole(role, [ROLES.ADMIN]);

export const canCreateAdminRole = (role) => hasAnyRole(role, [ROLES.ADMIN]);

export const getDefaultDashboardPath = (role) => {
  switch (role) {
    case ROLES.ADMIN:
      return '/dashboard/admin';
    case ROLES.HR:
      return '/dashboard/hr';
    case ROLES.MANAGER:
      return '/dashboard/manager';
    case ROLES.EMPLOYEE:
    default:
      return '/dashboard/employee';
  }
};
