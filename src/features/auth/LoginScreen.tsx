import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  confirmMfaCode,
  fetchOrgSubscribedServices,
  loginWithPassword,
  organisationChoices,
  selectAuthContext,
  type LoginStepResult,
} from '@/shared/api/auth-api';
import { publicEnv } from '@/shared/lib/env';
import { HttpError } from '@/shared/types/api';
import { BrandMark } from '@/shared/ui/Brand';
import { PrimaryButton, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text, TextInput } from '@/shared/ui/Text';
import { colors, radius, spacing, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

import { PortalButtons, usePortalEnabled } from './PortalButtons';
import { useSession } from './session-context';

export function describeLoginError(error: unknown, apiBaseUrl: string): string {
  if (!(error instanceof HttpError)) {
    return `Serveur injoignable (${apiBaseUrl}). Vérifiez que le téléphone et l’ordinateur sont sur le même réseau.`;
  }
  if (error.errorCode === 'AUTH_YOWYOB_IDENTITY_REMINDER_SENT') {
    return 'Connectez-vous avec votre identifiant, pas avec votre adresse e-mail.';
  }
  return error.message;
}

type Step =
  | { kind: 'password' }
  | { kind: 'context'; selectionToken: string; contexts: Extract<LoginStepResult, { step: 'select_context' }>['contexts'] }
  | { kind: 'mfa'; challengeId: string };

export function LoginScreen() {
  const { setSession } = useSession();
  const apiBaseUrl = publicEnv.EXPO_PUBLIC_API_BASE_URL;
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'password' });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const portal = usePortalEnabled(apiBaseUrl);

  const handle = async (result: LoginStepResult) => {
    if (result.step === 'select_context') {
      setStep({ kind: 'context', selectionToken: result.selectionToken, contexts: result.contexts });
    } else if (result.step === 'mfa') {
      setStep({ kind: 'mfa', challengeId: result.challengeId });
    } else {
      const services = await fetchOrgSubscribedServices();
      setSession({
        expiresAt: result.expiresAt,
        user: result.user,
        workspace: result.workspace ? { ...result.workspace, subscribedServices: services } : undefined,
        forcePasswordChange: result.forcePasswordChange,
        sso: portal,
      });
      router.replace('/');
    }
  };

  const run = async (request: () => Promise<LoginStepResult>) => {
    setError(null);
    setLoading(true);
    try {
      await handle(await request());
    } catch (failure) {
      setError(describeLoginError(failure, apiBaseUrl));
    } finally {
      setLoading(false);
    }
  };

  const submit = () => {
    if (!identifier.trim() || !password) {
      setError('Saisissez votre identifiant et votre mot de passe.');
      return;
    }
    void run(() => loginWithPassword(identifier.trim(), password));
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
        {portal ? (
          <WhiteCard style={styles.card}>
            <PortalButtons baseUrl={apiBaseUrl} onSession={handle} />
          </WhiteCard>
        ) : (
          <WhiteCard style={styles.card}>
            {error ? (
              <Text testID="login-error-banner" accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            {step.kind === 'password' ? (
              <>
                <Text style={styles.label}>Identifiant ou e-mail</Text>
                <TextInput
                  testID="login-email-input"
                  accessibilityLabel="Identifiant ou e-mail"
                  value={identifier}
                  onChangeText={setIdentifier}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />
                <Text style={styles.label}>Mot de passe</Text>
                <TextInput
                  testID="login-password-input"
                  accessibilityLabel="Mot de passe"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoCapitalize="none"
                  style={styles.input}
                />
                <PrimaryButton
                  testID="login-submit-btn"
                  label={loading ? 'Connexion…' : 'Se connecter'}
                  disabled={loading}
                  onPress={submit}
                />
              </>
            ) : step.kind === 'context' ? (
              <>
                <Text style={styles.label}>Choisissez l’organisation</Text>
                {organisationChoices(step.contexts).map((choice) => (
                  <PrimaryButton
                    key={choice.key}
                    label={choice.label}
                    variant="outline"
                    disabled={loading}
                    onPress={() => void run(() => selectAuthContext(step.selectionToken, choice.contextId, choice.organizationId))}
                  />
                ))}
              </>
            ) : (
              <>
                <Text style={styles.label}>Code de vérification</Text>
                <TextInput
                  accessibilityLabel="Code de vérification"
                  value={code}
                  onChangeText={setCode}
                  keyboardType="number-pad"
                  style={styles.input}
                />
                <PrimaryButton
                  label="Vérifier"
                  disabled={loading || !code.trim()}
                  onPress={() => void run(() => confirmMfaCode(step.challengeId, code.trim()))}
                />
              </>
            )}
          </WhiteCard>
        )}
        <Text style={styles.muted}>Serveur : {apiBaseUrl}</Text>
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
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  input: {
    minHeight: TOUCH_TARGET_MIN,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    color: colors.textPrimary,
  },
  error: { fontSize: 14, color: colors.dangerText },
  muted: { fontSize: 12, color: colors.textTertiary, textAlign: 'center' },
});
