import { translateShown } from '@/shared/i18n/tx';

it('shows payroll screens in English when asked', () => {
  expect(translateShown('en', 'Aucun cycle de paie.')).toBe('No payroll cycle.');
  expect(translateShown('en', 'Cycle actif : 2026-12 · En revue')).toBe('Active cycle: 2026-12 · In review');
  expect(translateShown('fr', 'Aucun cycle de paie.')).toBe('Aucun cycle de paie.');
});
