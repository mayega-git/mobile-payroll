import { router } from 'expo-router';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { fetchOrgSubscribedServices } from '@/shared/api/auth-api';
import type { PortalSession } from '@/shared/api/sso';
import { useWebMessages } from '@/shared/i18n/useWebMessages';
import { publicEnv } from '@/shared/lib/env';
import { BrandMark } from '@/shared/ui/Brand';
import { Icon } from '@/shared/ui/Icon';
import { ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, radius, spacing } from '@/shared/ui/theme';

import { PortalButtons } from './PortalButtons';
import { useSession } from './session-context';

/** Password, second factor and organisation are chosen on Yowyob One ID, as on the web. */
export function LoginScreen() {
  const say = useWebMessages('auth');
  const { setSession } = useSession();
  const apiBaseUrl = publicEnv.EXPO_PUBLIC_API_BASE_URL;
  const [failed, setFailed] = useState(false);
  const { i18n } = useTranslation();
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
      <ScrollView contentContainerStyle={[styles.scroll, styles.page]} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <Pressable
            testID="toggle-language-button"
            accessibilityRole="button"
            onPress={() => void i18n.changeLanguage(language === 'fr' ? 'en' : 'fr')}
            style={styles.langPill}>
            <Icon name="language-outline" size={14} color={colors.primary} />
            <Text style={styles.langText}>{language.toUpperCase()}</Text>
          </Pressable>
        </View>

        <View style={styles.centre}>
          <View style={styles.brandRow}>
            <BrandMark />
            <Text style={styles.brand}>Yowyob Paie</Text>
          </View>
          <WhiteCard style={styles.card}>
            <Text accessibilityRole="header" style={styles.title}>{say('login.title')}</Text>
            <Text style={styles.subtitle}>{say('loginSide.subtitlePaie')}</Text>
            {failed ? (
              <Text testID="login-error-banner" accessibilityRole="alert" style={styles.error}>
                {say('login.ssoFailed')}
              </Text>
            ) : null}
            <PortalButtons baseUrl={apiBaseUrl} onSession={complete} />
          </WhiteCard>
        </View>
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.lg },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brand: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
  title: { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  card: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.md },
  error: { fontSize: 14, color: colors.dangerText },
  page: { flexGrow: 1 },
  centre: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  subtitle: { fontSize: 15, lineHeight: 22, color: colors.textSecondary },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  langPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfacePeach,
  },
  langText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
});
