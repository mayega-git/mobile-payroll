/// <reference types="node" />
import fs from 'fs';
import path from 'path';

import { PAYROLL_MENU } from '@/features/payroll/MenuScreens';

const WEB = path.resolve(__dirname, '../../../../payroll-frontend/src');

describe('payroll menu', () => {
  it('has the entries, labels and order of the web payroll manager', () => {
    const sidebar = fs.readFileSync(`${WEB}/shared/lib/sidebar.ts`, 'utf8');
    const block = sidebar.slice(sidebar.indexOf('const PAYROLL_MANAGER_SECTIONS'));
    const nav = JSON.parse(fs.readFileSync(`${WEB}/shared/i18n/messages/fr/shell.json`, 'utf8')).nav;
    const web = [...block.slice(0, block.indexOf('\n];')).matchAll(/href:\s*"([^"]+)",\s*labelKey:\s*"nav\.([^"]+)"/g)];

    expect(PAYROLL_MENU.map((item) => [item.web, item.label])).toEqual(web.map(([, href, key]) => [href, nav[key!]]));
  });
});
