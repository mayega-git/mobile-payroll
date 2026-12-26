import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { HELP } from '@/shared/help/help-content';
import { BrandHeader, ScreenFrame, WhiteCard } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';
import { colors, spacing } from '@/shared/ui/theme';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function HelpScreen() {
  return (
    <ScreenFrame testID="help-screen">
      <BrandHeader title="À propos et aide" onBack={back} />
      <ScrollView contentContainerStyle={styles.scroll}>
        {HELP.roles.map((entry) => (
          <WhiteCard key={entry.role}>
            <Text style={styles.title}>{entry.role}</Text>
            {entry.actions.map((action) => (
              <Text key={action} style={styles.line}>
                • {action}
              </Text>
            ))}
          </WhiteCard>
        ))}
        {HELP.tips.map((tip) => (
          <WhiteCard key={tip.title}>
            <Text style={styles.title}>{tip.title}</Text>
            {tip.steps.map((step, index) => (
              <Text key={step} style={styles.line}>
                {index + 1}. {step}
              </Text>
            ))}
          </WhiteCard>
        ))}
      </ScrollView>
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md },
  title: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: spacing.xs },
  line: { fontSize: 13, lineHeight: 19, color: colors.textSecondary },
});
