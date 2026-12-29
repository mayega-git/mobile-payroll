import React from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts } from './theme';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { Text } from '@/shared/ui/Text';

/**
 * Dynamic bottom tab options respecting device navigation bar / gesture bar insets
 * (prevents Android 3-button or gesture navigation bars from overlapping app tabs).
 */
export function useSharedTabScreenOptions() {
  const insets = useSafeAreaInsets();
  const bottomInset =
    Platform.OS === 'web' ? 8 : Math.max(insets.bottom, Platform.OS === 'android' ? 12 : 8);

  return {
    headerShown: false,
    tabBarHideOnKeyboard: true,
    tabBarActiveTintColor: colors.primary,
    tabBarInactiveTintColor: colors.textTertiary,
    tabBarStyle: {
      backgroundColor: colors.surface,
      borderTopColor: colors.border,
      height: 58 + bottomInset,
      paddingBottom: bottomInset,
      paddingTop: 6,
      ...(Platform.OS === 'web'
        ? { maxWidth: 440, alignSelf: 'center' as const, width: '100%' as const }
        : {}),
    },
    tabBarLabelStyle: { fontSize: 12, fontFamily: fonts.medium },
    // Tab titles are written in French; the shared Text shows them in the chosen language.
    tabBarLabel: ({ children, color }: { children: string; color: import('react-native').ColorValue }) => (
      <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '500', color }}>
        {children}
      </Text>
    ),
  };
}

export function tabIcon(name: IconName) {
  return function TabBarIcon({ focused, size }: { focused: boolean; size: number }) {
    return (
      <Icon
        name={name}
        size={size}
        color={focused ? colors.primary : colors.textSecondary}
      />
    );
  };
}
