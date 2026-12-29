export type BadgeTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'orange'
  | 'violet'
  | 'teal'
  | 'gray';

function toneFromMap(
  status: string | undefined | null,
  map: Record<string, BadgeTone>,
  fallback: BadgeTone = 'gray',
): BadgeTone {
  if (!status) return fallback;
  return map[status.toUpperCase()] ?? fallback;
}

const LEAVE_TONES: Record<string, BadgeTone> = {
  APPROVED: 'success',
  PENDING: 'warning',
  REJECTED: 'danger',
  CANCELLED: 'gray',
};

const EMPLOYEE_TONES: Record<string, BadgeTone> = {
  ACTIVE: 'success',
  ON_LEAVE: 'info',
  SUSPENDED: 'warning',
  TERMINATED: 'danger',
};

const EXPENSE_TONES: Record<string, BadgeTone> = {
  DRAFT: 'gray',
  SUBMITTED: 'warning',
  APPROVED: 'info',
  REJECTED: 'danger',
  REIMBURSED: 'success',
};

const MISSION_TONES: Record<string, BadgeTone> = {
  DRAFT: 'gray',
  PENDING_ACCEPTANCE: 'warning',
  APPROVED: 'info',
  DECLINED: 'danger',
  IN_PROGRESS: 'orange',
  COMPLETED: 'success',
  CANCELLED: 'gray',
};

const TIMESHEET_TONES: Record<string, BadgeTone> = {
  VALIDATED: 'success',
  SUBMITTED: 'info',
  REJECTED: 'danger',
  DRAFT: 'gray',
};

const TRAINING_TONES: Record<string, BadgeTone> = {
  PLANNED: 'info',
  IN_PROGRESS: 'orange',
  COMPLETED: 'success',
  CANCELLED: 'gray',
};

const ENROLLMENT_TONES: Record<string, BadgeTone> = {
  ENROLLED: 'info',
  COMPLETED: 'success',
  CANCELLED: 'gray',
};

const TRAINING_REQUEST_TONES: Record<string, BadgeTone> = {
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'gray',
};

const REVIEW_TONES: Record<string, BadgeTone> = {
  DRAFT: 'gray',
  SUBMITTED: 'warning',
  ACKNOWLEDGED: 'info',
  FINALIZED: 'success',
};

const APTITUDE_TONES: Record<string, BadgeTone> = {
  APTE: 'success',
  APTE_AVEC_RESTRICTIONS: 'warning',
  INAPTE_TEMPORAIRE: 'danger',
  INAPTE_DEFINITIF: 'danger',
};

export const EXPENSE_CATEGORIES = [
  'TRANSPORT',
  'REPAS',
  'HEBERGEMENT',
  'MATERIEL',
  'AUTRES',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const leaveStatusTone = (status: string): BadgeTone => toneFromMap(status, LEAVE_TONES, 'info');
export const employeeStatusTone = (status: string): BadgeTone => toneFromMap(status, EMPLOYEE_TONES);
export const expenseStatusTone = (status: string): BadgeTone => toneFromMap(status, EXPENSE_TONES);
export const missionStatusTone = (status: string): BadgeTone => toneFromMap(status, MISSION_TONES);
export const timesheetStatusTone = (status: string): BadgeTone => toneFromMap(status, TIMESHEET_TONES);
export const trainingStatusTone = (status: string): BadgeTone => toneFromMap(status, TRAINING_TONES);
export const enrollmentStatusTone = (status: string): BadgeTone =>
  toneFromMap(status, ENROLLMENT_TONES);
export const trainingRequestStatusTone = (status: string): BadgeTone =>
  toneFromMap(status, TRAINING_REQUEST_TONES);
export const reviewStatusTone = (status: string): BadgeTone => toneFromMap(status, REVIEW_TONES);
export const aptitudeTone = (result: string): BadgeTone => toneFromMap(result, APTITUDE_TONES);

export function expenseCategoryTone(categorie: string | null | undefined): BadgeTone {
  return toneFromMap(categorie, {
    TRANSPORT: 'info',
    REPAS: 'orange',
    MEALS: 'orange',
    HEBERGEMENT: 'violet',
    LODGING: 'violet',
    MATERIEL: 'success',
    SUPPLIES: 'success',
  });
}

export function timesheetTotalHours(t: {
  heuresNormales: number | string;
  heuresSupplementaires: number | string;
  heuresNuit: number | string;
  heuresWeekend: number | string;
}): number {
  return (
    Number(t.heuresNormales) +
    Number(t.heuresSupplementaires) +
    Number(t.heuresNuit) +
    Number(t.heuresWeekend)
  );
}

export type AlertLevel = 'OK' | 'DUE_SOON' | 'OVERDUE';

export function alertLevel(dateISO: string, soonDays = 30): AlertLevel {
  const now = new Date();
  const target = new Date(dateISO);
  const diffDays = Math.floor((target.getTime() - now.getTime()) / 86_400_000);
  if (diffDays < 0) return 'OVERDUE';
  if (diffDays <= soonDays) return 'DUE_SOON';
  return 'OK';
}

export function alertTone(level: AlertLevel): BadgeTone {
  return toneFromMap(level, { OK: 'success', DUE_SOON: 'warning', OVERDUE: 'danger' });
}
