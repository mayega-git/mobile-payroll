import { HttpError } from '../types/api';

export type LoginErrorKey =
  | 'invalidCredentials'
  | 'tooManyAttempts'
  | 'emailNotVerified'
  | 'identityReminder'
  | 'noAccess'
  | 'spaceDisabled'
  | 'accessDenied'
  | 'serviceUnavailable'
  | 'selectionExpired'
  | 'mfaInvalidCode'
  | 'mfaExpired';

const BY_CODE: Record<string, LoginErrorKey> = {
  AUTH_INVALID_CREDENTIALS: 'invalidCredentials',
  AUTH_THROTTLED_PRINCIPAL: 'tooManyAttempts',
  AUTH_THROTTLED_IP: 'tooManyAttempts',
  EMAIL_NOT_VERIFIED: 'emailNotVerified',
  EMAIL_VERIFICATION_REQUIRED: 'emailNotVerified',
  AUTH_YOWYOB_IDENTITY_REMINDER_SENT: 'identityReminder',
  NO_ACCESSIBLE_CONTEXT: 'noAccess',
  TENANT_SPACE_DISABLED: 'spaceDisabled',
  TENANT_REQUEST_QUOTA_EXCEEDED: 'serviceUnavailable',
  TENANT_REQUEST_QUOTA_UNAVAILABLE: 'serviceUnavailable',
  MFA_CHALLENGE_EXPIRED: 'mfaExpired',
};

export type LoginStage = 'credentials' | 'selection' | 'mfa';

export function loginErrorKey(cause: unknown, stage: LoginStage): LoginErrorKey {
  if (!(cause instanceof HttpError)) return 'serviceUnavailable';
  const known = cause.errorCode ? BY_CODE[cause.errorCode] : undefined;
  if (known) return known;
  if (cause.status === 429) return 'tooManyAttempts';
  if (cause.status >= 500) return 'serviceUnavailable';
  if (stage === 'mfa') return cause.status === 410 ? 'mfaExpired' : 'mfaInvalidCode';
  if (stage === 'selection') return cause.status === 403 ? 'accessDenied' : 'selectionExpired';
  if (cause.status === 403) return 'accessDenied';
  return 'invalidCredentials';
}
