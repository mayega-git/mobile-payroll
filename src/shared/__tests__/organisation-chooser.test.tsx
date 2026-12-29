import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/features/auth';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { apiRequest } from '@/shared/api/client';
import { isPortalLoginEnabled, signInWithPortal } from '@/shared/api/sso';

const mockReplace = jest.fn();
// The payroll login screen uses the global `router`, not the hook.
jest.mock('expo-router', () => ({ router: { replace: (href: string) => mockReplace(href) } }));
jest.mock('@/shared/api/client', () => ({ ...jest.requireActual('@/shared/api/client'), apiRequest: jest.fn() }));
jest.mock('@/shared/api/sso', () => ({ isPortalLoginEnabled: jest.fn(async () => false), signInWithPortal: jest.fn() }));

const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-/;
const id = (c: string) => `${c.repeat(8)}-${c.repeat(4)}-4000-8000-${c.repeat(12)}`;

// What the kernel sends (UserOrganizationAccessResponse): names, but no `organizationName`.
const contexts = [
  { contextId: id('1'), tenantId: id('2'), label: 'Mon espace', organizations: [] },
  {
    contextId: id('3'),
    tenantId: id('4'),
    organizations: [
      { organizationId: id('a'), tenantId: id('4'), shortName: 'JULES&CIE' },
      { organizationId: id('b'), tenantId: id('4'), displayName: 'Sotracam SA' },
    ],
  },
];

const show = async () => {
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <SessionProvider initialSession={null}>
        <LoginScreen />
      </SessionProvider>
    </SafeAreaProvider>,
  );
};

async function signIn(choices: unknown) {
  jest.mocked(apiRequest).mockResolvedValue({ step: 'select_context', selectionToken: 'token', contexts: choices } as never);
  await show();
  await fireEvent.changeText(screen.getByTestId('login-email-input'), 'demo');
  await fireEvent.changeText(screen.getByTestId('login-password-input'), 'factice');
  await fireEvent.press(screen.getByTestId('login-submit-btn'));
}

describe('choosing the organisation', () => {
  it('shows names only, and only the spaces that lead to an organisation', async () => {
    await signIn(contexts);
    expect(await screen.findByText('JULES&CIE')).toBeTruthy();
    expect(screen.getByText('Sotracam SA')).toBeTruthy();
    expect(screen.queryByText(uuid)).toBeNull();
    expect(screen.queryByText('Mon espace')).toBeNull();
  });

  it('shows the name of a space that has no organisation, never its identifier', async () => {
    await signIn([contexts[0]]);
    expect(await screen.findByText('Mon espace')).toBeTruthy();
    expect(screen.queryByText(uuid)).toBeNull();
  });
});

describe('portal login, as on the web', () => {
  it('offers Yowyob only, and opens the app with the session the portal returns', async () => {
    jest.mocked(apiRequest).mockImplementation(async () => [] as never);
    jest.mocked(isPortalLoginEnabled).mockResolvedValueOnce(true);
    jest.mocked(signInWithPortal).mockResolvedValue({
      step: 'authenticated',
      accessToken: 'a',
      refreshToken: 'r',
      forcePasswordChange: false,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
      user: { userId: 'u', actorId: 'a', tenantId: 't', email: 'x@y.cm', fullName: 'X', permissions: [], roles: [] },
    });
    await show();
    await fireEvent.press(await screen.findByTestId('sso-sign-in'));
    expect(screen.queryByTestId('login-password-input')).toBeNull();
    expect(screen.getByTestId('sso-create')).toBeTruthy();
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
  });
});
