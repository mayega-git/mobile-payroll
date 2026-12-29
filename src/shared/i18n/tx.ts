import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { i18nResources } from './index';
import phrases from './phrases.en.json';

export type Values = Record<string, string | number>;
export type Tx = (source: string, values?: Values) => string;

let fromWeb: Map<string, string> | undefined;

/** French to English, taken from the message catalogues shared with the web. */
function webPhrases(): Map<string, string> {
  if (fromWeb) return fromWeb;
  const map = new Map<string, string>();
  const walk = (fr: unknown, en: unknown) => {
    if (typeof fr === 'string') {
      if (typeof en === 'string' && !map.has(fr)) map.set(fr, en);
    } else if (fr && typeof fr === 'object' && en && typeof en === 'object') {
      for (const key of Object.keys(fr)) walk((fr as Record<string, unknown>)[key], (en as Record<string, unknown>)[key]);
    }
  };
  walk(i18nResources.fr, i18nResources.en);
  return (fromWeb = map);
}

export const englishOf = (source: string): string | undefined =>
  (phrases as Record<string, string>)[source] ?? webPhrases().get(source);

/** Screens are written in French: the French sentence is the key, `{name}` marks a value. */
export function translate(language: string, source: string, values?: Values): string {
  const template = language.startsWith('en') ? (englishOf(source) ?? source) : source;
  return values ? template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match)) : template;
}

let patterns: { match: RegExp; keys: string[]; english: string }[] | undefined;

/** Phrases with `{…}` holes, to recognise sentences already filled with values. */
function templates() {
  return (patterns ??= Object.entries(phrases as Record<string, string>)
    .filter(([source]) => /\{\w+\}/.test(source) && source.replace(/\{\w+\}|[^\p{L}]/gu, '').length >= 3)
    // The most specific phrase wins: « Cycle actif : {0} » before « Cycle {0} ».
    .sort(([a], [b]) => b.replace(/\{\w+\}/g, '').length - a.replace(/\{\w+\}/g, '').length)
    .map(([source, english]) => {
      const keys: string[] = [];
      const match = source
        .split(/(\{\w+\})/)
        .map((part) => {
          const hole = /^\{(\w+)\}$/.exec(part);
          if (!hole) return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          keys.push(hole[1]!);
          return '(.+?)';
        })
        .join('');
      return { match: new RegExp(`^${match}$`), keys, english };
    }));
}

/** Text as displayed: whole phrase, filled template, or parts joined by « · ». */
export function translateShown(language: string, shown: string): string {
  if (!language.startsWith('en')) return shown;
  const exact = englishOf(shown);
  if (exact !== undefined) return exact;
  for (const { match, keys, english } of templates()) {
    const found = match.exec(shown);
    if (!found) continue;
    return english.replace(/\{(\w+)\}/g, (hole, key: string) => {
      const value = found[keys.indexOf(key) + 1];
      return value === undefined ? hole : translateShown(language, value);
    });
  }
  return shown.includes(' · ') ? shown.split(' · ').map((part) => translateShown(language, part)).join(' · ') : shown;
}

/** The function changes with the language, so memoized renders recompute. */
export function useTx(): Tx {
  const { i18n } = useTranslation();
  const language = i18n?.language ?? 'fr';
  return useMemo<Tx>(() => (source, values) => translate(language, source, values), [language]);
}
