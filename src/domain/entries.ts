export const PAIN_SCALE = [
  { level: 1, term: 'Very Mild', description: 'Pain is barely noticeable and easy to ignore.' },
  { level: 2, term: 'Discomforting', description: 'Minor pain that is noticeable but not distracting.' },
  { level: 3, term: 'Tolerable', description: 'Noticeable pain that you can manage without much trouble.' },
  { level: 4, term: 'Distressing', description: 'Strong pain that interferes with concentration.' },
  { level: 5, term: 'Very Distressing', description: 'Strong, deep pain that makes activity difficult.' },
  { level: 6, term: 'Intense', description: 'Pain that dominates your senses and limits activity.' },
  {
    level: 7,
    term: 'Very Intense',
    description: 'Pain that completely dominates your senses and makes thinking unclear.',
  },
  { level: 8, term: 'Utterly Horrible', description: 'Pain so intense that you cannot think clearly.' },
  { level: 9, term: 'Excruciating', description: 'Pain so severe that you cannot tolerate it or function.' },
  {
    level: 10,
    term: 'Unimaginable / Unspeakable',
    description: 'Worst pain imaginable; overwhelming and incapacitating.',
  },
] as const;

export type PainLevel = (typeof PAIN_SCALE)[number]['level'];

export type Medication = {
  id: string;
  name: string;
  dosage: string;
  schedule: string;
  tabletsPerDose: number;
  maxTabletsPerPeriod: number;
  periodHours: number;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
};

export type TabletDoseLog = {
  id: string;
  medicationId?: string;
  medicationName: string;
  dosage: string;
  tablets: number;
  occurredAt: string; // ISO string
  notes?: string;
  createdAt: string; // ISO string
  updatedAt?: string; // ISO string
  legacy?: boolean;
};

export type PainCheckIn = {
  id: string;
  startedAt: string; // ISO string
  endedAt?: string; // ISO string; absent means open
  painLevel: PainLevel;
  startNote?: string;
  endNote?: string;
  createdAt: string; // ISO string
  updatedAt?: string; // ISO string
  legacy?: boolean;
};

export type LegacyPainEntry = {
  id: string;
  occurredAt: string;
  painLevel: number;
  notes?: string;
};

export type LegacyTabletIntakeEntry = {
  id: string;
  occurredAt: string;
  medicationName: string;
  dose: string;
  notes?: string;
};

export type BackupState = {
  lastBackupAt?: string;
};

export type NewMedication = Omit<Medication, 'id'>;
export type NewTabletDoseLog = Omit<TabletDoseLog, 'id'>;
export type NewPainCheckIn = Omit<PainCheckIn, 'id'>;

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function sortByOccurredAtDesc<T extends { occurredAt: string }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    const diff = new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime();
    if (diff !== 0) return diff;
    return 0;
  });
}

export function sortByStartedAtDesc(entries: PainCheckIn[]): PainCheckIn[] {
  return [...entries].sort((a, b) => {
    const diff = new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime();
    if (diff !== 0) return diff;
    return 0;
  });
}

export function getPainScaleEntry(level: number) {
  return PAIN_SCALE.find((entry) => entry.level === level);
}

export function isPainLevel(value: unknown): value is PainLevel {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10;
}
