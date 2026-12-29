export type RunnerPhase =
  | "idle"
  | "fetching"
  | "running"
  | "stopping"
  | "completed"
  | "stopped"
  | "error";

export type LogLevel = "info" | "success" | "warn" | "error" | "wait";

export type TargetTrackKey = "data-engineer" | "sde-ai";
export type TrackMode = "auto" | TargetTrackKey;

export interface AutomationStats {
  totalRows: number;
  validUsers: number;
  sent: number;
  failed: number;
  invalid?: number;
  bounced?: number;
  skipped: number;
  processed: number;
}

export interface LogEntry {
  id?: string;
  type: string;
  timestamp: string;
  phase?: RunnerPhase;
  trackMode?: TrackMode;
  level?: LogLevel;
  stage?: string;
  message?: string;
  currentEmail?: string;
  position?: number;
  total?: number;
  remainingSeconds?: number;
  targetTimestamp?: number;
  stats?: AutomationStats;
}

export interface RunnerState {
  isRunning: boolean;
  stopRequested: boolean;
  phase: RunnerPhase;
  trackMode: TrackMode;
  startedAt: string | null;
  finishedAt: string | null;
  currentEmail: string | null;
  lastError: string | null;
  stats: AutomationStats;
  recentLogs: LogEntry[];
  waitSeconds: number | null;
  waitTargetTimestamp: number | null;
}

export interface SheetContact {
  rowNumber: number;
  name: string;
  email: string;
  status: string;
  company: string;
  role: string;
  note?: string;
  inferredCompany: string;
  resolvedTrack: TargetTrackKey;
}

export interface ContactsSummary {
  totalRows: number;
  validContacts: number;
  sent: number;
  failed: number;
  invalid: number;
  bounced: number;
  pending: number;
}

export interface VerifyPendingResponse {
  checked: number;
  valid: number;
  invalid: number;
  unknown: number;
  smtpBlocked: boolean;
  invalidContacts: Array<{ rowNumber: number; email: string; reason: string }>;
}

export interface SyncBouncesResponse {
  skipped: boolean;
  reason?: string;
  scannedMessages: number;
  bouncedAddressesFound: number;
  matchedRows: number;
  updated: number;
  updatedEmails: Array<{ rowNumber: number; email: string; reason: string }>;
}

export interface ContactsResponse {
  contacts: SheetContact[];
  summary: ContactsSummary;
}

export interface PreviewEmailResponse {
  subject: string;
  html: string;
  companyName: string;
  recipientName: string;
  track: TargetTrackKey;
  trackLabel: string;
  signatureSubtitle: string;
  resumeLink: string;
}

export interface ExperienceItem {
  company: string;
  role: string;
  timeline: string;
  location: string;
  highlights: string[];
  techStack: string[];
}

export interface ProjectItem {
  name: string;
  tagline: string;
  tech: string[];
  highlights: string[];
}

export interface TrackProfile {
  id: TargetTrackKey;
  label: string;
  priority: number;
  resumeLink: string;
  headline: string;
  signatureSubtitle: string;
  summary: string;
  experience: ExperienceItem[];
  projects: ProjectItem[];
  skills: Record<string, string[]>;
}

export interface CandidateProfile {
  name: string;
  location: string;
  phone: string;
  email: string;
  primaryTrack: TargetTrackKey;
  headline: string;
  summary: string;
  education: {
    institution: string;
    shortInstitution: string;
    degree: string;
    shortDegree: string;
    timeline: string;
    gradYear: string;
    coursework: string[];
  };
  links: {
    portfolio: string;
    resume: string;
    linkedin: string;
    github: string;
    leetcode: string;
  };
  achievements: {
    leetcode: {
      title: string;
      rating: number;
      topPercent: string;
      problemsSolved: string;
    };
    deployedSystems: string;
  };
  experience: ExperienceItem[];
  projects: ProjectItem[];
  skills: Record<string, string[]>;
  tracks: Record<TargetTrackKey, TrackProfile>;
}

export interface SystemHealth {
  geminiConfigured: boolean;
  groqConfigured: boolean;
  gasConfigured: boolean;
  smtpConfigured: boolean;
  googleSheetConfigured: boolean;
  sheetName: string;
}

export interface ProfileResponse {
  profile: CandidateProfile;
  systemHealth: SystemHealth;
}
