// Screens are asserted in French; the device under test would otherwise be English.
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'fr', regionCode: 'CM' }] }));
