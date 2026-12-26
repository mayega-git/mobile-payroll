import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { logoutFromBff } from '@/shared/api/auth-api';
import { isMockEnabled, setMockEnabled } from '@/shared/api/demo';
import { Badge } from '@/shared/ui/Badge';
import { WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing } from '@/shared/ui/theme';

import { useSession } from './session-context';

/** Switches between sample data held on the phone and the payroll BFF. Switching signs out. */
export function DataModeSwitchCard({ onChange }: { onChange?: (mock: boolean) => void }) {
  const { session, setSession } = useSession();
  const [mock, setMock] = useState(isMockEnabled);

  const toggle = async (next: boolean) => {
    // Close the real session before the sample data takes over.
    if (session) await logoutFromBff().catch(() => undefined);
    setMockEnabled(next);
    setMock(next);
    onChange?.(next);
    if (session) {
      setSession(null);
      router.replace('/(auth)/login');
    }
  };

  return (
    <WhiteCard testID="data-mode-switch-card" style={styles.card}>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={styles.title}>Mode données simulées</Text>
          <Text style={styles.subtitle}>
            {mock ? 'Actif : données fictives, rien n’est envoyé au serveur.' : 'Désactivé : connexion réelle au serveur.'}
          </Text>
        </View>
        <Switch
          testID="mock-data-switch"
          accessibilityLabel="Activer ou désactiver les données simulées"
          value={mock}
          onValueChange={(next) => void toggle(next)}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.surface}
        />
      </View>
      <Badge label={mock ? 'Simulation' : 'Serveur réel'} tone={mock ? 'warning' : 'success'} />
    </WhiteCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 14, fontWeight: '700', color: colors.textPrimary },
  subtitle: { fontSize: 12, lineHeight: 17, color: colors.textSecondary },
});
