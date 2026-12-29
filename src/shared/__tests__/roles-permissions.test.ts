import { hasAllPermissions, hasPermission, HRM_PERMISSIONS } from '../lib/permissions';
import {
  entitledMobileSlugs,
  entitledSlugs,
  getRoleDisplayLabel,
  isEmployeeAccount,
  normalizeRoleCode,
  resolveLandingSpace,
  roleCodeToSlug,
  roleHomePath,
  roleSlug,
} from '../lib/roles';

describe('rôles & permissions domain model', () => {
  it('normalizes scoped rôle codes and maps to all enabled workspace slugs', () => {
    expect(normalizeRoleCode('HR_ADMIN#ORGANIZATION:org-1')).toBe('HR_ADMIN');
    expect(normalizeRoleCode('HR_DIRECTOR#ORGANIZATION:org-1')).toBe('HR_DIRECTOR');
    expect(normalizeRoleCode('EMPLOYEE#AGENCY:ag-1#EXTRA')).toBe('EMPLOYEE');
    expect(roleCodeToSlug('HR_ADMIN#ORGANIZATION:org-1')).toBe('hr-admin');
    expect(roleCodeToSlug('HR_DIRECTOR#ORGANIZATION:org-1')).toBe('hr-director');
    expect(roleCodeToSlug('PAYROLL_MANAGER#ORGANIZATION:org-1')).toBe('payroll-manager');
    expect(roleCodeToSlug('MANAGER#ORGANIZATION:org-1')).toBe('manager');
    expect(roleCodeToSlug('OCCUPATIONAL_DOCTOR#ORGANIZATION:org-1')).toBe('doctor');
    expect(roleCodeToSlug('EMPLOYEE#ORGANIZATION:org-1')).toBe('employee');
    expect(roleCodeToSlug('PAYROLL_EMPLOYEE#ORGANIZATION:org-1')).toBe('employee');
  });

  it('computes mobile landing routes for all operational and admin rôles', () => {
    expect(
      entitledMobileSlugs(['HR_ADMIN#ORGANIZATION:org-1'], [HRM_PERMISSIONS.EMPLOYEE_READ]),
    ).toEqual(['hr-admin']);

    expect(
      entitledMobileSlugs(
        ['HR_ADMIN#ORGANIZATION:org-1', 'EMPLOYEE#ORGANIZATION:org-1'],
        [HRM_PERMISSIONS.EMPLOYEE_READ],
      ),
    ).toEqual(['hr-admin', 'employee']);

    expect(roleHomePath(['HR_DIRECTOR#ORGANIZATION:org-1'], [])).toBe('/(hr-director)');
    expect(roleHomePath(['MANAGER#ORGANIZATION:org-1'], [])).toBe('/(manager)');
    expect(roleHomePath(['PAYROLL_MANAGER#ORGANIZATION:org-1'], [])).toBe('/(payroll-manager)');
    expect(roleHomePath(['OCCUPATIONAL_DOCTOR#ORGANIZATION:org-1'], [])).toBe('/(doctor)');
    expect(roleHomePath(['SUPER_ADMIN#TENANT'], [HRM_PERMISSIONS.TENANT_ADMIN])).toBe('/(admin)');
    expect(roleHomePath(['EMPLOYEE#ORGANIZATION:org-1'], [HRM_PERMISSIONS.LEAVE_CREATE])).toBe(
      '/(employee)',
    );
  });

  it('infers workspace from permissions including accountant payroll access', () => {
    expect(
      roleSlug([], [`${HRM_PERMISSIONS.EMPLOYEE_CREATE}#ORGANIZATION:org-1`]),
    ).toBe('hr-admin');

    expect(
      entitledSlugs(['EMPLOYEE'], [`${HRM_PERMISSIONS.ACCOUNTING_POST}#ORGANIZATION:org-1`]),
    ).toEqual(['payroll-manager', 'employee']);
  });

  it('enables mobile admin workspace and resolves landing', () => {
    const landing = resolveLandingSpace(['SUPER_ADMIN#TENANT'], [HRM_PERMISSIONS.TENANT_ADMIN]);
    expect(landing).toEqual({ slug: 'admin', route: '/(admin)', supported: true });
  });

  it('translates raw rôle codes into human-readable labels', () => {
    expect(getRoleDisplayLabel('HR_ADMIN#ORGANIZATION:org-1')).toBe('Administrateur des Ressources Humaines');
    expect(getRoleDisplayLabel('HR_DIRECTOR')).toBe('Directeur des Ressources Humaines');
    expect(getRoleDisplayLabel('hr.admin')).toBe('Administrateur des Ressources Humaines');
    expect(getRoleDisplayLabel('drh', 'en')).toBe('HR Director');
    expect(getRoleDisplayLabel('HR_CONTROLLER')).toBe('Contrôleur de gestion des Ressources Humaines');
  });

  it('checks bare, scoped, and administration superset permissions accurately', () => {
    const perms = [
      `${HRM_PERMISSIONS.LEAVE_CREATE}#ORGANIZATION:org-1`,
      `${HRM_PERMISSIONS.LEAVE_READ}#ORGANIZATION:org-1`,
    ];
    expect(hasPermission(perms, HRM_PERMISSIONS.LEAVE_CREATE)).toBe(true);
    expect(hasPermission(perms, HRM_PERMISSIONS.LEAVE_APPROVE)).toBe(false);
    expect(hasPermission([HRM_PERMISSIONS.TENANT_ADMIN], HRM_PERMISSIONS.ADMIN_ROLES_READ)).toBe(true);
    expect(
      hasAllPermissions(perms, [HRM_PERMISSIONS.LEAVE_CREATE, HRM_PERMISSIONS.LEAVE_READ]),
    ).toBe(true);
    expect(
      hasAllPermissions(perms, [HRM_PERMISSIONS.LEAVE_CREATE, HRM_PERMISSIONS.LEAVE_APPROVE]),
    ).toBe(false);
    expect(isEmployeeAccount(['EMPLOYEE#ORGANIZATION:org-1'], perms)).toBe(true);
    expect(
      isEmployeeAccount(['HR_ADMIN#ORGANIZATION:org-1'], [HRM_PERMISSIONS.EMPLOYEE_CREATE]),
    ).toBe(false);
  });
});
