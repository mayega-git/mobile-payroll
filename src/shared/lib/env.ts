import Constants from 'expo-constants';
import { z } from 'zod';

const booleanStringSchema = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((v) => v === true || v === 'true' || v === '1');

const publicEnvSchema = z.object({
  EXPO_PUBLIC_APP_NAME: z.string().min(1).default('Yowyob Paie'),
  EXPO_PUBLIC_API_BASE_URL: z.string().url().default('http://10.0.2.2:4001'),
  EXPO_PUBLIC_USE_MOCK_DATA: booleanStringSchema.default(true),
  EXPO_PUBLIC_DATA_MODE: z.enum(['mock', 'api']).optional(),
  EXPO_PUBLIC_CREATE_ACCOUNT_URL: z.string().url().default('https://auth.yowyob.com/register'),
  EXPO_PUBLIC_DEFAULT_CURRENCY: z.string().min(1).default('XAF'),
  EXPO_PUBLIC_DEFAULT_LOCALE: z.enum(['fr', 'en']).default('fr'),
  EXPO_PUBLIC_SUPPORTED_LOCALES: z.string().min(1).default('fr,en'),
});

export type PublicEnv = z.infer<typeof publicEnvSchema> & {
  EXPO_PUBLIC_DATA_MODE: 'mock' | 'api';
};

/**
 * Parse and validate public Expo client env vars.
 * Setting `EXPO_PUBLIC_USE_MOCK_DATA=false` (or `EXPO_PUBLIC_DATA_MODE=api`) switches the app to live BFF mode.
 */
export function parsePublicEnv(raw: Record<string, string | undefined | boolean>): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    EXPO_PUBLIC_APP_NAME: raw.EXPO_PUBLIC_APP_NAME || undefined,
    EXPO_PUBLIC_API_BASE_URL: raw.EXPO_PUBLIC_API_BASE_URL || undefined,
    EXPO_PUBLIC_USE_MOCK_DATA:
      raw.EXPO_PUBLIC_USE_MOCK_DATA !== undefined && raw.EXPO_PUBLIC_USE_MOCK_DATA !== ''
        ? raw.EXPO_PUBLIC_USE_MOCK_DATA
        : raw.EXPO_PUBLIC_DATA_MODE === 'api'
          ? false
          : undefined,
    EXPO_PUBLIC_DATA_MODE: raw.EXPO_PUBLIC_DATA_MODE || undefined,
    EXPO_PUBLIC_CREATE_ACCOUNT_URL: raw.EXPO_PUBLIC_CREATE_ACCOUNT_URL || undefined,
    EXPO_PUBLIC_DEFAULT_CURRENCY: raw.EXPO_PUBLIC_DEFAULT_CURRENCY || undefined,
    EXPO_PUBLIC_DEFAULT_LOCALE: raw.EXPO_PUBLIC_DEFAULT_LOCALE || undefined,
    EXPO_PUBLIC_SUPPORTED_LOCALES: raw.EXPO_PUBLIC_SUPPORTED_LOCALES || undefined,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid EXPO_PUBLIC configuration: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`,
    );
  }
  const resolvedMock =
    parsed.data.EXPO_PUBLIC_DATA_MODE === 'api' ? false : parsed.data.EXPO_PUBLIC_USE_MOCK_DATA;

  return {
    ...parsed.data,
    EXPO_PUBLIC_USE_MOCK_DATA: resolvedMock,
    EXPO_PUBLIC_DATA_MODE: resolvedMock ? 'mock' : 'api',
  };
}

/** Aliases of "this computer" that a physical phone cannot reach. */
const LOCAL_ALIAS = /^(https?:\/\/)(10\.0\.2\.2|localhost|127\.0\.0\.1)(?=[:/]|$)/;

/**
 * In development, point a local alias at the machine that serves the JS bundle (`hostUri`),
 * so the same `.env` works on an emulator and on a phone. Any other URL is left untouched.
 */
export function resolveDevApiUrl(url: string, hostUri: string | undefined): string {
  const host = hostUri?.split(':')[0];
  // Tunnel hosts (names, not addresses) do not expose the BFF port.
  if (!host || !/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return url;
  return url.replace(LOCAL_ALIAS, `$1${host}`);
}

const parsedEnv = parsePublicEnv({
  EXPO_PUBLIC_APP_NAME: process.env.EXPO_PUBLIC_APP_NAME,
  EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
  EXPO_PUBLIC_USE_MOCK_DATA: process.env.EXPO_PUBLIC_USE_MOCK_DATA,
  EXPO_PUBLIC_DATA_MODE: process.env.EXPO_PUBLIC_DATA_MODE,
  EXPO_PUBLIC_CREATE_ACCOUNT_URL: process.env.EXPO_PUBLIC_CREATE_ACCOUNT_URL,
  EXPO_PUBLIC_DEFAULT_CURRENCY: process.env.EXPO_PUBLIC_DEFAULT_CURRENCY,
  EXPO_PUBLIC_DEFAULT_LOCALE: process.env.EXPO_PUBLIC_DEFAULT_LOCALE,
  EXPO_PUBLIC_SUPPORTED_LOCALES: process.env.EXPO_PUBLIC_SUPPORTED_LOCALES,
});

export const publicEnv: PublicEnv = {
  ...parsedEnv,
  EXPO_PUBLIC_API_BASE_URL: resolveDevApiUrl(
    parsedEnv.EXPO_PUBLIC_API_BASE_URL,
    Constants.expoConfig?.hostUri,
  ),
};
