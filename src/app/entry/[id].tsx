import { Redirect, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth';
import { PayslipScreen } from '@/features/payroll/PayslipScreen';

export default function Route() {
  const { id, runId } = useLocalSearchParams<{ id: string; runId?: string }>();
  const { isAuthenticated } = useSession();
  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  return (
    <PayslipScreen
      entryId={encodeURIComponent(String(id))}
      runId={runId ? encodeURIComponent(String(runId)) : undefined}
    />
  );
}
