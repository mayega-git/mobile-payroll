import { Redirect, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth';
import { EntryScreen } from '@/features/payroll/RunScreens';

export default function Route() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAuthenticated } = useSession();
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  return <EntryScreen entryId={encodeURIComponent(String(id))} />;
}
