import { HRM_PERMISSIONS, hasPermission, stripScopeSuffix } from './permissions';

/**
 * Role registry for mobile workspace routing aligned with hrm-frontend/payroll-frontend.
 * `controller` remains dormant (removed on kernel) and is excluded from enabled mobile workspaces.
 */
export type RoleSlug =
  | 'admin'
  | 'hr-admin'
  | 'hr-director'
  | 'payroll-manager'
  | 'employee'
  | 'manager'
  | 'doctor'
  | 'controller';

export const ROLE_CODE_TO_SLUG: Record<string, RoleSlug> = {
  SUPER_ADMIN: 'admin',
  ORGANIZATION_ADMIN: 'admin',
  OWNER: 'admin',
  HR_ADMIN: 'hr-admin',
  HR_DIRECTOR: 'hr-director',
  PAYROLL_MANAGER: 'payroll-manager',
  PAYROLL_ADMIN: 'payroll-manager',
  OCCUPATIONAL_DOCTOR: 'doctor',
  EMPLOYEE: 'employee',
  PAYROLL_EMPLOYEE: 'employee',
  MANAGER: 'manager',
};

export const MANAGEMENT_FUNCTION_CODES = [
  'HR_ADMIN',
  'HR_DIRECTOR',
  'ACCOUNTANT',
  'PAYROLL_MANAGER',
  'OCCUPATIONAL_DOCTOR',
  'MANAGER',
  'RECRUITER',
] as const;

export const SINGLE_HOLDER_FUNCTION_CODES: readonly string[] = [
  'HR_ADMIN',
  'HR_DIRECTOR',
  'ACCOUNTANT',
  'PAYROLL_MANAGER',
  'OCCUPATIONAL_DOCTOR',
];

export type ManagementFunctionCode = (typeof MANAGEMENT_FUNCTION_CODES)[number];

/** Spaces enabled in the Android mobile app. `controller` stays intentionally dormant. */
export const MOBILE_ENABLED_SLUGS: ReadonlySet<RoleSlug> = new Set<RoleSlug>([
  'admin',
  'hr-admin',
  'hr-director',
  'payroll-manager',
  'manager',
  'doctor',
  'employee',
]);

/** Expo Router landing route per workspace slug. */
export const SPACE_HOME_ROUTES = {
  admin: '/(admin)',
  'hr-admin': '/(hr-admin)',
  'hr-director': '/(hr-director)',
  'payroll-manager': '/(payroll-manager)',
  manager: '/(manager)',
  doctor: '/(doctor)',
  employee: '/(employee)',
} as const satisfies Partial<Record<RoleSlug, string>>;

export type MobileHomeRoute = (typeof SPACE_HOME_ROUTES)[keyof typeof SPACE_HOME_ROUTES];

export const DEFAULT_ROLE_SLUG: RoleSlug = 'employee';

const SLUG_PRIORITY: readonly RoleSlug[] = [
  'admin',
  'hr-admin',
  'hr-director',
  'payroll-manager',
  'manager',
  'controller',
  'doctor',
  'employee',
];

export function normalizeRoleCode(code: string): string {
  return stripScopeSuffix(code);
}

const ROLE_LABELS_FR: Record<string, string> = {
  SUPER_ADMIN: 'Super Administrateur',
  ORGANIZATION_ADMIN: "Administrateur d'organisation",
  OWNER: 'Proprietaire',
  HR_ADMIN: 'Administrateur des Ressources Humaines',
  HR_DIRECTOR: 'Directeur des Ressources Humaines',
  PAYROLL_MANAGER: 'Gestionnaire de paie',
  PAYROLL_ADMIN: 'Administrateur Paie autonome',
  ACCOUNTANT: 'Comptable / Directeur Administratif et Financier',
  OCCUPATIONAL_DOCTOR: 'Médecin du travail',
  MANAGER: "Manager d'équipe",
  RECRUITER: 'Charge de recrutement',
  EMPLOYEE: 'Employé',
  PAYROLL_EMPLOYEE: 'Employé Paie',
  EMPLOYEE_ONLY: 'Employé uniquement',
  HR_CONTROLLER: 'Contrôleur de gestion des Ressources Humaines',
  admin: 'Super Administrateur',
  'hr-admin': 'Administrateur des Ressources Humaines',
  'hr-director': 'Directeur des Ressources Humaines',
  'payroll-manager': 'Gestionnaire de paie',
  manager: "Manager d'équipe",
  doctor: 'Médecin du travail',
  employee: 'Employé',
  controller: 'Contrôleur de gestion des Ressources Humaines',
  'super.admin': 'Super Administrateur',
  'hr.admin': 'Administrateur des Ressources Humaines',
  drh: 'Directeur des Ressources Humaines',
  payroll: 'Gestionnaire de paie',
  'payroll.standalone': 'Administrateur Paie autonome',
  recruiter: 'Charge de recrutement',
  accountant: 'Comptable / Directeur Administratif et Financier',
};

const ROLE_LABELS_EN: Record<string, string> = {
  SUPER_ADMIN: 'Super Administrator',
  ORGANIZATION_ADMIN: 'Organization Administrator',
  OWNER: 'Owner',
  HR_ADMIN: 'HR Administrator',
  HR_DIRECTOR: 'HR Director',
  PAYROLL_MANAGER: 'Payroll Manager',
  PAYROLL_ADMIN: 'Standalone Payroll Admin',
  ACCOUNTANT: 'Accountant / CFO',
  OCCUPATIONAL_DOCTOR: 'Occupational Doctor',
  MANAGER: 'Team Manager',
  RECRUITER: 'Recruiter',
  EMPLOYEE: 'Employee',
  PAYROLL_EMPLOYEE: 'Payroll Employee',
  EMPLOYEE_ONLY: 'Employee only',
  HR_CONTROLLER: 'HR Controller',
  admin: 'Super Administrator',
  'hr-admin': 'HR Administrator',
  'hr-director': 'HR Director',
  'payroll-manager': 'Payroll Manager',
  manager: 'Team Manager',
  doctor: 'Occupational Doctor',
  employee: 'Employee',
  controller: 'HR Controller',
  'super.admin': 'Super Administrator',
  'hr.admin': 'HR Administrator',
  drh: 'HR Director',
  payroll: 'Payroll Manager',
  'payroll.standalone': 'Standalone Payroll Admin',
  recruiter: 'Recruiter',
  accountant: 'Accountant / CFO',
};

/** Translate any KSM role code (with or without `#SCOPE`) or workspace slug into a real business title. */
export function getRoleDisplayLabel(codeOrSlug: string, lang: 'fr' | 'en' = 'fr'): string {
  const clean = normalizeRoleCode(codeOrSlug).trim();
  const table = lang === 'en' ? ROLE_LABELS_EN : ROLE_LABELS_FR;
  return table[clean] ?? table[clean.toUpperCase()] ?? clean;
}

export function roleCodeToSlug(code: string): RoleSlug | undefined {
  return ROLE_CODE_TO_SLUG[normalizeRoleCode(code)];
}

export function isManagementFunctionCode(code: string): code is ManagementFunctionCode {
  return (MANAGEMENT_FUNCTION_CODES as readonly string[]).includes(normalizeRoleCode(code));
}

export function hasPayrollWorkspaceAccess(
  permissions: readonly string[] | undefined | null,
): boolean {
  return hasPermission(permissions, [
    HRM_PERMISSIONS.PAYROLL_RUN,
    HRM_PERMISSIONS.PAYROLL_VALIDATE,
    HRM_PERMISSIONS.ACCOUNTING_POST,
  ]);
}

export function inferRoleSlugFromPermissions(
  permissions: readonly string[] | undefined | null,
): RoleSlug {
  if (!permissions || permissions.length === 0) return DEFAULT_ROLE_SLUG;
  const owned = new Set(permissions.map(stripScopeSuffix));
  const hasAll = (...perms: string[]): boolean => perms.every((perm) => owned.has(perm));

  if (hasAll(HRM_PERMISSIONS.TENANT_ADMIN)) return 'admin';
  if (hasAll(HRM_PERMISSIONS.EMPLOYEE_CREATE)) return 'hr-admin';
  if (hasAll(HRM_PERMISSIONS.PAYROLL_RUN)) return 'payroll-manager';
  if (hasAll(HRM_PERMISSIONS.LEAVE_APPROVE)) return 'manager';
  if (hasAll(HRM_PERMISSIONS.MEDICAL_CREATE)) return 'doctor';
  if (hasAll(HRM_PERMISSIONS.TRAINING_CREATE, HRM_PERMISSIONS.BUDGET_CREATE)) {
    return 'hr-director';
  }
  return 'employee';
}

function collectMappedSlugs(
  roles: readonly string[] | undefined | null,
  permissions?: readonly string[] | undefined | null,
): Set<RoleSlug> {
  const fromRoles = new Set<RoleSlug>();
  for (const code of roles ?? []) {
    const slug = roleCodeToSlug(code);
    if (slug) fromRoles.add(slug);
  }
  const hasPrivilegedFromRoles = [...fromRoles].some((slug) => slug !== 'employee');
  if (!hasPrivilegedFromRoles) {
    fromRoles.add(inferRoleSlugFromPermissions(permissions));
  }
  return fromRoles;
}

export function roleSlug(
  roles: readonly string[] | undefined | null,
  permissions?: readonly string[] | undefined | null,
): RoleSlug {
  const fromRoles = collectMappedSlugs(roles, permissions);
  return SLUG_PRIORITY.find((slug) => fromRoles.has(slug)) ?? DEFAULT_ROLE_SLUG;
}

export function isEmployeeAccount(
  roleCodes: readonly string[] | undefined,
  permissions: readonly string[] | undefined,
): boolean {
  return roleSlug(roleCodes, permissions) === 'employee';
}

export function canSelfServicePassword(
  roleCodes: readonly string[] | undefined,
  permissions: readonly string[] | undefined,
): boolean {
  return isEmployeeAccount(roleCodes, permissions);
}

/** The system administrator consults the HRM and payroll modules without changing any of them. */
export function isSystemAdmin(roles: readonly string[] | undefined | null): boolean {
  return (roles ?? []).some((role) => {
    const code = role.split('#')[0];
    return code === 'SUPER_ADMIN';
  });
}

/** Rôles dont l'administrateur système garde les droits d'écriture : employé et fonctions qu'il s'est données. */
export function writableRoleCodes(roles: readonly string[] | undefined | null): string[] {
  const held = (roles ?? [])
    .map((role) => role.split('#')[0] ?? role)
    .filter((code) => (MANAGEMENT_FUNCTION_CODES as readonly string[]).includes(code));
  return ['EMPLOYEE', ...held];
}

/**
 * Compute all entitled domain workspaces in privilege order.
 * Only accounts carrying EMPLOYEE (or unmapped operational accounts in fallback) include `employee`,
 * matching web `entitledSlugs` (dedicated non-employee accounts like SUPER_ADMIN stay focused).
 */
export function entitledSlugs(
  roles: readonly string[] | undefined | null,
  permissions?: readonly string[] | undefined | null,
): RoleSlug[] {
  // One workspace only: the system administrator consults, it does not act as an employee or HR.
  if (isSystemAdmin(roles)) return ['payroll-manager'];

  const fromRoles = collectMappedSlugs(roles, permissions);
  const privileged = SLUG_PRIORITY.filter((slug) => slug !== 'employee' && fromRoles.has(slug));

  if (!fromRoles.has('payroll-manager') && hasPayrollWorkspaceAccess(permissions)) {
    fromRoles.add('payroll-manager');
    if (!privileged.includes('payroll-manager')) privileged.push('payroll-manager');
  }

  const result = [...privileged];
  const hasExplicitEmployee = (roles ?? []).some((c) => normalizeRoleCode(c) === 'EMPLOYEE' || normalizeRoleCode(c) === 'PAYROLL_EMPLOYEE');
  if (fromRoles.has('employee') || hasExplicitEmployee) {
    if (!result.includes('employee')) result.push('employee');
  }
  if (result.length > 0) return result;

  return SLUG_PRIORITY.filter((slug) => fromRoles.has(slug));
}

/** Filter entitled domain workspaces down to those enabled in this mobile app build. */
export function entitledMobileSlugs(
  roles: readonly string[] | undefined | null,
  permissions?: readonly string[] | undefined | null,
): RoleSlug[] {
  return entitledSlugs(roles, permissions).filter((slug) => MOBILE_ENABLED_SLUGS.has(slug));
}

export function defaultSlug(
  roles: readonly string[] | undefined | null,
  permissions?: readonly string[] | undefined | null,
): RoleSlug {
  const mobileEntitled = entitledMobileSlugs(roles, permissions);
  if (mobileEntitled.length > 0) return mobileEntitled[0]!;
  return entitledSlugs(roles, permissions)[0] ?? DEFAULT_ROLE_SLUG;
}

export function resolveLandingSpace(
  roles: readonly string[] | undefined | null,
  permissions?: readonly string[] | undefined | null,
): { slug: RoleSlug; route: MobileHomeRoute | null; supported: boolean } {
  const primary = roleSlug(roles, permissions);
  if (MOBILE_ENABLED_SLUGS.has(primary)) {
    const route = SPACE_HOME_ROUTES[primary as keyof typeof SPACE_HOME_ROUTES] ?? null;
    if (route) return { slug: primary, route, supported: true };
  }
  const fallback = entitledMobileSlugs(roles, permissions)[0];
  if (fallback) {
    const route = SPACE_HOME_ROUTES[fallback as keyof typeof SPACE_HOME_ROUTES] ?? null;
    if (route) return { slug: fallback, route, supported: true };
  }
  return { slug: primary, route: null, supported: false };
}

export function roleHomePath(
  roles: readonly string[] | undefined | null,
  permissions?: readonly string[] | undefined | null,
): MobileHomeRoute | '/(auth)/login' {
  const resolved = resolveLandingSpace(roles, permissions);
  return resolved.route ?? '/(auth)/login';
}
