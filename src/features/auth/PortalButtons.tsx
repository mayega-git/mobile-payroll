import React, { useEffect, useState } from 'react';

import { isPortalLoginEnabled, signInWithPortal, type PortalSession } from '@/shared/api/sso';
import { PrimaryButton } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

/** Vrai quand le serveur mobile a le portail configuré : c'est alors la seule connexion. */
export function usePortalEnabled(baseUrl: string | undefined): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let current = true;
    void isPortalLoginEnabled(baseUrl).then((value) => {
      if (current) setEnabled(value);
    });
    return () => {
      current = false;
    };
  }, [baseUrl]);
  return enabled;
}

/** « Se connecter » et « Créer un compte » : le portail fait tout le parcours. */
export function PortalButtons({
  baseUrl,
  onSession,
}: {
  baseUrl?: string;
  onSession: (session: PortalSession) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async (prompt?: 'create') => {
    setBusy(true);
    setError(null);
    try {
      const session = await signInWithPortal(baseUrl, prompt);
      if (session) await onSession(session);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'La connexion n’a pas abouti. Recommencez.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {error ? (
        <Text testID="login-error-banner" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <PrimaryButton
        testID="sso-sign-in"
        label={busy ? 'Connexion…' : 'Se connecter avec Yowyob'}
        disabled={busy}
        onPress={() => void open()}
      />
      <PrimaryButton
        testID="sso-create"
        label="Créer un compte"
        variant="outline"
        disabled={busy}
        onPress={() => void open('create')}
      />
    </>
  );
}
