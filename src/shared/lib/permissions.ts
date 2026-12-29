/**
 * Canonical HRM & Administration permission strings aligned with backend/BFF contracts.
 * KSM serializes scoped grants with a `#SCOPE:<id>` suffix; comparisons strip that suffix.
 */
export const HRM_PERMISSIONS = {
  TENANT_ADMIN: 'tenant:admin',
  IAM_ADMIN: 'iam:admin',
  SYSTEM_ADMIN: 'system:admin',
  ACCOUNTING_POST: 'accounting:post',

  ADMIN_USERS_READ: 'administration:users:read',
  ADMIN_ROLES_READ: 'administration:roles:read',
  ADMIN_ROLES_ASSIGN: 'administration:roles:assign',
  ADMIN_AUDIT_READ: 'administration:audit:read',
  ORGANIZATIONS_READ: 'organizations:read',
  ORGANIZATIONS_MANAGE: 'organizations:manage',

  EMPLOYEE_READ: 'hrm:employee:read',
  EMPLOYEE_UPDATE: 'hrm:employee:update',
  EMPLOYEE_SUSPEND: 'hrm:employee:suspend',
  EMPLOYEE_TERMINATE: 'hrm:employee:terminate',
  EMPLOYEE_REACTIVATE: 'hrm:employee:reactivate',
  EMPLOYEE_CREATE: 'hrm:employee:create',

  DEPENDENT_READ: 'hrm:dependent:read',
  DEPENDENT_CREATE: 'hrm:dependent:create',

  CONTRACT_READ: 'hrm:contract:read',
  CONTRACT_CREATE: 'hrm:contract:create',
  CONTRACT_UPDATE: 'hrm:contract:update',

  LEAVE_READ: 'hrm:leave:read',
  LEAVE_CREATE: 'hrm:leave:create',
  LEAVE_APPROVE: 'hrm:leave:approve',

  TIMESHEET_READ: 'hrm:timesheet:read',
  TIMESHEET_CREATE: 'hrm:timesheet:create',
  TIMESHEET_VALIDATE: 'hrm:timesheet:validate',

  EXPENSE_READ: 'hrm:expense:read',
  EXPENSE_CREATE: 'hrm:expense:create',
  EXPENSE_MANAGE: 'hrm:expense:manage',

  LOAN_READ: 'hrm:loan:read',
  LOAN_CREATE: 'hrm:loan:create',
  LOAN_APPROVE: 'hrm:loan:approve',

  MISSION_READ: 'hrm:mission:read',
  MISSION_CREATE: 'hrm:mission:create',
  MISSION_ACCEPT: 'hrm:mission:accept',
  MISSION_MANAGE: 'hrm:mission:manage',

  RECRUITMENT_READ: 'hrm:recruitment:read',
  RECRUITMENT_CREATE: 'hrm:recruitment:create',
  RECRUITMENT_MANAGE: 'hrm:recruitment:manage',
  ONBOARDING_READ: 'hrm:onboarding:read',
  ONBOARDING_MANAGE: 'hrm:onboarding:manage',

  TRAINING_READ: 'hrm:training:read',
  TRAINING_REQUEST: 'hrm:training:request',
  TRAINING_CREATE: 'hrm:training:create',
  TRAINING_MANAGE: 'hrm:training:manage',

  BUDGET_READ: 'hrm:budget:read',
  BUDGET_CREATE: 'hrm:budget:create',

  REVIEW_READ: 'hrm:review:read',
  REVIEW_CREATE: 'hrm:review:create',
  REVIEW_MANAGE: 'hrm:review:manage',

  SKILL_READ: 'hrm:skill:read',
  SKILL_MANAGE: 'hrm:skill:manage',

  DECLARATION_READ: 'hrm:declaration:read',
  DECLARATION_MANAGE: 'hrm:declaration:manage',

  KPI_READ: 'hrm:kpi:read',
  KPI_CREATE: 'hrm:kpi:create',

  MEDICAL_READ: 'hrm:medical:read',
  MEDICAL_CREATE: 'hrm:medical:create',
  MEDICAL_FITNESS: 'hrm:medical:fitness',

  PAYROLL_READ: 'hrm:payroll:read',
  PAYROLL_VALIDATE: 'hrm:payroll:validate',
  PAYROLL_RUN: 'hrm:payroll:run',
} as const;

export type HrmPermission = (typeof HRM_PERMISSIONS)[keyof typeof HRM_PERMISSIONS];

/** Strip any `#SCOPE:<id>` suffix from a serialized permission or role code. */
export function stripScopeSuffix(code: string): string {
  const idx = code.indexOf('#');
  return idx === -1 ? code : code.slice(0, idx);
}

const ADMINISTRATION_SUPERSETS = new Set<string>([
  HRM_PERMISSIONS.TENANT_ADMIN,
  HRM_PERMISSIONS.IAM_ADMIN,
  HRM_PERMISSIONS.SYSTEM_ADMIN,
]);

/** True when `grantedPermissions` contains at least one permission in `required` (handling administration:* supersets). */
export function hasPermission(
  grantedPermissions: readonly string[] | undefined | null,
  required: string | readonly string[],
): boolean {
  if (!grantedPermissions || grantedPermissions.length === 0) return false;
  const owned = new Set(grantedPermissions.map(stripScopeSuffix));
  const list = Array.isArray(required) ? required : [required];
  const hasAdminSuperset = [...ADMINISTRATION_SUPERSETS].some((p) => owned.has(p));
  return list.some((perm) => owned.has(perm) || (perm.startsWith('administration:') && hasAdminSuperset));
}

/** True only when `grantedPermissions` contains every permission in `required`. */
export function hasAllPermissions(
  grantedPermissions: readonly string[] | undefined | null,
  required: readonly string[],
): boolean {
  if (!grantedPermissions || grantedPermissions.length === 0) return false;
  return required.every((perm) => hasPermission(grantedPermissions, perm));
}

/** True when `assignedRoles` contains at least one role code matching `required` (ignoring scope). */
export function hasAnyRole(
  assignedRoles: readonly string[] | undefined | null,
  required: string | readonly string[],
): boolean {
  if (!assignedRoles || assignedRoles.length === 0) return false;
  const owned = new Set(assignedRoles.map(stripScopeSuffix));
  const list = Array.isArray(required) ? required : [required];
  return list.some((role) => owned.has(role));
}
