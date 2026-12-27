import type {
  Issue,
  IssueCategory,
  RecurringAlert,
  RecurringHistoryItem,
  SlaState,
  SocietyInsights,
  StaffMetric,
  WingName,
} from '../types/domain';
import { OPERATIONS_STAFF } from '../data/seedData';
import { formatLocationClusterLabel, inferLocationCluster } from './incidentIntelligence';

const HOUR_MS = 1000 * 60 * 60;
const DAY_MS = HOUR_MS * 24;

export function getSlaState(issue: Issue, now = Date.now()): SlaState {
  if (issue.status === 'VERIFIED_CLOSED') return 'closed';
  const targetMs = new Date(issue.targetDate).getTime();
  if (targetMs < now) return 'overdue';
  if (targetMs - now <= 48 * HOUR_MS) return 'due_soon';
  return 'on_track';
}

export function getDaysDeltaLabel(targetDate: string, now = Date.now()): string {
  const diffMs = new Date(targetDate).getTime() - now;
  const absHours = Math.round(Math.abs(diffMs) / HOUR_MS);
  const absDays = Math.floor(absHours / 24);
  if (diffMs < 0) {
    return absDays >= 1 ? `${absDays}d overdue` : `${Math.max(1, absHours)}h overdue`;
  }
  if (absDays >= 1) {
    return `Due in ${absDays}d`;
  }
  return `Due in ${Math.max(1, absHours)}h`;
}

export function formatInr(amount?: number): string {
  if (amount === undefined || Number.isNaN(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getLatestIssueUpdate(issue: Issue): {
  text: string;
  actor: string;
  timestamp: string;
} {
  const latestComment = issue.comments[issue.comments.length - 1];
  const latestActivity = issue.activities[issue.activities.length - 1];

  if (
    latestComment &&
    (!latestActivity ||
      new Date(latestComment.timestamp).getTime() >=
        new Date(latestActivity.timestamp).getTime())
  ) {
    return {
      text: latestComment.body,
      actor: latestComment.authorName,
      timestamp: latestComment.timestamp,
    };
  }
  if (latestActivity) {
    return {
      text: latestActivity.note ? `${latestActivity.action} — ${latestActivity.note}` : latestActivity.action,
      actor: latestActivity.actorName,
      timestamp: latestActivity.timestamp,
    };
  }
  return {
    text: 'Complaint logged and awaiting committee triage.',
    actor: issue.reporterName,
    timestamp: issue.createdAt,
  };
}

/**
 * Rule-based Recurring Issue Detection:
 * Groups complaints sharing the same Wing + Category + inferred location zone
 * to surface systemic maintenance problems alongside their previous resolution history.
 */
export function detectRecurringIssues(issues: Issue[]): RecurringAlert[] {
  const buckets = new Map<string, Issue[]>();
  for (const issue of issues) {
    const zone = inferLocationCluster(issue);
    const key = `${issue.wing}__${issue.category}__${zone}`;
    const list = buckets.get(key) ?? [];
    list.push(issue);
    buckets.set(key, list);
  }

  const alerts: RecurringAlert[] = [];
  for (const [key, list] of buckets.entries()) {
    if (list.length < 2) continue;
    const [wing, category, zone] = key.split('__') as [
      WingName,
      IssueCategory,
      ReturnType<typeof inferLocationCluster>,
    ];
    const openCount = list.filter((i) => i.status !== 'VERIFIED_CLOSED').length;
    const closedCount = list.filter((i) => i.status === 'VERIFIED_CLOSED').length;
    const reopenedCount = list.reduce((sum, i) => sum + i.reopenCount, 0);
    if (openCount === 0 && list.length < 3) continue;

    const severity: 'HIGH' | 'MEDIUM' =
      list.length >= 3 || openCount >= 2 || reopenedCount > 0 ? 'HIGH' : 'MEDIUM';
    const flats = Array.from(new Set(list.map((i) => i.flat))).join(', ');
    const zoneLabel = formatLocationClusterLabel(zone, wing);

    let recommendation = `Inspect shared ${zoneLabel} infrastructure and track a preventive maintenance check instead of isolated patches.`;
    if (category === 'Plumbing' && zone === 'riser_shaft') {
      recommendation = `Inspect the shared vertical riser shaft across flats ${flats} rather than patching individual ceilings.`;
    } else if (category === 'Plumbing' && zone === 'basement_parking') {
      recommendation = `Check overhead storm-water and drainage joints in ${zoneLabel} before applying surface sealants.`;
    } else if (category === 'Electrical') {
      recommendation = `Schedule an isolator & earthing inspection covering ${zoneLabel} to prevent recurring trips.`;
    } else if (category === 'Lift & Elevator') {
      recommendation = `Escalate repeated faults in ${zoneLabel} to the lift AMC vendor with prior ticket history attached.`;
    } else if (category === 'Water Supply') {
      recommendation = `Audit the booster pump pressure regulator and overhead tank valve serving ${wing}.`;
    }

    const history: RecurringHistoryItem[] = [...list]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((i) => ({
        id: i.id,
        ticketNumber: i.ticketNumber,
        flat: i.flat,
        title: i.title,
        status: i.status,
        reopenCount: i.reopenCount,
        locationDetail: i.locationDetail,
        closedAt: i.verifiedClosedAt,
        resolutionNote:
          i.verification?.feedback ||
          i.comments[i.comments.length - 1]?.body ||
          undefined,
        rating: i.verification?.rating,
      }));

    alerts.push({
      id: `rec-${key}`,
      wing,
      category,
      zoneLabel,
      count: list.length,
      openCount,
      closedCount,
      reopenedCount,
      issueIds: list.map((i) => i.id),
      ticketNumbers: list.map((i) => i.ticketNumber),
      summary: `${list.length} ${category.toLowerCase()} complaints at ${zoneLabel} (${flats})`,
      recommendation,
      severity,
      history,
    });
  }

  return alerts.sort(
    (a, b) => b.reopenedCount - a.reopenedCount || b.openCount - a.openCount || b.count - a.count
  );
}

export function computeInsights(issues: Issue[], now = Date.now()): SocietyInsights {
  const totalIssues = issues.length;
  const openIssuesCount = issues.filter((i) => i.status !== 'VERIFIED_CLOSED').length;
  const highPriorityOpenCount = issues.filter(
    (i) => i.status !== 'VERIFIED_CLOSED' && (i.priority === 'HIGH' || i.priority === 'CRITICAL')
  ).length;
  const awaitingAssignment = issues.filter(
    (i) => i.status === 'REPORTED' || i.status === 'TRIAGED'
  ).length;
  const inProgressCount = issues.filter(
    (i) => i.status === 'ASSIGNED' || i.status === 'IN_PROGRESS' || i.status === 'ON_HOLD'
  ).length;
  const awaitingVerification = issues.filter(
    (i) => i.status === 'AWAITING_VERIFICATION'
  ).length;
  const verifiedClosedCount = issues.filter((i) => i.status === 'VERIFIED_CLOSED').length;
  const adminCompletedTotal = issues.filter(
    (i) => i.status === 'AWAITING_VERIFICATION' || i.status === 'VERIFIED_CLOSED'
  ).length;
  const reopenedIssuesCount = issues.filter(
    (i) => i.status === 'REOPENED' || i.reopenCount > 0
  ).length;
  const totalReopenEvents = issues.reduce((acc, i) => acc + i.reopenCount, 0);
  const escalatedCount = issues.filter((i) => i.status === 'ESCALATED').length;

  let overdueCount = 0;
  let dueSoonCount = 0;
  for (const issue of issues) {
    const sla = getSlaState(issue, now);
    if (sla === 'overdue') overdueCount++;
    if (sla === 'due_soon') dueSoonCount++;
  }

  const closedWithTime = issues.filter((i) => i.verifiedClosedAt || i.adminCompletedAt);
  const closedSampleCount = closedWithTime.length;
  const avgResolutionHours =
    closedWithTime.length > 0
      ? Math.round(
          closedWithTime.reduce((sum, i) => {
            const end = new Date(i.verifiedClosedAt || i.adminCompletedAt!).getTime();
            const start = new Date(i.createdAt).getTime();
            return sum + Math.max(2, (end - start) / HOUR_MS);
          }, 0) / closedWithTime.length
        )
      : 0;

  const resolvedPercentage =
    totalIssues > 0 ? Math.round((adminCompletedTotal / totalIssues) * 100) : 0;
  const verifiedByResidentPercentage =
    totalIssues > 0 ? Math.round((verifiedClosedCount / totalIssues) * 100) : 0;

  const totalEstimatedSpendInr = issues.reduce((sum, i) => sum + (i.estimatedCostInr ?? 0), 0);

  // Category breakdown
  const catMap = new Map<IssueCategory, { count: number; open: number }>();
  for (const issue of issues) {
    const cur = catMap.get(issue.category) ?? { count: 0, open: 0 };
    cur.count += 1;
    if (issue.status !== 'VERIFIED_CLOSED') cur.open += 1;
    catMap.set(issue.category, cur);
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, v]) => ({ category, count: v.count, open: v.open }))
    .sort((a, b) => b.count - a.count);

  // Wing breakdown
  const wingMap = new Map<WingName, { count: number; overdue: number }>();
  for (const issue of issues) {
    const cur = wingMap.get(issue.wing) ?? { count: 0, overdue: 0 };
    cur.count += 1;
    if (getSlaState(issue, now) === 'overdue') cur.overdue += 1;
    wingMap.set(issue.wing, cur);
  }
  const wingBreakdown = Array.from(wingMap.entries())
    .map(([wing, v]) => ({ wing, count: v.count, overdue: v.overdue }))
    .sort((a, b) => b.count - a.count);

  const statusBreakdown = [
    { name: 'Intake & triage', count: awaitingAssignment, fill: '#6E7B76' },
    { name: 'Active work', count: inProgressCount, fill: '#1D4ED8' },
    { name: 'Awaiting verify', count: awaitingVerification, fill: '#B45309' },
    { name: 'Verified closed', count: verifiedClosedCount, fill: '#0F5C4D' },
    {
      name: 'Reopened / Escalated',
      count: issues.filter((i) => i.status === 'REOPENED' || i.status === 'ESCALATED').length,
      fill: '#B91C1C',
    },
  ];

  // Staff accountability metrics
  const staffMetrics: StaffMetric[] = OPERATIONS_STAFF.map((staff) => {
    const mine = issues.filter((i) => i.assignedToId === staff.id);
    const closed = mine.filter((i) => i.verifiedClosedAt || i.adminCompletedAt);
    const avgHrs =
      closed.length > 0
        ? Math.round(
            closed.reduce((s, i) => {
              const end = new Date(i.verifiedClosedAt || i.adminCompletedAt!).getTime();
              const start = new Date(i.createdAt).getTime();
              return s + Math.max(2, (end - start) / HOUR_MS);
            }, 0) / closed.length
          )
        : 0;
    return {
      staffId: staff.id,
      name: staff.name,
      department: staff.department || 'Operations',
      assignedCount: mine.filter((i) => i.status !== 'VERIFIED_CLOSED').length,
      awaitingVerificationCount: mine.filter((i) => i.status === 'AWAITING_VERIFICATION').length,
      verifiedClosedCount: mine.filter((i) => i.status === 'VERIFIED_CLOSED').length,
      overdueCount: mine.filter((i) => getSlaState(i, now) === 'overdue').length,
      reopenedCount: mine.reduce((s, i) => s + i.reopenCount, 0),
      avgResolutionHours: avgHrs,
      totalEstimatedInr: mine.reduce((s, i) => s + (i.estimatedCostInr ?? 0), 0),
    };
  });

  return {
    totalIssues,
    openIssuesCount,
    highPriorityOpenCount,
    awaitingAssignment,
    inProgressCount,
    awaitingVerification,
    adminCompletedTotal,
    verifiedClosedCount,
    closedSampleCount,
    reopenedIssuesCount,
    totalReopenEvents,
    overdueCount,
    dueSoonCount,
    escalatedCount,
    avgResolutionHours,
    resolvedPercentage,
    verifiedByResidentPercentage,
    totalEstimatedSpendInr,
    categoryBreakdown,
    wingBreakdown,
    statusBreakdown,
    staffMetrics,
  };
}

export function daysAgoIso(days: number, hoursOffset = 0): string {
  return new Date(Date.now() - days * DAY_MS - hoursOffset * HOUR_MS).toISOString();
}

export function daysFromNowIso(days: number, hoursOffset = 0): string {
  return new Date(Date.now() + days * DAY_MS + hoursOffset * HOUR_MS).toISOString();
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'into', 'this', 'that', 'have',
  'been', 'very', 'also', 'our', 'your', 'my', 'is', 'are', 'was', 'has', 'not',
]);

function extractTokens(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(words);
}

export interface DuplicateMatch {
  issue: Issue;
  score: number;
  reason: string;
}

/**
 * Rule-based duplicate detection for newly submitted complaints.
 * Checks active (non-verified-closed) issues sharing the same wing, flat,
 * category, or overlapping descriptive keywords.
 */
export function detectPotentialDuplicates(
  draft: { title: string; description: string; category: IssueCategory; wing: WingName; flat?: string },
  existingIssues: Issue[]
): DuplicateMatch[] {
  const draftTokens = extractTokens(`${draft.title} ${draft.description}`);
  const draftFlat = (draft.flat || '').trim().toLowerCase();
  const matches: DuplicateMatch[] = [];

  for (const issue of existingIssues) {
    if (issue.status === 'VERIFIED_CLOSED') continue;

    const sameWing = issue.wing === draft.wing;
    const sameCategory = issue.category === draft.category;
    const sameFlat = Boolean(draftFlat) && issue.flat.trim().toLowerCase() === draftFlat;

    const issueTokens = extractTokens(`${issue.title} ${issue.description}`);
    let overlap = 0;
    for (const token of draftTokens) {
      if (issueTokens.has(token)) overlap++;
    }

    let score = 0;
    const reasons: string[] = [];
    if (sameFlat && sameCategory) {
      score += 5;
      reasons.push(`same flat (${issue.flat}) and category`);
    } else if (sameWing && sameCategory) {
      score += 3;
      reasons.push(`same wing (${issue.wing}) and category`);
    } else if (sameWing && overlap >= 2) {
      score += 2;
      reasons.push(`same wing (${issue.wing})`);
    }

    if (overlap >= 2) {
      score += Math.min(4, overlap);
      reasons.push(`${overlap} matching keywords`);
    }

    if (score >= 4) {
      matches.push({
        issue,
        score,
        reason: reasons.join(' · '),
      });
    }
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, 3);
}

/**
 * Returns true if a visitor pass's validUntil timestamp has elapsed.
 */
export function isVisitorPassExpired(validUntilIso: string, now = Date.now()): boolean {
  const ts = new Date(validUntilIso).getTime();
  return Number.isNaN(ts) || ts < now;
}

/**
 * Generates a structured plain-text work order & resolution handover slip
 * suitable for sharing via WhatsApp, email, printing, or downloading.
 */
export function generateHandoverSummary(issue: Issue, societyName = 'Silver Oak Residency'): string {
  const lines = [
    `LOOPSOCIETY — WORK ORDER & HANDOVER SLIP`,
    `Society: ${societyName}`,
    `Ticket: ${issue.ticketNumber}`,
    `Generated: ${formatDateTime(new Date().toISOString())}`,
    `--------------------------------------------------`,
    `Issue: ${issue.title}`,
    `Category: ${issue.category} | Priority: ${issue.priority}`,
    `Location: ${issue.wing}, ${issue.flat} — ${issue.locationDetail}`,
    `Reported by: ${issue.reporterName} (${formatDateTime(issue.createdAt)})`,
    ``,
    `Description:`,
    issue.description,
    ``,
    `Assignment & SLA`,
    `Status: ${issue.status.replace(/_/g, ' ')}`,
    `Assigned technician: ${issue.assignedToName || 'Unassigned'}${issue.assignedDepartment ? ` (${issue.assignedDepartment})` : ''}`,
    `Target resolution date: ${formatShortDate(issue.targetDate)}`,
    `Estimated repair cost: ${formatInr(issue.estimatedCostInr)}`,
    `Evidence attached: ${issue.evidence.length} photo(s)`,
    `Reopen count: ${issue.reopenCount}`,
    ``,
    `Verification Record`,
    `Admin completion submitted: ${issue.adminCompletedAt ? formatDateTime(issue.adminCompletedAt) : 'Pending'}`,
    `Resident verification: ${
      issue.verification?.confirmed
        ? `Confirmed (${issue.verification.rating ?? '-'}/5) on ${formatDateTime(issue.verification.respondedAt)}${issue.verification.feedback ? ` — "${issue.verification.feedback}"` : ''}`
        : issue.status === 'AWAITING_VERIFICATION'
          ? 'Awaiting resident confirmation'
          : 'Not yet ready'
    }`,
    `--------------------------------------------------`,
    `Technician Signature: ___________________`,
    `Resident Sign-off:    ___________________`,
    `Committee Representative: _______________`,
  ];
  return lines.join('\n');
}

