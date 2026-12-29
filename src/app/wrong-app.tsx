import { Redirect } from 'expo-router';
import {
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { useSession } from '@/features/auth';
import { SIBLING_APP_NAME } from '@/shared/lib/app-scope';
import { Text } from '@/shared/ui/Text';

export default function WrongAppScreen() {
  const { isAuthenticated, setSession } = useSession();
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;

  return (
    <View style={styles.screen}>
      <Text accessibilityRole="header" style={styles.title}>
        Ce compte utilise {SIBLING_APP_NAME}
      </Text>
      <Text style={styles.body}>Aucun de ses espaces de travail n&apos;est disponible ici.</Text>
      <Pressable accessibilityRole="button" style={styles.button} onPress={() => setSession(null)}>
        <Text style={styles.buttonLabel}>Se déconnecter</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 22, fontWeight: '700' },
  body: { fontSize: 15 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  buttonLabel: { fontSize: 15, fontWeight: '600' },
});
