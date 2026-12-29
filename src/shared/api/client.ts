import { publicEnv } from '@/shared/lib/env';
import { type ApiEnvelope, HttpError } from '@/shared/types/api';

const SENSITIVE_KEYS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-client-id',
  'password',
  'currentpassword',
  'newpassword',
  'accesstoken',
  'refreshtoken',
  'token',
  'mfatoken',
  'selectiontoken',
]);

let runtimeBaseUrl = publicEnv.EXPO_PUBLIC_API_BASE_URL;
let runtimeAccessToken: string | null = null;
let runtimeRefreshToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setRuntimeBaseUrl(url: string) {
  runtimeBaseUrl = url.trim().replace(/\/+$/, '') || publicEnv.EXPO_PUBLIC_API_BASE_URL;
}

export function getRuntimeBaseUrl(): string {
  return runtimeBaseUrl;
}

export function setRuntimeTokens(tokens: { accessToken: string; refreshToken?: string | null }) {
  runtimeAccessToken = tokens.accessToken;
  if (tokens.refreshToken !== undefined) {
    runtimeRefreshToken = tokens.refreshToken;
  }
}

export function getRuntimeTokens() {
  return { accessToken: runtimeAccessToken, refreshToken: runtimeRefreshToken };
}

export function clearRuntimeTokens() {
  runtimeAccessToken = null;
  runtimeRefreshToken = null;
  refreshInFlight = null;
}

export function setOnUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorizedCallback = handler;
}

/** Build an absolute endpoint URL from `EXPO_PUBLIC_API_BASE_URL` cleanly without double slashes. */
export function buildApiUrl(path: string, baseUrl = runtimeBaseUrl): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

/** Recursively redact sensitive keys before logging diagnostics. */
export function redactSensitive(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSensitive);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitive(entry);
      }
    }
    return out;
  }
  return value;
}

async function performSingleFlightRefresh(baseUrl: string): Promise<string | null> {
  if (!runtimeRefreshToken) return null;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const res = await fetch(buildApiUrl('/api/auth/refresh', baseUrl), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken: runtimeRefreshToken }),
      });
      const json = (await res.json().catch(() => null)) as ApiEnvelope<{
        accessToken: string;
        refreshToken: string;
      }> | null;
      if (!res.ok || !json?.ok || !json.data?.accessToken) {
        clearRuntimeTokens();
        onUnauthorizedCallback?.();
        return null;
      }
      setRuntimeTokens({
        accessToken: json.data.accessToken,
        refreshToken: json.data.refreshToken ?? runtimeRefreshToken,
      });
      return json.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  baseUrl?: string;
  skipAuth?: boolean;
  headers?: Record<string, string>;
  idempotencyKey?: string;
};

/** One authenticated call to the BFF, renewing the access token once on a 401. */
async function send(path: string, opts: ApiRequestOptions): Promise<Response> {
  const baseUrl = opts.baseUrl ?? runtimeBaseUrl;
  const method = opts.method ?? 'GET';

  const makeFetch = async (bearer: string | null) => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(opts.headers ?? {}),
    };
    if (opts.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (!opts.skipAuth && bearer) {
      headers.Authorization = `Bearer ${bearer}`;
    }
    if (method !== 'GET' && opts.idempotencyKey && !headers['Idempotency-Key']) {
      headers['Idempotency-Key'] = opts.idempotencyKey;
    }

    // A network failure is told in the user's words, not the engine's.
    return fetch(buildApiUrl(path, baseUrl), {
      method,
      headers,
      body:
        opts.body === undefined
          ? undefined
          : typeof opts.body === 'string'
            ? opts.body
            : JSON.stringify(opts.body),
    }).catch(() => {
      throw new HttpError({ status: 0, errorCode: 'NETWORK_ERROR', message: 'Le service est momentanément indisponible. Réessayez dans un instant.' });
    });
  };

  let res = await makeFetch(runtimeAccessToken);
  if (res.status === 401 && !opts.skipAuth && runtimeRefreshToken) {
    const nextToken = await performSingleFlightRefresh(baseUrl);
    if (nextToken) {
      res = await makeFetch(nextToken);
    }
  }
  return res;
}

function failure(res: Response, json: ApiEnvelope<unknown> | null, skipAuth?: boolean): HttpError {
  if (res.status === 401 && !skipAuth) {
    clearRuntimeTokens();
    onUnauthorizedCallback?.();
  }
  return new HttpError({
    status: res.status,
    errorCode: json?.errorCode ?? `HTTP_${res.status}`,
    message: json?.message ?? 'Une erreur inattendue est survenue. Réessayez ou contactez le support.',
    requestId: json?.requestId,
    validationErrors: json?.validationErrors,
  });
}

export async function apiRequest<T>(path: string, opts: ApiRequestOptions = {}): Promise<T> {
  const res = await send(path, opts);
  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || (json && json.ok === false)) throw failure(res, json, opts.skipAuth);

  if (json && typeof json === 'object' && 'data' in json) {
    return json.data as T;
  }
  return json as T;
}

/** GET a binary answer (a signed PDF) with the same session handling as `apiRequest`. */
export async function apiDownload(path: string): Promise<Uint8Array> {
  const res = await send(path, { headers: { Accept: '*/*' } });
  if (!res.ok) {
    throw failure(res, (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null);
  }
  return new Uint8Array(await res.arrayBuffer());
}
