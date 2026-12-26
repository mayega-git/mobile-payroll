import { getLocales } from 'expo-localization';

import { buildApiUrl, redactSensitive } from '../api/client';
import { createI18nInstance, detectDeviceLanguage } from '../i18n';
import { parsePublicEnv } from '../lib/env';
import { loginSchema } from '../lib/validation/auth';

jest.mock('expo-localization', () => ({
  getLocales: jest.fn(),
}));

const mockedGetLocales = getLocales as jest.MockedFunction<typeof getLocales>;

describe('i18n ICU, public env and security redaction', () => {
  it('detects device locale and falls back to fr', () => {
    mockedGetLocales.mockReturnValueOnce([
      { languageCode: 'en', languageTag: 'en-US' } as never,
    ]);
    expect(detectDeviceLanguage()).toBe('en');

    mockedGetLocales.mockReturnValueOnce([
      { languageCode: 'fr', languageTag: 'fr-CM' } as never,
    ]);
    expect(detectDeviceLanguage()).toBe('fr');

    mockedGetLocales.mockReturnValueOnce([
      { languageCode: 'es', languageTag: 'es-ES' } as never,
    ]);
    expect(detectDeviceLanguage()).toBe('fr');

    mockedGetLocales.mockImplementationOnce(() => {
      throw new Error('native unavailable');
    });
    expect(detectDeviceLanguage()).toBe('fr');
  });

  it('formats ICU placeholders and plurals in FR and EN', () => {
    const fr = createI18nInstance('fr');
    expect(fr.t('common:actions.save')).toBe('Enregistrer');
    expect(fr.t('leaves:my.kpi.availableSub', { year: 2026 })).toContain('2026');
    expect(fr.t('expenses:mine.draftsBanner', { count: 1 })).toBe('Vous avez 1 brouillon non soumis');
    expect(fr.t('expenses:mine.draftsBanner', { count: 3 })).toBe('Vous avez 3 brouillons non soumis');
    expect(fr.t('missions:inbox.recon.reports', { count: 0 })).toBe('Aucune note de frais');

    const en = createI18nInstance('en');
    expect(en.t('common:actions.save')).toBe('Save');
    expect(en.t('expenses:mine.draftsBanner', { count: 2 })).toContain('2');
  });

  it('validates EXPO_PUBLIC_* config with safe defaults, boolean mock toggle and builds URLs', () => {
    const env = parsePublicEnv({});
    expect(env.EXPO_PUBLIC_DEFAULT_LOCALE).toBe('fr');
    expect(env.EXPO_PUBLIC_DEFAULT_CURRENCY).toBe('XAF');
    expect(env.EXPO_PUBLIC_USE_MOCK_DATA).toBe(true);
    expect(env.EXPO_PUBLIC_DATA_MODE).toBe('mock');

    const liveEnv = parsePublicEnv({ EXPO_PUBLIC_USE_MOCK_DATA: 'false' });
    expect(liveEnv.EXPO_PUBLIC_USE_MOCK_DATA).toBe(false);
    expect(liveEnv.EXPO_PUBLIC_DATA_MODE).toBe('api');

    expect(buildApiUrl('/api/auth/me', 'http://10.0.2.2:4000/')).toBe(
      'http://10.0.2.2:4000/api/auth/me',
    );
    expect(() => parsePublicEnv({ EXPO_PUBLIC_API_BASE_URL: 'not-a-url' })).toThrow();
  });

  it('redacts tokens and passwords recursively', () => {
    const cleaned = redactSensitive({
      authorization: 'Bearer secret-jwt',
      nested: { password: 'pass', refreshToken: 'rt_123', email: 'user@example.com' },
    }) as { authorization: string; nested: Record<string, string> };

    expect(cleaned.authorization).toBe('[REDACTED]');
    expect(cleaned.nested.password).toBe('[REDACTED]');
    expect(cleaned.nested.refreshToken).toBe('[REDACTED]');
    expect(cleaned.nested.email).toBe('user@example.com');
  });

  it('validates the login payload', () => {
    expect(loginSchema.safeParse({ email: 'bad', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'test@yowyob.com', password: 'secret' }).success).toBe(
      true,
    );
  });
});
