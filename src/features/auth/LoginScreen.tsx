import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { publicEnv } from '@/shared/lib/env';
import { fetchOrgSubscribedServices } from '@/shared/api/auth-api';
import type { PortalSession } from '@/shared/api/sso';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { colors } from '@/shared/ui/theme';
import { PrimaryButton, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { PortalButtons } from './PortalButtons';
import { useSession } from './session-context';

/** Same page as the web login: password, second factor and organisation are chosen on Yowyob One ID. */
export function LoginScreen() {
  const say = useWebMessages('auth');
  const side = useWebMessages('auth');
  const { i18n } = useTranslation();
  const apiBaseUrl = publicEnv.EXPO_PUBLIC_API_BASE_URL;
  const { setSession } = useSession();
  const [failed, setFailed] = useState(false);
  const language = i18n.language.startsWith('en') ? 'en' : 'fr';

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
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.language}>
          <PrimaryButton
            testID="toggle-language-button"
            variant="outline"
            label={language.toUpperCase()}
            onPress={() => void i18n.changeLanguage(language === 'fr' ? 'en' : 'fr')}
          />
        </View>
        <WhiteCard style={styles.card}>
          <Text accessibilityRole="header" style={styles.title}>{say('login.title')}</Text>
          <Text style={styles.subtitle}>{side('loginSide.subtitlePaie')}</Text>
          {failed ? <Text accessibilityRole="alert" style={styles.error}>{say('login.ssoFailed')}</Text> : null}
          <PortalButtons baseUrl={apiBaseUrl} onSession={complete} />
        </WhiteCard>
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 16 },
  language: { alignSelf: 'flex-end' },
  card: { gap: 12, padding: 20 },
  title: { fontSize: 28, fontWeight: '800', color: colors.textPrimary },
  subtitle: { fontSize: 14, color: colors.textSecondary },
  error: { fontSize: 14, color: colors.dangerText },
});
