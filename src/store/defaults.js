export const SCHEMA_VERSION = 2;

export const SUBJECT_COLORS = [
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Purple', hex: '#8b5cf6' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' },
  { name: 'Red', hex: '#ef4444' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'Orange', hex: '#f97316' },
  { name: 'Lime', hex: '#84cc16' },
  { name: 'Indigo', hex: '#6366f1' },
  { name: 'Teal', hex: '#14b8a6' },
  { name: 'Rose', hex: '#f43f5e' },
];

export const LAG_TYPES = [
  { id: 'concept', label: 'Concept Gap', color: '#ef4444' },
  { id: 'time', label: 'Time Management', color: '#f59e0b' },
  { id: 'silly', label: 'Silly Mistake', color: '#ec4899' },
  { id: 'guessing', label: 'Guessing / Neg', color: '#8b5cf6' },
  { id: 'reading', label: 'Reading Error', color: '#3b82f6' },
  { id: 'skipped', label: 'Skipped / Panic', color: '#06b6d4' },
];

export const EXAM_CATEGORIES = [
  'IBPS SO IT Officer',
  'IBPS PO',
  'SBI PO',
  'IBPS Clerk',
  'SBI Clerk',
  'RRB PO / SO',
  'RBI Grade B',
  'Sectional Mock',
  'Topic Test',
  'Other',
];

export const DEFAULT_SETTINGS = {
  dailyGoalMinutes: 480, // 8 hours
  dayStartHour: 5,
  dayEndHour: 24,
  pomodoroMinutes: 50,
  soundEnabled: true,
  autoOpenFocusOnTaskPlay: false,
};

export const INITIAL_SUBJECTS = [
  {
    id: 'subj_quant',
    name: 'Quantitative Aptitude',
    shortName: 'Quant',
    color: '#3b82f6',
    targetMinutesPerDay: 90,
    sortOrder: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'subj_reasoning',
    name: 'Reasoning Ability',
    shortName: 'Reasoning',
    color: '#8b5cf6',
    targetMinutesPerDay: 90,
    sortOrder: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'subj_english',
    name: 'English Language',
    shortName: 'English',
    color: '#10b981',
    targetMinutesPerDay: 60,
    sortOrder: 2,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'subj_ga',
    name: 'General / Banking Awareness',
    shortName: 'Banking GA',
    color: '#f59e0b',
    targetMinutesPerDay: 60,
    sortOrder: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'subj_it',
    name: 'Professional Knowledge – IT',
    shortName: 'IT Officer',
    color: '#ef4444',
    targetMinutesPerDay: 120,
    sortOrder: 4,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'subj_mocks',
    name: 'Mock Tests & Analysis',
    shortName: 'Mocks',
    color: '#ec4899',
    targetMinutesPerDay: 60,
    sortOrder: 5,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export function createInitialState() {
  return {
    version: SCHEMA_VERSION,
    subjects: INITIAL_SUBJECTS,
    study_sessions: [],
    active_timer: null,
    exams: [],
    tasks: [],
    mocks: [],
    lags: [],
    settings: { ...DEFAULT_SETTINGS },
    updatedAt: new Date().toISOString(),
  };
}
