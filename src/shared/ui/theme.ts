import type { BadgeTone } from '../lib/status';

export const colors = {
  background: '#F7F3EC',
  backgroundAccent: '#F1EADF',
  surface: '#FFFFFF',
  surfaceMuted: '#F5EFE6',
  surfacePeach: '#FDEBDD',
  surfaceWarm: '#F9F3EA',
  heroDark: '#1D160F',
  heroDarkBorder: '#2C241D',
  heroText: '#FFFFFF',
  heroMuted: '#D6CEC4',
  textPrimary: '#120E0A',
  textSecondary: '#6B6055',
  textTertiary: '#766B60',
  border: '#EDE3D3',
  primary: '#EA690E',
  primaryLight: '#FDEBDD',
  primaryText: '#FFFFFF',
  /** Brand orange of the mockups: decoration and icons only, too light for text on white. */
  accent: '#EE6C0F',
  arc: '#F29A55',
  arcSoft: '#FBDCBF',
  focusRing: '#C2570C',
  dangerSoft: '#FEE2E2',
  dangerText: '#B91C1C',
  successSoft: '#DCFCE7',
  successText: '#15803D',
  warningSoft: '#FEF3C7',
  warningText: '#B45309',
  infoSoft: '#F3ECE4',
  infoText: '#6B5A49',
  tealSoft: '#CCFBF1',
  tealText: '#0F766E',
  violetSoft: '#FDF0E4',
  violetText: '#B4560C',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 18,
  xl: 22,
  full: 999,
} as const;

export const TOUCH_TARGET_MIN = 48;

export const badgePalette: Record<BadgeTone, { bg: string; text: string }> = {
  success: { bg: colors.successSoft, text: colors.successText },
  warning: { bg: colors.warningSoft, text: colors.warningText },
  danger: { bg: colors.dangerSoft, text: colors.dangerText },
  info: { bg: colors.infoSoft, text: colors.infoText },
  orange: { bg: colors.surfacePeach, text: '#B44505' },
  violet: { bg: colors.violetSoft, text: colors.violetText },
  teal: { bg: colors.tealSoft, text: colors.tealText },
  gray: { bg: '#E7E1D8', text: '#4B443D' },
};

export const fonts = {
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
  extrabold: 'Figtree_800ExtraBold',
} as const;

export function fontForWeight(weight: string | number | undefined): string {
  const value = weight === 'bold' ? 700 : Number(weight) || 400;
  if (value >= 800) return fonts.extrabold;
  if (value >= 700) return fonts.bold;
  if (value >= 600) return fonts.semibold;
  if (value >= 500) return fonts.medium;
  return fonts.regular;
}
