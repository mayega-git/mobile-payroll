import type { SessionUser, WorkspaceContext } from '@/shared/types/auth';

import { apiRequest, clearRuntimeTokens, setRuntimeTokens } from './client';

export type DiscoveredAuthContext = {
  contextId: string;
  tenantId: string;
  userId: string;
  actorId: string;
  organizations: {
    organizationId: string;
    tenantId: string;
    organizationName?: string;
    organizationCode?: string;
    agencyId?: string;
    agencyName?: string;
    roleCodes?: string[];
  }[];
};

export type LoginStepResult =
  | {
      step: 'select_context';
      selectionToken: string;
      contexts: DiscoveredAuthContext[];
    }
  | {
      step: 'mfa';
      challengeId: string;
      channel: string;
      expiresInSeconds: number;
    }
  | {
      step: 'authenticated' | 'change_password';
      accessToken: string;
      refreshToken: string;
      expiresAt: number;
      user: SessionUser;
      workspace?: WorkspaceContext;
      forcePasswordChange: boolean;
    };

export async function loginWithPassword(
  email: string,
  password: string,
  baseUrl?: string,
): Promise<LoginStepResult> {
  const res = await apiRequest<LoginStepResult>('/api/auth/login', {
    method: 'POST',
    skipAuth: true,
    baseUrl,
    body: { email, password },
  });
  if (res.step === 'authenticated' || res.step === 'change_password') {
    setRuntimeTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
  }
  return res;
}

export async function selectAuthContext(
  selectionToken: string,
  contextId: string,
  organizationId?: string,
  baseUrl?: string,
): Promise<LoginStepResult> {
  const res = await apiRequest<LoginStepResult>('/api/auth/select-context', {
    method: 'POST',
    skipAuth: true,
    baseUrl,
    body: { selectionToken, contextId, ...(organizationId ? { organizationId } : {}) },
  });
  if (res.step === 'authenticated' || res.step === 'change_password') {
    setRuntimeTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
  }
  return res;
}

export async function confirmMfaCode(
  challengeId: string,
  code: string,
  baseUrl?: string,
): Promise<Extract<LoginStepResult, { step: 'authenticated' | 'change_password' }>> {
  const res = await apiRequest<
    Extract<LoginStepResult, { step: 'authenticated' | 'change_password' }>
  >('/api/auth/login/mfa', {
    method: 'POST',
    skipAuth: true,
    baseUrl,
    body: { challengeId, code },
  });
  setRuntimeTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
  return res;
}

export async function fetchOrgSubscribedServices(baseUrl?: string): Promise<string[]> {
  try {
    const res = await apiRequest<{
      subscribedServices?: string[];
      effectiveServices?: string[];
    }>('/api/organization/services', { baseUrl });
    return res.effectiveServices ?? res.subscribedServices ?? ['HRM'];
  } catch {
    return ['HRM'];
  }
}

export async function logoutFromBff(baseUrl?: string): Promise<void> {
  try {
    await apiRequest('/api/auth/logout', { method: 'POST', baseUrl });
  } catch {
    // Best-effort revocation; always clear local tokens
  } finally {
    clearRuntimeTokens();
  }
}

export async function acceptOrgInvitationApi(
  token: string,
  baseUrl?: string,
): Promise<{ organizationId?: string; email?: string }> {
  return apiRequest('/api/org/invitations/accept', {
    method: 'POST',
    skipAuth: true,
    baseUrl,
    body: { token },
  });
}
