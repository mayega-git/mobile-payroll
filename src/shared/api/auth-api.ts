import { apiRequest, clearRuntimeTokens } from './client';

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
