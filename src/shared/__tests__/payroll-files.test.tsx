import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider } from '@/features/auth';
import { DashboardScreen } from '@/features/payroll/DashboardScreen';
import { EmployeesScreen } from '@/features/payroll/EmployeesScreen';
import { toBody } from '@/features/payroll/components';
import { DocumentsScreen } from '@/features/payroll/OutputScreens';
import { PayslipScreen } from '@/features/payroll/PayslipScreen';
import { toFraction } from '@/features/payroll/resources';
import { RunScreen, RunsScreen } from '@/features/payroll/RunScreens';
import { apiDownload, apiRequest } from '@/shared/api/client';
import { pickSaveFolder, pickTextFile, previewFile, printPdf, shareFile } from '@/shared/files/files';
import { checkCsv, csvFile, safeFileName } from '@/shared/files/types';
import { ACCOUNTS, installFakeServer, samplePdf, signIn, type AccountKey, type Call } from '@/test-support/fake-server';

const mockWrite = jest.fn(async (_file: { name: string }) => undefined);
jest.mock('@/shared/files/files', () => ({
  ...jest.requireActual('@/shared/files/types'),
  previewFile: jest.fn(async () => undefined),
  printPdf: jest.fn(async () => undefined),
  shareFile: jest.fn(async () => undefined),
  pickSaveFolder: jest.fn(),
  pickTextFile: jest.fn(),
}));

const pick = pickTextFile as jest.Mock;
const folder = pickSaveFolder as jest.Mock;

async function show(node: React.ReactElement, account: AccountKey = ACCOUNTS[0].key) {
  await mount(node, signIn(account));
}

async function mount(node: React.ReactElement, session: ReturnType<typeof signIn>) {
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <SessionProvider initialSession={session}>{node}</SessionProvider>
    </SafeAreaProvider>,
  );
}

const standalone = ACCOUNTS.find((a) => a.standalone)!.key;

describe('payroll documents and files', () => {
  let calls: Call[];
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    calls = installFakeServer();
    folder.mockResolvedValue(mockWrite);
  });

  it('downloads the bytes the server sends', async () => {
    signIn(ACCOUNTS[0].key);
    const content = await apiDownload('/api/files/any');
    expect(Buffer.from(content).toString('ascii')).toMatch(/^%PDF-1\.4[\s\S]*%%EOF$/);
    expect(content).toEqual(samplePdf());
  });

  it('views, prints, shares and saves the signed payslip of an entry', async () => {
    await show(<PayslipScreen entryId="entry-emp-001" runId="run-2" />);
    await fireEvent.press(await screen.findByTestId('entry-pdf-view'));
    await waitFor(() => expect(previewFile).toHaveBeenCalled());
    await fireEvent.press(screen.getByTestId('entry-pdf-print'));
    await waitFor(() => expect(printPdf).toHaveBeenCalled());
    await fireEvent.press(screen.getByTestId('entry-pdf-share'));
    await waitFor(() => expect(shareFile).toHaveBeenCalled());
    await fireEvent.press(screen.getByTestId('entry-pdf-save'));
    await waitFor(() => expect(mockWrite).toHaveBeenCalled());
    expect(mockWrite.mock.calls[0]![0].name).toBe('payslip-demonstration.pdf');
  });

  it('shows the employer, employee and employer charges of the payslip', async () => {
    await show(<PayslipScreen entryId="entry-emp-001" runId="run-2" />);
    expect(await screen.findByText('Sotracam SA (démonstration)')).toBeTruthy();
    expect(await screen.findByText('Sandrine Ngono')).toBeTruthy();
    expect(screen.getByText('Allocations familiales')).toBeTruthy();
    expect(screen.getAllByText(/^Base 550\s000 FCFA · Taux 7 %$/).length).toBeGreaterThan(0);
  });

  it('offers the PDF of a stored document', async () => {
    await show(<DocumentsScreen />);
    await fireEvent.press(await screen.findByTestId('document-employee-emp-001'));
    await fireEvent.press(await screen.findByTestId('work-certificate'));
    // The confirmation dialog is native: generate through the payslip list instead.
    await fireEvent.press(screen.getByTestId('generate-payslip'));
    await fireEvent.press(await screen.findByTestId('payslip-run-run-2'));
    expect(await screen.findByText('Voir le PDF')).toBeTruthy();
  });

  it('imports the CSV file chosen on the phone', async () => {
    pick.mockResolvedValue({ name: 'paie.csv', size: 60, text: async () => '\uFEFFmatricule,nom\nE1,Ada\n' });
    await show(<EmployeesScreen />, standalone);
    await fireEvent.press(await screen.findByTestId('open-import'));
    // The form is a page: the list behind it is gone.
    expect(screen.queryByTestId('new-employee')).toBeNull();
    await fireEvent.press(screen.getByTestId('csv-pick'));
    expect(await screen.findByText('paie.csv')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('csv-import'));
    expect(await screen.findByText('Rapport d’import')).toBeTruthy();
  });

  it('refuses a file that is too large before reading it', async () => {
    const read = jest.fn();
    pick.mockResolvedValue({ name: 'big.csv', size: 2_000_000, text: read });
    await show(<EmployeesScreen />, standalone);
    await fireEvent.press(await screen.findByTestId('open-import'));
    await fireEvent.press(screen.getByTestId('csv-pick'));
    expect(await screen.findByText(/trop volumineux/)).toBeTruthy();
    expect(read).not.toHaveBeenCalled();
    expect(screen.queryByTestId('csv-import')).toBeNull();
  });

  it('downloads every payslip of a paid run into one folder', async () => {
    const session = signIn(ACCOUNTS[0].key);
    await apiRequest('/api/payroll/runs/run-2/validate', { method: 'POST' });
    await mount(<RunScreen runId="run-2" />, session);
    await fireEvent.press(await screen.findByTestId('run-download'));
    expect(await screen.findByText('3 bulletin(s) enregistré(s).')).toBeTruthy();
    expect(folder).toHaveBeenCalledTimes(1);
    expect(mockWrite).toHaveBeenCalledTimes(3);
  });

  it('draws the dashboard charts and details the tapped month', async () => {
    await show(<DashboardScreen />);
    await fireEvent.press(await screen.findByTestId('bar-2026-11'));
    expect(screen.getByText('Coût 2026-11')).toBeTruthy();
  });

  it('launches a run with every employee ticked except those removed', async () => {
    await show(<RunsScreen />);
    await fireEvent.press(await screen.findByTestId('new-run'));
    expect(await screen.findByText('3 sélectionné(s)')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('option-excluded-emp-002'));
    expect(screen.getByText('2 sélectionné(s)')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('form-submit'));
    const posted = () => calls.find((c) => c.method === 'POST' && c.path === '/api/payroll/runs');
    await waitFor(() => expect(posted()).toBeDefined());
    const body = posted()!.body;
    expect(body).toMatchObject({ runType: 'REGULAR', employeeIds: ['emp-001', 'emp-003'] });
    expect(body).not.toHaveProperty('excluded');
  });

  function withAgencies() {
    const fixture = jest.mocked(globalThis.fetch).getMockImplementation()!;
    const reply = (data: unknown) => ({ ok: true, status: 200, json: async () => ({ ok: true, data }) }) as Response;
    const employee = (id: string, agencyId: string | null) => ({ id, displayName: id, status: 'ACTIVE', agencyId });
    jest.mocked(globalThis.fetch).mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/api/agencies')) return reply([{ id: 'ag-1', name: 'Douala' }]);
      if (url.includes('/api/payroll/roster')) return reply([employee('local', 'ag-1'), employee('invited', null), employee('other', 'ag-2')]);
      return fixture(input, init);
    });
  }

  async function launchForAgency(untick?: string) {
    withAgencies();
    await show(<RunsScreen />);
    await fireEvent.press(await screen.findByTestId('new-run'));
    await fireEvent.press(await screen.findByTestId('option-agencyId-ag-1'));
    if (untick) await fireEvent.press(screen.getByTestId(`option-excluded-${untick}`));
    await fireEvent.press(screen.getByTestId('form-submit'));
    const posted = () => calls.find((c) => c.method === 'POST' && c.path === '/api/payroll/runs');
    await waitFor(() => expect(posted()).toBeDefined());
    return posted()!.body;
  }

  // Same rule as the web: records created by invitation carry no agency and must stay selectable.
  it('keeps the employees without agency, and then does not send the agency', async () => {
    const body = await launchForAgency();
    expect(body).toMatchObject({ employeeIds: ['local', 'invited'] });
    expect(body).not.toHaveProperty('agencyId');
  });

  it('sends the agency when every ticked employee belongs to it', async () => {
    const body = await launchForAgency('invited');
    expect(body).toMatchObject({ agencyId: 'ag-1', employeeIds: ['local'] });
  });

  // The rules of the web form `new-payroll-form.tsx`.
  it('locks the period on the current month', async () => {
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    await show(<RunsScreen />);
    await fireEvent.press(await screen.findByTestId('new-run'));
    expect(screen.getByText(`Nouveau cycle · ${month}`)).toBeTruthy();
    expect(screen.queryByPlaceholderText('AAAA-MM')).toBeNull();
    await screen.findByText('3 sélectionné(s)');
    await fireEvent.press(screen.getByTestId('form-submit'));
    const posted = () => calls.find((c) => c.method === 'POST' && c.path === '/api/payroll/runs');
    await waitFor(() => expect(posted()).toBeDefined());
    expect(posted()!.body).toMatchObject({ period: month });
  });

  it('requires an agency when the organisation has some', async () => {
    withAgencies();
    await show(<RunsScreen />);
    await fireEvent.press(await screen.findByTestId('new-run'));
    await screen.findByTestId('option-agencyId-ag-1');
    await fireEvent.press(screen.getByTestId('form-submit'));
    expect(await screen.findByText('Agence : champ obligatoire.')).toBeTruthy();
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('launches nothing when the employees cannot be loaded', async () => {
    const fixture = jest.mocked(globalThis.fetch).getMockImplementation()!;
    jest.mocked(globalThis.fetch).mockImplementation(async (input, init) =>
      String(input).includes('/api/payroll/roster')
        ? ({ ok: false, status: 502, json: async () => ({ ok: false, message: 'Annuaire indisponible.' }) } as Response)
        : fixture(input, init),
    );
    await show(<RunsScreen />);
    await fireEvent.press(await screen.findByTestId('new-run'));
    await fireEvent.press(screen.getByTestId('form-submit'));
    expect(await screen.findByText('La liste des salariés n’a pas pu être chargée : aucun cycle lancé.')).toBeTruthy();
    expect(calls.filter((c) => c.method === 'POST')).toEqual([]);
  });

  it('sends rates typed in percent as fractions', () => {
    expect(toFraction(4.2)).toBe(0.042);
    expect(toBody([{ key: 'rate', label: 'Taux', type: 'number' }], { rate: '4,2' })).toEqual({ rate: 4.2 });
  });

  it('checks CSV content and file names', () => {
    expect(checkCsv('\uFEFFa;b\r\n1;2\r\n')).toEqual({ csv: 'a;b\r\n1;2\r\n', lines: 1 });
    expect(() => checkCsv('a,b\n')).toThrow('aucune ligne');
    expect(() => checkCsv('nom\nAm\uFFFDlie')).toThrow('UTF-8');
    expect(safeFileName('../a/b:c.pdf')).toBe('_a_b_c.pdf');
    expect(csvFile('x.csv', 'a').content).toBe('\uFEFFa');
  });
});
