import { render, screen } from '@testing-library/react-native';
import React from 'react';

import { SessionProvider } from '@/features/auth';
import { RunsScreen, RunScreen } from '@/features/payroll/RunScreens';
import { ACCOUNTS, installFakeServer, signIn, type AccountKey } from '@/test-support/fake-server';
import { entitledMobileSlugs } from '@/shared/lib/roles';

jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn(), canGoBack: () => false },
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() }),
  useFocusEffect: (effect: () => void) => jest.requireActual<typeof import('react')>('react').useEffect(effect, [effect]),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));

const as = (key: AccountKey, ui: React.ReactElement) => (
  <SessionProvider initialSession={signIn(key)}>{ui}</SessionProvider>
);

describe('payroll rights of the accounts that act on payroll', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    installFakeServer();
  });

  it('opens the payroll space for every account', () => {
    for (const account of ACCOUNTS) {
      expect(entitledMobileSlugs([account.role], account.permissions)).toContain('payroll-manager');
    }
  });

  it.each([
    ['payroll', true, false],
    ['payroll.standalone', true, true],
    ['hr.admin', true, true],
    ['accountant', false, true],
  ] as const)('%s: creates runs %s, validates %s', async (key, creates, validates) => {
    const list = await render(as(key, <RunsScreen />));
    await screen.findAllByText(/2026-12/);
    expect(screen.queryByTestId('new-run') !== null).toBe(creates);
    await list.unmount();
    await render(as(key, <RunScreen runId="run-2" />));
    await screen.findByText('Bulletins');
    expect(screen.queryByTestId('run-action-validate') !== null).toBe(validates);
    // Declarations only need the read right, as on the web.
    expect(screen.getByText('Déclarations du cycle')).toBeTruthy();
  });
});
