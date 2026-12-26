/** Demonstration mode: answers the payroll BFF routes from memory, nothing leaves the phone. */
import type { MobileSession } from '@/shared/types/auth';

type Row = Record<string, unknown>;

let store: Record<string, Row[]> | null = null;

/** The accounts that act on payroll, with the payroll rights they hold on the deployed backend. */
export const DEMO_ACCOUNTS = [
  {
    key: 'payroll',
    fullName: 'Paul Ndzana',
    title: 'Gestionnaire de paie',
    role: 'PAYROLL_MANAGER',
    permissions: ['hrm:payroll:read', 'hrm:payroll:run'],
    standalone: false,
  },
  {
    key: 'payroll.standalone',
    fullName: 'Nadege Biya',
    title: 'Administrateur paie autonome',
    role: 'PAYROLL_ADMIN',
    permissions: ['hrm:payroll:read', 'hrm:payroll:run', 'hrm:payroll:validate'],
    standalone: true,
  },
  {
    key: 'hr.admin',
    fullName: 'Clarisse Ngobassa',
    title: 'Administrateur des Ressources Humaines',
    role: 'HR_ADMIN',
    permissions: ['hrm:payroll:read', 'hrm:payroll:run', 'hrm:payroll:validate'],
    standalone: false,
  },
  {
    key: 'accountant',
    fullName: 'Brice Kamga',
    title: 'Comptable / Directeur Administratif et Financier',
    role: 'ACCOUNTANT',
    permissions: ['hrm:payroll:read', 'hrm:payroll:validate', 'accounting:post'],
    standalone: false,
  },
] as const;

export type DemoAccountKey = (typeof DEMO_ACCOUNTS)[number]['key'];

let mockEnabled = false;

/** State of the « données simulées » switch; a demo session exists only once an account is picked. */
export const isMockEnabled = () => mockEnabled;
export const setMockEnabled = (next: boolean) => {
  mockEnabled = next;
  store = null;
};

export const isDemoMode = () => store !== null;

export function startDemo(key: DemoAccountKey): MobileSession {
  const account = DEMO_ACCOUNTS.find((a) => a.key === key)!;
  store = seed();
  return {
    expiresAt: Math.floor(Date.now() / 1000) + 86_400,
    user: {
      id: account.key,
      userId: account.key,
      actorId: account.key,
      tenantId: 'demo',
      email: `${account.key}@example.test`,
      fullName: account.fullName,
      roles: [account.role],
      permissions: [...account.permissions],
    },
    workspace: {
      tenantId: 'demo',
      organizationId: 'demo',
      organizationName: account.standalone ? 'KmerLogistique SARL' : 'Sotracam SA',
      subscribedServices: account.standalone ? ['PAYROLL'] : ['HRM', 'PAYROLL'],
    },
    forcePasswordChange: false,
  } as MobileSession;
}

export function stopDemo() {
  store = null;
}

function seed(): Record<string, Row[]> {
  const employee = (id: string, displayName: string, position: string, baseSalary: number) => ({
    id,
    matricule: id.toUpperCase(),
    displayName,
    position,
    baseSalary,
    hireDate: '2024-01-15',
    active: true,
  });
  const run = (id: string, periode: string, status: string) => ({
    id,
    periode,
    status,
    runType: 'REGULAR',
    currency: 'XAF',
    nbEmployes: 3,
    totalGross: 1_450_000,
    totalEmployeeDeductions: 210_000,
    totalEmployerCharges: 240_000,
    totalIncomeTax: 95_000,
    totalNet: 1_240_000,
  });
  return {
    employees: [
      employee('emp-001', 'Sandrine Ngono', 'Comptable', 500_000),
      employee('emp-002', 'Alain Tchouameni', 'Chef d’atelier', 650_000),
      employee('emp-003', 'Brenda Fotso', 'Commerciale', 300_000),
    ],
    runs: [run('run-2', '2026-12', 'CALCULATED'), run('run-1', '2026-11', 'CLOSED')],
    variables: [
      { id: 'v1', employeeId: 'emp-001', periode: '2026-12', overtimeHoursDay: 4, bonuses: 50_000 },
    ],
    'pay-elements': [
      { id: 'p1', code: 'SAL_BASE', label: 'Salaire de base', category: 'EARNING', method: 'FORMULA', active: true },
      { id: 'p2', code: 'CNPS_PVID', label: 'Pension vieillesse', category: 'DEDUCTION', method: 'RATE', rate: 0.042, active: true },
    ],
    'tax-brackets': [
      {
        id: 't1',
        code: 'IRPP_CM',
        label: 'Barème IRPP',
        active: true,
        brackets: [
          { ordre: 1, lowerBound: 0, upperBound: 2_000_000, rate: 0.1 },
          { ordre: 2, lowerBound: 2_000_000, upperBound: null, rate: 0.15 },
        ],
      },
    ],
    'lookup-tables': [],
    retroactive: [
      { id: 'r1', employeeId: 'emp-002', originPeriod: '2026-09', targetPeriod: '2026-12', deltaGross: 40_000, deltaNet: 34_000, reason: 'Avancement', status: 'PENDING', currency: 'XAF' },
    ],
    'final-settlements': [],
    garnishments: [
      { id: 'g1', employeeId: 'emp-003', type: 'CREDITOR', beneficiary: 'Banque Démo', monthlyAmount: 25_000, remainingBalance: 150_000, status: 'ACTIVE' },
    ],
    documents: [],
  };
}

const PAYSLIP: Row[] = [
  { id: 'l1', libelle: 'Salaire de base', montant: 500_000 },
  { id: 'l2', libelle: 'Primes', montant: 50_000 },
  { id: 'l3', libelle: 'Cotisations sociales', montant: -23_100 },
  { id: 'l4', libelle: 'Impôts', montant: -30_000 },
];

const STATUS_AFTER: Record<string, string> = {
  validate: 'VALIDATED',
  reject: 'REJECTED',
  approve: 'APPROVED',
  'initiate-payment': 'PAYMENT_INITIATED',
  'mark-paid': 'PAID',
  close: 'CLOSED',
  suspend: 'SUSPENDED',
  resume: 'ACTIVE',
  apply: 'APPLIED',
  pay: 'PAID',
};

/** Same figures as the BFF computes, from the demonstration data. */
function demoDashboard(data: NonNullable<typeof store>) {
  const num = (value: unknown) => Number(value ?? 0);
  const runs = [...(data.runs ?? [])].sort((a, b) => String(b.periode).localeCompare(String(a.periode)));
  const current = runs[0];
  const cost = (r: Row) => num(r.totalGross) + num(r.totalEmployerCharges);
  const inStatus = (resource: string, ...statuses: string[]) =>
    (data[resource] ?? []).filter((r) => statuses.includes(String(r.status)));
  const employees = data.employees ?? [];
  return {
    currency: 'XAF',
    runsTotal: runs.length,
    hasCurrentMonthRun: false,
    workforce: { active: employees.filter((e) => e.active !== false).length, paidCurrent: num(current?.nbEmployes) },
    current: current ? { id: current.id, periode: current.periode, status: current.status } : null,
    kpis: current
      ? {
          headcount: num(current.nbEmployes),
          gross: num(current.totalGross),
          net: num(current.totalNet),
          deductions: num(current.totalEmployeeDeductions),
          incomeTax: num(current.totalIncomeTax),
          employerCharges: num(current.totalEmployerCharges),
          cost: cost(current),
        }
      : null,
    deltas: { gross: null, net: null, cost: null },
    evolution: runs.slice(0, 12).reverse().map((r) => ({ periode: r.periode, net: num(r.totalNet), cost: cost(r) })),
    pipeline: {
      toValidate: inStatus('runs', 'CALCULATED', 'REVIEW').length,
      toApprove: inStatus('runs', 'VALIDATED').length,
      toPay: inStatus('runs', 'APPROVED').length,
    },
    retro: { pending: inStatus('retroactive', 'PENDING').length, netDelta: 0 },
    settlements: { calculated: inStatus('final-settlements', 'CALCULATED').length, toPay: 0 },
    garnish: { active: inStatus('garnishments', 'ACTIVE').length, monthly: 0 },
    config: {
      payElementsActive: (data['pay-elements'] ?? []).filter((e) => e.active).length,
      payElementsTotal: (data['pay-elements'] ?? []).length,
      taxScalesActive: (data['tax-brackets'] ?? []).filter((e) => e.active).length,
      lookupActive: (data['lookup-tables'] ?? []).filter((e) => e.active).length,
    },
    ytd: {
      runs: runs.length,
      gross: runs.reduce((s, r) => s + num(r.totalGross), 0),
      employerCharges: runs.reduce((s, r) => s + num(r.totalEmployerCharges), 0),
    },
    recentRuns: runs.slice(0, 6).map((r) => ({
      id: r.id, periode: r.periode, status: r.status, headcount: num(r.nbEmployes), net: num(r.totalNet), cost: cost(r),
    })),
  };
}

export function demoRequest(path: string, method: string, body: unknown): unknown {
  const data = store!;
  const [route = '', query = ''] = path.split('?');
  const [, , , resource = '', id, action] = route.split('/');
  const params = new URLSearchParams(query);
  const input = (body ?? {}) as Row;

  if (resource === 'data-source') return { source: 'LOCAL' };
  if (route === '/api/agencies') return [];
  if (resource === 'dashboard') return demoDashboard(data);
  if (method === 'DELETE') {
    const row = data[resource]?.find((r) => r.id === id);
    if (row && ('status' in row) && resource !== 'employees') row.status = 'CANCELLED';
    else if (row) row.active = false;
    return row ?? {};
  }
  if (resource === 'documents' && action === 'verify') return { valid: true };
  if (resource === 'declarations' && id === 'csv') return { csv: 'matricule;nom;base' };
  if (resource === 'roster') return data.employees;
  if (resource === 'account' || route === '/api/auth/logout') return {};
  if (resource === 'entries') return PAYSLIP;
  if (resource === 'declarations') {
    return { periode: '2026-12', employeeCount: 3, totalGrossBase: 1_450_000, totalEmployee: 60_900, totalEmployer: 162_400, grandTotal: 223_300, items: [] };
  }
  if (resource === 'employees' && id === 'template') return { csv: 'matricule,nom,dateEmbauche,salaireBase' };
  if (resource === 'employees' && id === 'import') return { created: 0, updated: 0, errors: [] };
  if (resource === 'documents') {
    if (method === 'GET') return data.documents;
    const document = { id: `doc-${data.documents!.length + 1}`, type: id, fileName: 'demonstration.pdf', verificationCode: 'DEMO' };
    data.documents!.push(document);
    return document;
  }
  if (resource === 'runs' && action === 'entries') {
    return data.employees!.map((e) => ({ id: `entry-${e.id}`, employeeId: e.id, net: Number(e.baseSalary) * 0.85 }));
  }

  const rows = data[resource] ?? [];
  if (id && action) {
    const row = rows.find((r) => r.id === id);
    if (row && action === 'activate') row.active = true;
    else if (row) row.status = STATUS_AFTER[action] ?? row.status;
    return row ?? {};
  }
  if (id) return rows.find((r) => r.id === id) ?? {};
  if (method === 'GET') return rows;

  const created: Row = {
    id: `${resource}-${rows.length + 1}`,
    status: resource === 'runs' ? 'CALCULATED' : resource === 'garnishments' ? 'ACTIVE' : 'PENDING',
    active: resource === 'employees',
    ...input,
    periode: input.period ?? input.periode,
    employeeId: input.employeeId ?? params.get('employeeId') ?? undefined,
  };
  data[resource] = [created, ...rows];
  return created;
}
