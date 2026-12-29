import React, { useState } from 'react';

import { signInWithPortal, type PortalSession } from '@/shared/api/sso';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { PrimaryButton } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

/** The two entries of the web login page; the portal does the whole journey. */
export function PortalButtons({
  baseUrl,
  onSession,
}: {
  baseUrl?: string;
  onSession: (session: PortalSession) => Promise<void> | void;
}) {
  const say = useWebMessages('auth');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = async (prompt?: 'create') => {
    setBusy(true);
    setError(null);
    try {
      const session = await signInWithPortal(baseUrl, prompt);
      if (session) await onSession(session);
    } catch (cause) {
      // The server says why when it can ("not configured"); otherwise the web sentence.
      setError(cause instanceof Error && cause.message ? cause.message : say('login.ssoFailed'));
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
      <PrimaryButton testID="sso-sign-in" label={say('login.ssoConnect')} disabled={busy} onPress={() => void open()} />
      <PrimaryButton testID="sso-create" label={say('login.ssoCreate')} variant="outline" disabled={busy} onPress={() => void open('create')} />
    </>
  );
}
