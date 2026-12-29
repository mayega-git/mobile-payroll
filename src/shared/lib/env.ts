import Constants from 'expo-constants';
import { z } from 'zod';

const publicEnvSchema = z.object({
  EXPO_PUBLIC_APP_NAME: z.string().min(1).default('Yowyob Paie'),
  EXPO_PUBLIC_API_BASE_URL: z.string().url().default('http://10.0.2.2:4001'),
  EXPO_PUBLIC_CREATE_ACCOUNT_URL: z.string().url().default('https://auth-dev.yowyob.com/register'),
  EXPO_PUBLIC_DEFAULT_CURRENCY: z.string().min(1).default('XAF'),
  EXPO_PUBLIC_DEFAULT_LOCALE: z.enum(['fr', 'en']).default('fr'),
  EXPO_PUBLIC_SUPPORTED_LOCALES: z.string().min(1).default('fr,en'),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

/** Parse and validate public Expo client env vars. */
export function parsePublicEnv(raw: Record<string, string | undefined | boolean>): PublicEnv {
  const parsed = publicEnvSchema.safeParse({
    EXPO_PUBLIC_APP_NAME: raw.EXPO_PUBLIC_APP_NAME || undefined,
    EXPO_PUBLIC_API_BASE_URL: raw.EXPO_PUBLIC_API_BASE_URL || undefined,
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
  return parsed.data;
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
