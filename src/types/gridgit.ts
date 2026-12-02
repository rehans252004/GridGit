export type ColKey = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export const COL_KEYS: ColKey[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

export type CellFlag = 'none' | 'red' | 'amber' | 'emerald';

export interface SheetRow {
  id: string;
  cells: Record<ColKey, string>;
  flags?: Partial<Record<ColKey, CellFlag>>;
}

export interface VersionSnapshot {
  id: string;
  label: string;
  timestamp: string;
  author: string;
  summary: string;
  rows: SheetRow[];
}

export interface Collaborator {
  id: string;
  name: string;
  role: string;
  department: string;
  avatar: string;
  activeCell?: string;
  accentColor: string;
  specialty: string;
  availability: string;
  assignedRows: number;
  completedRows: number;
}

export type ReviewTargetType = 'cell' | 'visual';
export type SignOffType = 'none' | 'manager_approved' | 'faculty_verified';

export interface PRReviewThread {
  id: string;
  targetType: ReviewTargetType;
  targetRef: string;
  authorName: string;
  authorRole: string;
  authorAvatar: string;
  comment: string;
  timestamp: string;
  resolved: boolean;
  signOff: SignOffType;
  replies: Array<{
    id: string;
    author: string;
    text: string;
    timestamp: string;
  }>;
}

export interface AuditCommit {
  id: string;
  hash: string;
  timestamp: string;
  author: string;
  versionTag: string;
  message: string;
  diffStats: string;
  source: 'ai' | 'manual' | 'what-if' | 'fork' | 'import';
}

export type PrivacyMode = 'private' | 'public';

export interface GridRepo {
  id: string;
  title: string;
  slug: string;
  description: string;
  privacy: PrivacyMode;
  category: string;
  forksCount: number;
  headers: [string, string, string, string, string, string, string];
  numericCols: ColKey[];
  percentCols: ColKey[];
  activeVersionId: string;
  versions: VersionSnapshot[];
  executiveInsights: string[];
  reviews: PRReviewThread[];
  auditLog: AuditCommit[];
}

export interface PublicTemplate {
  id: string;
  title: string;
  slug: string;
  author: string;
  authorOrg: string;
  category: string;
  audience: string;
  forksCount: number;
  description: string;
  headers: [string, string, string, string, string, string, string];
  rows: SheetRow[];
  insights: string[];
}

export interface WhatIfState {
  expanded: boolean;
  revenueGrowthPct: number;
  costVariancePct: number;
  opsSpendPct: number;
}

export interface FormulaExplanation {
  cellCoord: string;
  formula: string;
  plainEnglish: string;
  stepByStep: string[];
  formulaLogic: string;
  tweakSuggestion: string;
}

export type ActiveView = 'spreadsheet' | 'dashboard' | 'reviews' | 'templates';

export type PresentationTheme = 'executive_navy' | 'slate_minimal' | 'emerald_growth';

export interface SavedProjectRecord {
  id: string;
  name: string;
  updatedAt: string;
  repo: GridRepo;
  pinnedCharts: string[];
  presentationTheme: PresentationTheme;
  dimensionCol: ColKey;
  yCol: ColKey;
  compareCol: ColKey | 'AVG';
  aggregation: 'sum' | 'avg' | 'count' | 'min' | 'max';
  currency: '$' | '₹';
}
