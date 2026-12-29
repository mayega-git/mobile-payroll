/** Authenticated user claims cached on the client (never stored raw in SecureStore when size > 2 KB). */
export type SessionUser = {
  userId: string;
  actorId: string;
  tenantId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  fullName: string;
  permissions: string[];
  roles: string[];
};

export type WorkspaceContext = {
  tenantId: string;
  tenantName?: string;
  organizationId: string;
  organizationName?: string;
  agencyId?: string;
  agencyName?: string;
  /** Uppercase subscribed service codes (e.g. `['HRM', 'PAYROLL']` or `['PAYROLL']`). */
  subscribedServices?: string[];
};

/**
 * Client-side session representation for mobile.
 * Web-only cookie/CSRF fields are omitted; credentials reside in OS Keystore via expo-secure-store (Lot 2).
 */
export type MobileSession = {
  /** Session ouverte par le portail Yowyob. */
  sso?: boolean;
  expiresAt: number; // epoch seconds
  user: SessionUser;
  workspace?: WorkspaceContext;
  forcePasswordChange?: boolean;
  hrmNeedsReconnect?: boolean;
};
