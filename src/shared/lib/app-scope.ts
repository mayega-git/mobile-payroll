import type { RoleSlug } from './roles';

/** Workspaces served by this application. */
export const APP_SPACES: readonly RoleSlug[] = ['payroll-manager'];

/** Application that serves the other workspaces. */
export const SIBLING_APP_NAME = 'Yowyob HRM';
