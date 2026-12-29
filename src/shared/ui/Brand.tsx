import { StyleSheet, View } from 'react-native';

import { colors } from './theme';

/** Four-petal Yowyob mark. */
export function BrandMark({ size = 24 }: { size?: number }) {
  const petal = { width: size * 0.46, height: size * 0.46, backgroundColor: colors.accent };
  const r = size * 0.46;
  return (
    <View style={[styles.mark, { width: size, height: size, gap: size * 0.08 }]}>
      <View style={[petal, { borderBottomRightRadius: r }]} />
      <View style={[petal, { borderBottomLeftRadius: r }]} />
      <View style={[petal, { borderTopRightRadius: r }]} />
      <View style={[petal, { borderTopLeftRadius: r }]} />
    </View>
  );
}

/** Concentric arcs bleeding off the screen edges, behind the content. */
export function BackgroundArcs() {
  return (
    <View style={styles.layer} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <View style={[styles.ring, styles.topOuter]} />
      <View style={[styles.ring, styles.topInner]} />
      <View style={[styles.ring, styles.bottomOuter]} />
      <View style={[styles.ring, styles.bottomInner]} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { flexDirection: 'row', flexWrap: 'wrap' },
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  ring: { position: 'absolute', borderRadius: 999 },
  topOuter: { width: 250, height: 250, top: 20, right: -168, borderWidth: 18, borderColor: colors.arcSoft },
  topInner: { width: 190, height: 190, top: 50, right: -138, borderWidth: 30, borderColor: colors.arc },
  bottomOuter: { width: 250, height: 250, bottom: -40, left: -188, borderWidth: 30, borderColor: colors.arc },
  bottomInner: { width: 310, height: 310, bottom: -70, left: -218, borderWidth: 14, borderColor: colors.arcSoft },
});
