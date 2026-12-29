import { Redirect, Tabs, type Href } from 'expo-router';

import { useEntitledMobileSpaces, useIsStandalone, useSession } from '@/features/auth';
import { tabIcon, useSharedTabScreenOptions } from '@/shared/ui/navigation-chrome';

export default function PayrollManagerTabsLayout() {
  const { isAuthenticated } = useSession();
  const spaces = useEntitledMobileSpaces();
  const standalone = useIsStandalone();
  const tabScreenOptions = useSharedTabScreenOptions();

  if (!isAuthenticated) return <Redirect href="/(auth)/login" />;
  if (!spaces.includes('payroll-manager')) return <Redirect href={'/wrong-app' as Href} />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="index" options={{ title: 'Accueil', tabBarIcon: tabIcon('wallet-outline') }} />
      <Tabs.Screen name="runs" options={{ title: 'Cycles', tabBarIcon: tabIcon('layers-outline') }} />
      {/* As on the web, only a standalone payroll organization manages its employees here. */}
      <Tabs.Screen
        name="employees"
        options={{ title: 'Employés', tabBarIcon: tabIcon('people-outline'), ...(standalone ? null : { href: null }) }}
      />
      <Tabs.Screen name="variables" options={{ title: 'Variables', tabBarIcon: tabIcon('options-outline') }} />
      <Tabs.Screen name="more" options={{ title: 'Plus', tabBarIcon: tabIcon('document-text-outline') }} />
    </Tabs>
  );
}
