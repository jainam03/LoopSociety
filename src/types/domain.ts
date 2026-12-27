export type UserRole = 'resident' | 'committee' | 'operations';

export type IssueStatus =
  | 'REPORTED'
  | 'TRIAGED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'AWAITING_VERIFICATION'
  | 'VERIFIED_CLOSED'
  | 'REOPENED'
  | 'ESCALATED'
  | 'ON_HOLD';

export type IssuePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type IssueCategory =
  | 'Plumbing'
  | 'Electrical'
  | 'Lift & Elevator'
  | 'Housekeeping'
  | 'Security'
  | 'Parking'
  | 'Civil & Structural'
  | 'Water Supply';

export type WingName = 'Wing A' | 'Wing B' | 'Wing C' | 'Wing D' | 'Common Area';

export interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
  designation: string;
  wing?: WingName;
  flat?: string;
  department?: string;
  phone: string;
  avatarUrl?: string;
  initials: string;
}

export interface ActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  actorName: string;
  actorRole: UserRole | 'system';
  previousStatus?: IssueStatus;
  newStatus?: IssueStatus;
  note?: string;
}

export interface CommentEntry {
  id: string;
  timestamp: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
}

export interface EvidenceItem {
  id: string;
  uploadedAt: string;
  uploadedBy: string;
  uploadedRole: UserRole;
  kind: 'report' | 'progress' | 'resolution';
  url: string;
  caption: string;
}

export interface ResidentVerification {
  confirmed: boolean;
  rating?: number;
  feedback?: string;
  respondedAt: string;
  reopenCount: number;
}

export interface Issue {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  category: IssueCategory;
  priority: IssuePriority;
  status: IssueStatus;
  wing: WingName;
  flat: string;
  locationDetail: string;
  isPublicCommonArea: boolean;
  reporterId: string;
  reporterName: string;
  reporterFlat: string;
  assignedToId?: string;
  assignedToName?: string;
  assignedDepartment?: string;
  createdAt: string;
  updatedAt: string;
  targetDate: string;
  adminCompletedAt?: string;
  verifiedClosedAt?: string;
  estimatedCostInr?: number;
  reopenCount: number;
  evidence: EvidenceItem[];
  comments: CommentEntry[];
  activities: ActivityEntry[];
  verification?: ResidentVerification;
  triageReason?: string;
  sourceChannel?: 'portal' | 'whatsapp_sim';
  sourceMessageId?: string;
  sourceRawText?: string;
  incidentId?: string;
}

export interface IncomingSocietyMessage {
  id: string;
  channel: 'whatsapp_sim' | 'whatsapp_webhook';
  senderName: string;
  senderPhone: string;
  wing: WingName;
  flat: string;
  rawText: string;
  receivedAt: string;
  convertedIssueId?: string;
  convertedTicketNumber?: string;
  extractedCategory?: IssueCategory;
  extractedPriority?: IssuePriority;
  extractedLocation?: string;
  extractedSummary?: string;
  extractionReason?: string;
}

export type IncidentStatus =
  | 'SUGGESTED'
  | 'APPROVED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'AWAITING_VERIFICATION'
  | 'RESOLVED';

export interface IncidentUpdate {
  id: string;
  timestamp: string;
  authorName: string;
  authorRole: UserRole;
  body: string;
}

export interface Incident {
  id: string;
  incidentCode: string;
  title: string;
  summary: string;
  category: IssueCategory;
  priority: IssuePriority;
  wing: WingName;
  zoneLabel: string;
  affectedFlats: string[];
  linkedIssueIds: string[];
  status: IncidentStatus;
  assignedToId?: string;
  assignedToName?: string;
  assignedDepartment?: string;
  targetDate?: string;
  createdAt: string;
  approvedAt?: string;
  approvedBy?: string;
  updates: IncidentUpdate[];
  estimatedCostInr?: number;
}

export interface IncidentSuggestion {
  id: string;
  suggestedTitle: string;
  category: IssueCategory;
  priority: IssuePriority;
  wing: WingName;
  zoneLabel: string;
  locationCluster: string;
  affectedFlats: string[];
  linkedIssues: Issue[];
  matchReasons: string[];
  perIssueMatchNote: Record<string, string>;
  confidenceLabel: 'High match' | 'Needs review';
  suggestedAssigneeId: string;
  suggestedAssigneeName: string;
  suggestedDepartment: string;
  estimatedCostInr: number;
}

export type VisitorPassStatus = 'ACTIVE' | 'CHECKED_IN' | 'EXPIRED' | 'REVOKED';

export interface VisitorPass {
  id: string;
  passCode: string;
  visitorName: string;
  visitorPhone: string;
  purpose: 'Guest' | 'Delivery' | 'Domestic Help' | 'Maintenance Vendor' | 'Cab';
  hostResidentName: string;
  wing: WingName;
  flat: string;
  validFrom: string;
  validUntil: string;
  status: VisitorPassStatus;
  checkedInAt?: string;
  checkedOutAt?: string;
  verifiedBy?: string;
  vehicleNumber?: string;
}

export interface TriageSuggestion {
  category: IssueCategory;
  priority: IssuePriority;
  department: string;
  suggestedAssigneeId: string;
  suggestedAssigneeName: string;
  suggestedSlaDays: number;
  estimatedCostInr: number;
  matchedKeywords: string[];
  explanation: string;
}

export interface RecurringHistoryItem {
  id: string;
  ticketNumber: string;
  flat: string;
  title: string;
  status: IssueStatus;
  reopenCount: number;
  locationDetail: string;
  closedAt?: string;
  resolutionNote?: string;
  rating?: number;
}

export interface RecurringAlert {
  id: string;
  wing: WingName;
  category: IssueCategory;
  zoneLabel: string;
  count: number;
  openCount: number;
  closedCount: number;
  reopenedCount: number;
  issueIds: string[];
  ticketNumbers: string[];
  summary: string;
  recommendation: string;
  severity: 'HIGH' | 'MEDIUM';
  history: RecurringHistoryItem[];
}

export type SlaState = 'overdue' | 'due_soon' | 'on_track' | 'closed';

export interface StaffMetric {
  staffId: string;
  name: string;
  department: string;
  assignedCount: number;
  awaitingVerificationCount: number;
  verifiedClosedCount: number;
  overdueCount: number;
  reopenedCount: number;
  avgResolutionHours: number;
  totalEstimatedInr: number;
}

export interface SocietyInsights {
  totalIssues: number;
  openIssuesCount: number;
  highPriorityOpenCount: number;
  awaitingAssignment: number;
  inProgressCount: number;
  awaitingVerification: number;
  adminCompletedTotal: number;
  verifiedClosedCount: number;
  closedSampleCount: number;
  reopenedIssuesCount: number;
  totalReopenEvents: number;
  overdueCount: number;
  dueSoonCount: number;
  escalatedCount: number;
  avgResolutionHours: number;
  resolvedPercentage: number;
  verifiedByResidentPercentage: number;
  totalEstimatedSpendInr: number;
  categoryBreakdown: { category: IssueCategory; count: number; open: number }[];
  wingBreakdown: { wing: WingName; count: number; overdue: number }[];
  statusBreakdown: { name: string; count: number; fill: string }[];
  staffMetrics: StaffMetric[];
}

export const STATUS_LABELS: Record<IssueStatus, string> = {
  REPORTED: 'Reported',
  TRIAGED: 'Triaged',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In progress',
  AWAITING_VERIFICATION: 'Awaiting verification',
  VERIFIED_CLOSED: 'Verified closed',
  REOPENED: 'Reopened',
  ESCALATED: 'Escalated',
  ON_HOLD: 'On hold',
};

export const PRIORITY_LABELS: Record<IssuePriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  CRITICAL: 'Critical',
};

export const SLA_HOURS_BY_PRIORITY: Record<IssuePriority, number> = {
  CRITICAL: 24,
  HIGH: 48,
  MEDIUM: 96,
  LOW: 120,
};

export const SLA_LABELS_BY_PRIORITY: Record<IssuePriority, string> = {
  CRITICAL: 'Target within 24 hours',
  HIGH: 'Target within 48 hours',
  MEDIUM: 'Target within 4 days',
  LOW: 'Target within 5 days',
};

export const CORE_LOOP_STEPS: IssueStatus[] = [
  'REPORTED',
  'TRIAGED',
  'ASSIGNED',
  'IN_PROGRESS',
  'AWAITING_VERIFICATION',
  'VERIFIED_CLOSED',
];

export const ALL_CATEGORIES: IssueCategory[] = [
  'Plumbing',
  'Electrical',
  'Lift & Elevator',
  'Housekeeping',
  'Security',
  'Parking',
  'Civil & Structural',
  'Water Supply',
];

export const ALL_WINGS: WingName[] = [
  'Wing A',
  'Wing B',
  'Wing C',
  'Wing D',
  'Common Area',
];
