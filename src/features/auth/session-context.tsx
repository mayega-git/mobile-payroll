import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { logoutFromBff } from '@/shared/api/auth-api';
import { setOnUnauthorizedHandler } from '@/shared/api/client';
import { signOutFromPortal } from '@/shared/api/sso';
import { APP_SPACES } from '@/shared/lib/app-scope';
import { hasAllPermissions, hasAnyRole, hasPermission } from '@/shared/lib/permissions';
import { entitledMobileSlugs, SPACE_HOME_ROUTES } from '@/shared/lib/roles';
import type { MobileSession } from '@/shared/types/auth';

type SessionContextValue = {
  session: MobileSession | null;
  isAuthenticated: boolean;
  setSession: (next: MobileSession | null) => void;
};

const SessionContext = createContext<SessionContextValue>({
  session: null,
  isAuthenticated: false,
  setSession: () => undefined,
});

type SessionProviderProps = {
  children: React.ReactNode;
  initialSession?: MobileSession | null;
};

/**
 * In-memory session container for route guards and UI capability checks.
 * SecureStore hydration, token refresh and biometric unlock will attach here in Lot 2.
 */
export function SessionProvider({ children, initialSession = null }: SessionProviderProps) {
  const [session, setState] = useState<MobileSession | null>(initialSession);

  // Point unique de déconnexion : tous les écrans font setSession(null).
  const setSession = useCallback(
    (next: MobileSession | null) => {
      if (!next && session?.sso) {
        void logoutFromBff()
          .then(() => signOutFromPortal())
          .catch(() => undefined);
      }
      setState(next);
    },
    [session],
  );

  useEffect(() => {
    setOnUnauthorizedHandler(() => setState(null));
    return () => setOnUnauthorizedHandler(null);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      session,
      isAuthenticated: session !== null,
      setSession,
    }),
    [session, setSession],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  return useContext(SessionContext);
}

/** True when current session holds any permission in `required` (ignores scope suffix). */
export function useCan(required: string | readonly string[]): boolean {
  const { session } = useSession();
  return hasPermission(session?.user.permissions, required);
}

/** True only when current session holds every permission in `required`. */
export function useCanAll(required: readonly string[]): boolean {
  const { session } = useSession();
  return hasAllPermissions(session?.user.permissions, required);
}

/** True when current session carries any role in `roles` (ignores scope suffix). */
export function useHasRole(roles: string | readonly string[]): boolean {
  const { session } = useSession();
  return hasAnyRole(session?.user.roles, roles);
}

/** True for a payroll-only organization (no HRM subscription). */
export function useIsStandalone(): boolean {
  const { session } = useSession();
  return !(session?.workspace?.subscribedServices ?? ['HRM']).includes('HRM');
}

export function useEntitledMobileSpaces() {
  const { session } = useSession();
  return useMemo(() => {
    if (!session) return [];
    return entitledMobileSlugs(session.user.roles, session.user.permissions).filter((slug) =>
      APP_SPACES.includes(slug),
    );
  }, [session]);
}

export function useLandingRoute() {
  const { session } = useSession();
  const spaces = useEntitledMobileSpaces();
  return useMemo(() => {
    if (!session) return { slug: null, route: '/(auth)/login' as const };
    const slug = spaces[0];
    if (!slug) return { slug: null, route: '/wrong-app' as const };
    return { slug, route: SPACE_HOME_ROUTES[slug as keyof typeof SPACE_HOME_ROUTES] };
  }, [session, spaces]);
}
