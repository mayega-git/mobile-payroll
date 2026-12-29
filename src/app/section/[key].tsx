import { Redirect, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth';
import { AccountScreen, DeclarationsScreen, DocumentsScreen } from '@/features/payroll/OutputScreens';
import { SectionScreen } from '@/features/payroll/resources';

export default function Route() {
  const { key, runId } = useLocalSearchParams<{ key: string; runId?: string }>();
  const { isAuthenticated } = useSession();
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (key === 'declarations') return <DeclarationsScreen runId={runId} />;
  if (key === 'documents') return <DocumentsScreen />;
  if (key === 'account') return <AccountScreen />;
  return <SectionScreen sectionKey={String(key)} />;
}
