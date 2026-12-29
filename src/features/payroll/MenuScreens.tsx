import { router, type Href } from 'expo-router';
import React from 'react';

import { useIsStandalone, useSession } from '@/features/auth';
import { logoutFromBff } from '@/shared/api/auth-api';
import { PrimaryButton } from '@/shared/ui/Primitives';
import { Text } from '@/shared/ui/Text';

import { LinkRow, Screen, styles } from './components';

/**
 * The web payroll manager menu, same labels and order. `tab` entries sit in the tab bar,
 * the others under "Plus". A test compares this list with the web sidebar.
 */
export const PAYROLL_MENU: readonly { label: string; web: string; path: string; tab?: boolean; section?: string; standaloneOnly?: boolean }[] = [
  { label: 'Tableau de bord', web: '/dashboard', path: '/', tab: true },
  { label: 'Cycles de paie', web: '/payroll', path: '/runs', tab: true },
  { label: 'Employés paie', web: '/payroll-employees', path: '/employees', tab: true, standaloneOnly: true },
  { label: 'Variables mensuelles', web: '/payroll-variables', path: '/variables', tab: true },
  { label: 'Régularisations', web: '/retroactive', path: '/section/retroactive', section: 'Cycle de paie' },
  { label: 'Rubriques de paie', web: '/pay-elements', path: '/section/pay-elements', section: 'Configuration paie' },
  { label: 'Barèmes fiscaux', web: '/tax-brackets', path: '/section/tax-brackets' },
  { label: 'Documents', web: '/documents', path: '/section/documents', section: 'Sortie paie' },
  { label: 'Déclarations', web: '/declarations-payroll', path: '/section/declarations' },
  { label: 'Soldes de tout compte', web: '/final-settlements', path: '/section/final-settlements', section: 'Cas spéciaux' },
  { label: 'Saisies sur salaire', web: '/garnishments', path: '/section/garnishments' },
];

export function MoreScreen() {
  const { session, setSession } = useSession();
  const standalone = useIsStandalone();
  const signOut = () =>
    void logoutFromBff().finally(() => {
      setSession(null);
    });

  return (
    <Screen title="Plus" testID="payroll-more-screen">
      {PAYROLL_MENU.filter((item) => !item.tab && (!item.standaloneOnly || standalone)).map((item) => (
        <React.Fragment key={item.web}>
          {item.section ? <Text style={styles.muted}>{item.section}</Text> : null}
          <LinkRow testID={`menu-${item.path.split('/').pop()}`} title={item.label} onPress={() => router.push(item.path as Href)} />
        </React.Fragment>
      ))}
      <Text style={styles.muted}>
        {[session?.user.fullName, session?.workspace?.organizationName].filter(Boolean).join(' · ')}
      </Text>
      <LinkRow testID="menu-account" title="Mon compte" onPress={() => router.push('/section/account' as Href)} />
      <PrimaryButton testID="sign-out" label="Se déconnecter" variant="outline" onPress={signOut} />
    </Screen>
  );
}
