import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { apiRequest, setRuntimeTokens } from './client';
import type { SessionUser, WorkspaceContext } from '@/shared/types/auth';


/**
 * Connexion par le portail Yowyob : le navigateur passe par le serveur mobile, qui parle au portail
 * et au Noyau. L'application ne voit ni mot de passe, ni clé, ni jeton du Noyau.
 */
export type PortalSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  user: SessionUser;
  workspace?: WorkspaceContext;
  forcePasswordChange: boolean;
};

const appRedirect = () => Linking.createURL('sso');

export async function isPortalLoginEnabled(baseUrl?: string): Promise<boolean> {
  try {
    const config = await apiRequest<{ enabled?: boolean }>('/api/auth/sso/config', { skipAuth: true, baseUrl });
    return config?.enabled === true;
  } catch {
    return false;
  }
}

/** null : la personne a refermé le navigateur. */
export async function signInWithPortal(baseUrl?: string, prompt?: 'login' | 'create'): Promise<PortalSession | null> {
  const redirect = appRedirect();
  const { url, secret } = await apiRequest<{ url: string; secret: string }>('/api/auth/sso/prepare', {
    method: 'POST',
    skipAuth: true,
    baseUrl,
    body: { appRedirect: redirect, ...(prompt ? { prompt } : {}) },
  });
  const outcome = await WebBrowser.openAuthSessionAsync(url, redirect);
  if (outcome.type !== 'success') return null;
  const code = Linking.parse(outcome.url).queryParams?.code;
  if (typeof code !== 'string') throw new Error('La connexion n’a pas abouti. Recommencez.');
  const session = await apiRequest<PortalSession>('/api/auth/sso/exchange', {
    method: 'POST',
    skipAuth: true,
    baseUrl,
    body: { code, secret },
  });
  setRuntimeTokens({ accessToken: session.accessToken, refreshToken: session.refreshToken });
  return session;
}

/** Ferme aussi la session du portail, sinon « Se connecter » reconnecterait sans rien demander. */
export async function signOutFromPortal(baseUrl?: string): Promise<void> {
  const redirect = appRedirect();
  const { url } = await apiRequest<{ url: string | null }>(
    `/api/auth/sso/logout-url?appRedirect=${encodeURIComponent(redirect)}`,
    { skipAuth: true, baseUrl },
  );
  if (url) await WebBrowser.openAuthSessionAsync(url, redirect);
}
