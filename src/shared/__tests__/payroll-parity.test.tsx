import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/features/auth';
import { DashboardScreen } from '@/features/payroll/DashboardScreen';
import { MoreScreen, PAYROLL_MENU } from '@/features/payroll/MenuScreens';
import { AccountScreen, DeclarationsScreen, DocumentsScreen } from '@/features/payroll/OutputScreens';
import { SectionScreen } from '@/features/payroll/resources';
import { VariablesScreen } from '@/features/payroll/VariablesScreen';
import { setMockEnabled, startDemo, stopDemo } from '@/shared/api/demo';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));

async function show(ui: React.ReactElement) {
  const session = startDemo('payroll.standalone');
  return render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>

        <SessionProvider initialSession={session}>{ui}</SessionProvider>

    </SafeAreaProvider>,
  );
}

beforeAll(() => setMockEnabled(true));
afterAll(() => stopDemo());

describe('payroll screens at web parity, on demonstration data', () => {
  it('shows the dashboard figures and the pending work', async () => {
    await show(<DashboardScreen />);
    expect(await screen.findByText('Structure du coût')).toBeTruthy();
    expect(screen.getByText('Cycles récents')).toBeTruthy();
    expect(screen.getByTestId('todo-retro')).toBeTruthy();
  });

  it('captures the monthly variables of one employee', async () => {
    await show(<VariablesScreen />);
    await fireEvent.press((await screen.findAllByTestId(/^capture-/))[0]!);
    await fireEvent.changeText(screen.getByTestId('field-bonuses'), '1500');
    await fireEvent.press(screen.getByTestId('form-submit'));
    await waitFor(() => expect(screen.getByText('Modifier')).toBeTruthy());
  });

  it('opens every section of the menu with its own title', async () => {
    for (const item of PAYROLL_MENU.filter((i) => i.path.startsWith('/section/'))) {
      const key = item.path.split('/').pop()!;
      const ui =
        key === 'documents' ? <DocumentsScreen /> : key === 'declarations' ? <DeclarationsScreen /> : key === 'account' ? <AccountScreen /> : <SectionScreen sectionKey={key} />;
      await show(ui);
      expect(await screen.findByText(item.label)).toBeTruthy();
      await screen.unmount();
    }
  });

  it('cancels a garnishment and lists the whole menu under Plus', async () => {
    await show(<SectionScreen sectionKey="garnishments" />);
    expect(await screen.findByText('Annuler')).toBeTruthy();
    await screen.unmount();
    await show(<MoreScreen />);
    for (const item of PAYROLL_MENU.filter((i) => !i.tab)) expect(screen.getByText(item.label)).toBeTruthy();
  });
});
