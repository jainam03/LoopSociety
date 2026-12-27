import type {
  IncomingSocietyMessage,
  Incident,
  Issue,
  UserRole,
  VisitorPass,
} from '../types/domain';
import { createSeedIssues, createSeedVisitorPasses } from '../data/seedData';

const STORAGE_KEYS = {
  issues: 'loopsociety_v1_issues',
  visitorPasses: 'loopsociety_v1_visitor_passes',
  incidents: 'loopsociety_v1_incidents',
  intakeMessages: 'loopsociety_v1_intake_messages',
  dismissedSuggestions: 'loopsociety_v1_dismissed_suggestions',
  activeRole: 'loopsociety_v1_active_role',
  activeOpsStaffId: 'loopsociety_v1_active_ops_staff',
} as const;

/**
 * Clean data-access abstraction layer.
 * Replace `LocalStorageRepository` with a Supabase, Firebase, or REST
 * implementation without modifying UI components or business logic.
 */
export interface LoopSocietyRepository {
  getIssues(): Issue[];
  saveIssues(issues: Issue[]): boolean;
  getVisitorPasses(): VisitorPass[];
  saveVisitorPasses(passes: VisitorPass[]): boolean;
  getIncidents(): Incident[];
  saveIncidents(incidents: Incident[]): boolean;
  getIntakeMessages(): IncomingSocietyMessage[];
  saveIntakeMessages(messages: IncomingSocietyMessage[]): boolean;
  getDismissedSuggestionIds(): string[];
  saveDismissedSuggestionIds(ids: string[]): boolean;
  getActiveRole(): UserRole;
  saveActiveRole(role: UserRole): void;
  getActiveOpsStaffId(): string;
  saveActiveOpsStaffId(staffId: string): void;
  resetDemoData(): {
    issues: Issue[];
    visitorPasses: VisitorPass[];
    incidents: Incident[];
    intakeMessages: IncomingSocietyMessage[];
    dismissedSuggestionIds: string[];
  };
}

function safeReadArray<T>(key: string, fallback: () => T[]): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      const seed = fallback();
      window.localStorage.setItem(key, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as T[];
    }
    const seed = fallback();
    window.localStorage.setItem(key, JSON.stringify(seed));
    return seed;
  } catch {
    return fallback();
  }
}

function safeWriteJson<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`LoopSociety storage write failed for ${key}:`, err);
    return false;
  }
}

export class LocalStorageRepository implements LoopSocietyRepository {
  getIssues(): Issue[] {
    return safeReadArray<Issue>(STORAGE_KEYS.issues, createSeedIssues);
  }

  saveIssues(issues: Issue[]): boolean {
    return safeWriteJson(STORAGE_KEYS.issues, issues);
  }

  getVisitorPasses(): VisitorPass[] {
    return safeReadArray<VisitorPass>(STORAGE_KEYS.visitorPasses, createSeedVisitorPasses);
  }

  saveVisitorPasses(passes: VisitorPass[]): boolean {
    return safeWriteJson(STORAGE_KEYS.visitorPasses, passes);
  }

  getIncidents(): Incident[] {
    return safeReadArray<Incident>(STORAGE_KEYS.incidents, () => []);
  }

  saveIncidents(incidents: Incident[]): boolean {
    return safeWriteJson(STORAGE_KEYS.incidents, incidents);
  }

  getIntakeMessages(): IncomingSocietyMessage[] {
    return safeReadArray<IncomingSocietyMessage>(STORAGE_KEYS.intakeMessages, () => []);
  }

  saveIntakeMessages(messages: IncomingSocietyMessage[]): boolean {
    return safeWriteJson(STORAGE_KEYS.intakeMessages, messages);
  }

  getDismissedSuggestionIds(): string[] {
    return safeReadArray<string>(STORAGE_KEYS.dismissedSuggestions, () => []);
  }

  saveDismissedSuggestionIds(ids: string[]): boolean {
    return safeWriteJson(STORAGE_KEYS.dismissedSuggestions, ids);
  }

  getActiveRole(): UserRole {
    try {
      const val = window.localStorage.getItem(STORAGE_KEYS.activeRole);
      if (val === 'resident' || val === 'committee' || val === 'operations') {
        return val;
      }
    } catch {
      // ignore storage access issues
    }
    return 'committee';
  }

  saveActiveRole(role: UserRole): void {
    try {
      window.localStorage.setItem(STORAGE_KEYS.activeRole, role);
    } catch {
      // ignore storage access issues
    }
  }

  getActiveOpsStaffId(): string {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.activeOpsStaffId) || 'staff-mahesh';
    } catch {
      return 'staff-mahesh';
    }
  }

  saveActiveOpsStaffId(staffId: string): void {
    try {
      window.localStorage.setItem(STORAGE_KEYS.activeOpsStaffId, staffId);
    } catch {
      // ignore storage access issues
    }
  }

  resetDemoData(): {
    issues: Issue[];
    visitorPasses: VisitorPass[];
    incidents: Incident[];
    intakeMessages: IncomingSocietyMessage[];
    dismissedSuggestionIds: string[];
  } {
    const issues = createSeedIssues();
    const visitorPasses = createSeedVisitorPasses();
    const incidents: Incident[] = [];
    const intakeMessages: IncomingSocietyMessage[] = [];
    const dismissedSuggestionIds: string[] = [];
    this.saveIssues(issues);
    this.saveVisitorPasses(visitorPasses);
    this.saveIncidents(incidents);
    this.saveIntakeMessages(intakeMessages);
    this.saveDismissedSuggestionIds(dismissedSuggestionIds);
    return { issues, visitorPasses, incidents, intakeMessages, dismissedSuggestionIds };
  }
}

export const repository: LoopSocietyRepository = new LocalStorageRepository();
