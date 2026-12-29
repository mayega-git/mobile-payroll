import { useTranslation } from 'react-i18next';

/** Reads a message copied from the web catalogues, whose placeholders use single braces. */
export function useWebMessages(namespace: string) {
  const { t } = useTranslation(namespace as never);
  return (key: string, values: Record<string, string | number> = {}): string =>
    String(t(key as never, { ...values, interpolation: { prefix: '{', suffix: '}', escapeValue: false } } as never));
}
