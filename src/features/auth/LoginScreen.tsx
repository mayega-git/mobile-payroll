import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { fetchOrgSubscribedServices } from '@/shared/api/auth-api';
import type { PortalSession } from '@/shared/api/sso';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { publicEnv } from '@/shared/lib/env';
import { BrandMark } from '@/shared/ui/Brand';
import { ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing } from '@/shared/ui/theme';

import { PortalButtons } from './PortalButtons';
import { useSession } from './session-context';

/** Password, second factor and organisation are chosen on Yowyob One ID, as on the web. */
export function LoginScreen() {
  const say = useWebMessages('auth');
  const { setSession } = useSession();
  const apiBaseUrl = publicEnv.EXPO_PUBLIC_API_BASE_URL;
  const [failed, setFailed] = useState(false);

  const complete = async (result: PortalSession) => {
    setFailed(false);
    try {
      const services = await fetchOrgSubscribedServices(apiBaseUrl);
      setSession({
        expiresAt: result.expiresAt,
        user: result.user,
        workspace: result.workspace ? { ...result.workspace, subscribedServices: services } : undefined,
        forcePasswordChange: result.forcePasswordChange,
        sso: true,
      });
      router.replace('/');
    } catch {
      setFailed(true);
    }
  };

  return (
    <ScreenFrame testID="login-screen">
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.brandRow}>
          <BrandMark />
          <Text style={styles.brand}>Yowyob Paie</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>
          Gestion de la paie
        </Text>
        <WhiteCard style={styles.card}>
          {failed ? (
            <Text testID="login-error-banner" accessibilityRole="alert" style={styles.error}>
              {say('login.ssoFailed')}
            </Text>
          ) : null}
          <PortalButtons baseUrl={apiBaseUrl} onSession={complete} />
        </WhiteCard>
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.lg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brand: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
  title: { fontSize: 30, fontWeight: '800', color: colors.textPrimary },
  card: { gap: spacing.sm },
  error: { fontSize: 14, color: colors.dangerText },
});
