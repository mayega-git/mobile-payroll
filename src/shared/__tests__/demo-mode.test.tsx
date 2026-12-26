import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

import { SessionProvider } from '@/features/auth';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { RunsScreen, RunScreen } from '@/features/payroll/RunScreens';
import { apiRequest } from '@/shared/api/client';
import { DEMO_ACCOUNTS, isDemoMode, setMockEnabled, startDemo, type DemoAccountKey } from '@/shared/api/demo';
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

const as = (key: DemoAccountKey, ui: React.ReactElement) => (
  <SessionProvider initialSession={startDemo(key)}>{ui}</SessionProvider>
);

describe('demonstration mode', () => {
  afterEach(() => setMockEnabled(false));

  it('opens the payroll space for every account', () => {
    for (const account of DEMO_ACCOUNTS) {
      expect(entitledMobileSlugs([account.role], account.permissions)).toContain('payroll-manager');
    }
  });

  it('shows the accounts only while the switch is on', async () => {
    await render(<SessionProvider><LoginScreen /></SessionProvider>);
    expect(screen.queryByTestId('demo-account-accountant')).toBeNull();
    await fireEvent(screen.getByTestId('mock-data-switch'), 'valueChange', true);
    for (const account of DEMO_ACCOUNTS) expect(screen.getByTestId(`demo-account-${account.key}`)).toBeTruthy();
    expect(screen.queryByTestId('login-submit-btn')).toBeNull();
    await fireEvent.press(screen.getByTestId('demo-account-payroll'));
    expect(isDemoMode()).toBe(true);
    await fireEvent(screen.getByTestId('mock-data-switch'), 'valueChange', false);
    await waitFor(() => expect(screen.getByTestId('login-submit-btn')).toBeTruthy());
    expect(isDemoMode()).toBe(false);
  });

  it.each([
    ['payroll', true, false],
    ['payroll.standalone', true, true],
    ['hr.admin', true, true],
    ['accountant', false, true],
  ] as const)('%s: creates runs %s, validates %s', async (key, creates, validates) => {
    const list = await render(as(key, <RunsScreen />));
    await screen.findByText(/2026-12/);
    expect(screen.queryByTestId('new-run') !== null).toBe(creates);
    await list.unmount();
    await render(as(key, <RunScreen runId="run-2" />));
    await screen.findByText('Bulletins');
    expect(screen.queryByTestId('run-action-validate') !== null).toBe(validates);
    // Declarations only need the read right, as on the web.
    expect(screen.getByText('Déclarations du cycle')).toBeTruthy();
  });

  it('answers from memory without any network call', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    startDemo('payroll.standalone');
    await apiRequest('/api/payroll/runs/run-2/validate', { method: 'POST', body: {} });
    await expect(apiRequest('/api/payroll/runs/run-2')).resolves.toMatchObject({ status: 'VALIDATED' });
    await apiRequest('/api/payroll/employees', { method: 'POST', body: { displayName: 'Ada' } });
    await expect(apiRequest('/api/payroll/roster')).resolves.toHaveLength(4);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
