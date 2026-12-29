import { router } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/shared/ui/Icon';
import { Text } from '@/shared/ui/Text';
import { colors, TOUCH_TARGET_MIN } from '@/shared/ui/theme';

/** The web top bar tools that exist in the payroll app: language and help. */
export function HeaderTools() {
  const { i18n } = useTranslation();
  const language = i18n.language.startsWith('en') ? 'en' : 'fr';
  return (
    <View style={styles.row}>
      <Pressable
        testID="toggle-language-button"
        accessibilityRole="button"
        accessibilityLabel={language === 'fr' ? 'English' : 'Français'}
        onPress={() => void i18n.changeLanguage(language === 'fr' ? 'en' : 'fr')}
        style={styles.button}>
        <Text style={styles.language}>{language.toUpperCase()}</Text>
      </Pressable>
      <Pressable
        testID="open-help"
        accessibilityRole="button"
        accessibilityLabel="Aide"
        onPress={() => router.push('/help' as never)}
        style={styles.button}>
        <Icon name="information-circle-outline" color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  button: { minWidth: TOUCH_TARGET_MIN, minHeight: TOUCH_TARGET_MIN, alignItems: 'center', justifyContent: 'center' },
  language: { fontSize: 12, fontWeight: '700', color: colors.primary },
});
