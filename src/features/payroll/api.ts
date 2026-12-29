import { useCallback, useEffect, useState } from 'react';

import { apiRequest } from '@/shared/api/client';
import { HttpError } from '@/shared/types/api';

export type Row = Record<string, unknown> & { id?: string };

export function errorText(error: unknown): string {
  if (error instanceof HttpError) {
    const fields = error.validationErrors ? ` ${JSON.stringify(error.validationErrors)}` : '';
    return `${error.message}${fields}`;
  }
  // A failed fetch is a TypeError; other errors carry a message meant for the user.
  if (error instanceof Error && !(error instanceof TypeError) && error.message) return error.message;
  return 'Le service est momentanément indisponible. Réessayez dans un instant.';
}

type Result<T> = { key: string; data: T | null; error: string | null };

/** GET `path`, with reload. A null path loads nothing. */
export function useResource<T>(path: string | null) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key: '', data: null, error: null });
  const key = `${path}#${version}`;

  useEffect(() => {
    if (!path) return;
    let active = true;
    apiRequest<T>(path).then(
      (data) => active && setResult({ key, data, error: null }),
      (error: unknown) => active && setResult({ key, data: null, error: errorText(error) }),
    );
    return () => {
      active = false;
    };
  }, [path, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result.key === key;
  return {
    data: current ? result.data : null,
    error: current ? result.error : null,
    loading: path !== null && !current,
    reload,
  };
}

export const post = <T = unknown>(path: string, body?: unknown) =>
  apiRequest<T>(path, { method: 'POST', body: body ?? {} });

export const remove = <T = unknown>(path: string) => apiRequest<T>(path, { method: 'DELETE' });

export const text = (row: Row | null | undefined, key: string): string => {
  const value = row?.[key];
  return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
};

export const money = (value: unknown, currency?: string): string =>
  value === null || value === undefined || value === ''
    ? '-'
    : `${Number(value).toLocaleString('fr-FR')} ${!currency || currency === 'XAF' ? 'FCFA' : currency}`;

export const employeeName = (employee: Row | undefined): string =>
  text(employee, 'displayName') || text(employee, 'matricule') || 'Salarié inconnu';

export const RUN_STATUS: Record<string, string> = {
  DRAFT: 'Brouillon',
  VARIABLES_LOCKED: 'Variables figées',
  CALCULATED: 'Calculé',
  REVIEW: 'En revue',
  REJECTED: 'Rejeté',
  VALIDATED: 'Validé',
  APPROVED: 'Approuvé',
  PAYMENT_INITIATED: 'Paiement lancé',
  PAID: 'Payé',
  CLOSED: 'Clôturé',
};

/** Next step of a run, same order as the web application. */
export const NEXT_ACTION: Record<string, { action: string; label: string }> = {
  CALCULATED: { action: 'validate', label: 'Valider le cycle' },
  REVIEW: { action: 'validate', label: 'Valider le cycle' },
  VALIDATED: { action: 'approve', label: 'Approuver le cycle' },
  APPROVED: { action: 'initiate-payment', label: 'Lancer le paiement' },
  PAYMENT_INITIATED: { action: 'mark-paid', label: 'Marquer comme payé' },
  PAID: { action: 'close', label: 'Clôturer le cycle' },
};
