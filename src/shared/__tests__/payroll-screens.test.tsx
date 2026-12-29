import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { describeLoginError, LoginScreen } from '@/features/auth/LoginScreen';
import { SessionProvider } from '@/features/auth';
import { EmployeesScreen } from '@/features/payroll/EmployeesScreen';
import { parseBands, SectionScreen } from '@/features/payroll/resources';
import { RunScreen } from '@/features/payroll/RunScreens';
import { apiRequest } from '@/shared/api/client';
import { HttpError } from '@/shared/types/api';
import type { MobileSession } from '@/shared/types/auth';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
}));
jest.mock('@/shared/api/client', () => ({ ...jest.requireActual('@/shared/api/client'), apiRequest: jest.fn() }));

const api = apiRequest as jest.Mock;

function session(services: string[], permissions: string[]): MobileSession {
  return {
    expiresAt: 4_000_000_000,
    user: { id: 'u', email: 'p@example.test', fullName: 'Paie Test', roles: [], permissions },
    workspace: { tenantId: 't', organizationId: 'o', subscribedServices: services },
    forcePasswordChange: false,
  } as unknown as MobileSession;
}

const ALL = ['hrm:payroll:read', 'hrm:payroll:run', 'hrm:payroll:validate'];

async function show(node: React.ReactNode, services = ['HRM'], permissions = ALL) {
  await render(
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, bottom: 0, left: 0, right: 0 } }}>
      <SessionProvider initialSession={session(services, permissions)}>{node}</SessionProvider>
    </SafeAreaProvider>,
  );
}

const route = (answers: Record<string, unknown>) =>
  api.mockImplementation(async (path: string, options?: { method?: string }) => {
    if (options?.method === 'POST') return {};
    const key = Object.keys(answers).find((prefix) => path.startsWith(prefix));
    return key ? answers[key] : [];
  });

const posts = () => api.mock.calls.filter(([, options]) => options?.method === 'POST');

beforeEach(() => {
  api.mockReset();
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((b) => b.text === 'Confirmer')?.onPress?.();
  });
});

describe('payroll screens', () => {
  it('signs in with a username field and explains the failures', async () => {
    await show(<LoginScreen />);
    await fireEvent.press(screen.getByTestId('login-submit-btn'));
    expect(screen.getByText('Saisissez votre identifiant et votre mot de passe.')).toBeTruthy();
    // No server address reaches the screen.
    expect(describeLoginError(new Error('x'))).toBe('Le service est momentanément indisponible. Réessayez dans un instant.');
    const reminder = new HttpError({ status: 401, errorCode: 'AUTH_YOWYOB_IDENTITY_REMINDER_SENT', message: 'x' });
    expect(describeLoginError(reminder)).toContain('identifiant');
  });

  it('validates a calculated run only after confirmation', async () => {
    route({ '/api/payroll/runs/r1/entries': [], '/api/payroll/runs/r1': { id: 'r1', periode: '2030-01', status: 'CALCULATED' } });
    await show(<RunScreen runId="r1" />);
    await fireEvent.press(await screen.findByTestId('run-action-validate'));
    await waitFor(() => expect(posts()[0]?.[0]).toBe('/api/payroll/runs/r1/validate'));
  });

  it('offers no run action without the validation permission', async () => {
    route({ '/api/payroll/runs/r1/entries': [], '/api/payroll/runs/r1': { id: 'r1', periode: '2030-01', status: 'CALCULATED' } });
    await show(<RunScreen runId="r1" />, ['HRM'], ['hrm:payroll:read']);
    await screen.findByText('Cycle 2030-01');
    expect(screen.queryByTestId('run-action-validate')).toBeNull();
  });

  it('refuses an incomplete form and sends a typed body once complete', async () => {
    route({ '/api/payroll/roster': [{ id: 'e1', displayName: 'Ada Test' }] });
    await show(<SectionScreen sectionKey="garnishments" />);
    await fireEvent.press(await screen.findByTestId('section-create'));
    await fireEvent.press(screen.getByTestId('form-submit'));
    expect(screen.getByText('Salarié : champ obligatoire.')).toBeTruthy();
    expect(posts()).toHaveLength(0);

    await fireEvent.press(screen.getByTestId('option-employeeId-e1'));
    await fireEvent.press(screen.getByTestId('option-type-CREDITOR'));
    await fireEvent.changeText(screen.getByTestId('field-beneficiary'), 'Banque TEST');
    await fireEvent.changeText(screen.getByTestId('field-totalAmount'), '1000');
    await fireEvent.changeText(screen.getByTestId('field-monthlyAmount'), '100');
    await fireEvent.press(screen.getByTestId('form-submit'));
    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0]?.[1].body).toEqual({
      employeeId: 'e1',
      type: 'CREDITOR',
      beneficiary: 'Banque TEST',
      totalAmount: 1000,
      monthlyAmount: 100,
    });
  });

  it('shows the server error with a retry', async () => {
    api.mockRejectedValue(new HttpError({ status: 403, errorCode: 'FORBIDDEN', message: 'Accès refusé' }));
    await show(<SectionScreen sectionKey="retroactive" />);
    expect(await screen.findByText('Réessayer')).toBeTruthy();
    expect(screen.getAllByText(/Accès refusé/).length).toBeGreaterThan(0);
  });

  it('lets only a standalone organization add employees', async () => {
    route({ '/api/payroll/': [] });
    await show(<EmployeesScreen />, ['PAYROLL']);
    expect(await screen.findByTestId('new-employee')).toBeTruthy();
    await screen.unmount();
    await show(<EmployeesScreen />, ['HRM']);
    expect(screen.queryByTestId('new-employee')).toBeNull();
  });

  it('parses tax bands', () => {
    expect(parseBands('0;2000000;0.1\n2000000;;0.15', 'rate')).toEqual([
      { ordre: 1, lowerBound: 0, upperBound: 2000000, rate: 0.1 },
      { ordre: 2, lowerBound: 2000000, upperBound: null, rate: 0.15 },
    ]);
    expect(() => parseBands('abc', 'amount')).toThrow();
  });
});
