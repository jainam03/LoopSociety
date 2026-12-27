import type {
  Incident,
  IncidentSuggestion,
  Issue,
  IssueCategory,
  IssuePriority,
  WingName,
} from '../types/domain';
import { OPERATIONS_STAFF } from '../data/seedData';
import { formatDateTime, formatInr, formatShortDate } from './intelligence';

const CONTEXT_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'this', 'that', 'have', 'been',
  'your', 'our', 'team', 'hello', 'urgent', 'please', 'today', 'again', 'since',
  'morning', 'check', 'can', 'looks', 'like', 'there', 'near', 'about', 'after',
  'reported', 'via', 'whatsapp', 'simulation', 'resident',
]);

const WATER_LEAK_CONTEXT = new Set([
  'leak', 'leaking', 'dripping', 'drip', 'seepage', 'damp', 'dampness', 'wet',
  'trickling', 'soaked', 'water', 'pipe', 'riser', 'shaft', 'duct', 'ceiling', 'paint',
]);

function extractContextTokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !CONTEXT_STOP_WORDS.has(w))
  );
}

function getDefaultStaffForCategory(category: IssueCategory) {
  if (category === 'Plumbing' || category === 'Water Supply') {
    return OPERATIONS_STAFF.find((s) => s.id === 'staff-mahesh') || OPERATIONS_STAFF[0];
  }
  if (category === 'Electrical' || category === 'Lift & Elevator') {
    return OPERATIONS_STAFF.find((s) => s.id === 'staff-suresh') || OPERATIONS_STAFF[0];
  }
  if (category === 'Security' || category === 'Parking') {
    return OPERATIONS_STAFF.find((s) => s.id === 'staff-vikram') || OPERATIONS_STAFF[0];
  }
  if (category === 'Civil & Structural') {
    return OPERATIONS_STAFF.find((s) => s.id === 'staff-dinesh') || OPERATIONS_STAFF[0];
  }
  return OPERATIONS_STAFF.find((s) => s.id === 'staff-rekha') || OPERATIONS_STAFF[0];
}

function highestPriority(issues: Issue[]): IssuePriority {
  const rank: Record<IssuePriority, number> = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };
  return issues.reduce<IssuePriority>(
    (best, cur) => (rank[cur.priority] > rank[best] ? cur.priority : best),
    'MEDIUM'
  );
}

function isWaterLeakIssue(issue: Issue): boolean {
  const text = `${issue.title} ${issue.description}`.toLowerCase();
  return (
    issue.category === 'Plumbing' ||
    issue.category === 'Water Supply' ||
    [...WATER_LEAK_CONTEXT].filter((k) => text.includes(k)).length >= 2
  );
}

export type LocationCluster =
  | 'riser_shaft'
  | 'basement_parking'
  | 'lift_shaft'
  | 'corridor_lobby'
  | 'terrace_roof'
  | 'utility_chute'
  | 'gate_compound'
  | 'general_wing';

export function inferLocationCluster(issue: {
  title: string;
  description: string;
  locationDetail: string;
  category: IssueCategory;
}): LocationCluster {
  const text = `${issue.title} ${issue.description} ${issue.locationDetail}`.toLowerCase();
  if (
    text.includes('basement') ||
    text.includes('parking') ||
    text.includes('pillar') ||
    text.includes('bay ') ||
    text.includes('ramp') ||
    text.includes('stilt')
  ) {
    return 'basement_parking';
  }
  if (text.includes('lift') || text.includes('elevator') || issue.category === 'Lift & Elevator') {
    return 'lift_shaft';
  }
  if (
    text.includes('riser') ||
    text.includes('shaft') ||
    text.includes('duct') ||
    text.includes('vertical pipe') ||
    text.includes('kitchen ceiling') ||
    text.includes('bathroom') ||
    text.includes('toilet') ||
    text.includes('skirting') ||
    text.includes('utility sink')
  ) {
    return 'riser_shaft';
  }
  if (text.includes('terrace') || text.includes('parapet') || text.includes('overhead tank')) {
    return 'terrace_roof';
  }
  if (text.includes('chute') || text.includes('garbage') || text.includes('waste')) {
    return 'utility_chute';
  }
  if (text.includes('gate') || text.includes('barrier') || text.includes('cctv') || text.includes('compound')) {
    return 'gate_compound';
  }
  if (text.includes('corridor') || text.includes('lobby') || text.includes('staircase') || text.includes('stairwell')) {
    return 'corridor_lobby';
  }
  return 'general_wing';
}

export function formatLocationClusterLabel(cluster: LocationCluster, wing: WingName): string {
  switch (cluster) {
    case 'riser_shaft':
      return `${wing} vertical riser / plumbing shaft`;
    case 'basement_parking':
      return `${wing} basement / parking zone`;
    case 'lift_shaft':
      return `${wing} lift & elevator shaft`;
    case 'corridor_lobby':
      return `${wing} corridor / lift lobby`;
    case 'terrace_roof':
      return `${wing} terrace / overhead tank`;
    case 'utility_chute':
      return `${wing} utility & garbage chute`;
    case 'gate_compound':
      return `${wing} gate / perimeter`;
    default:
      return `${wing} shared zone`;
  }
}

/**
 * SocietySignal Incident Suggestion Engine:
 * Groups unlinked active complaints ONLY when they share the same Wing, topic,
 * AND specific location cluster (avoiding naive wing+category merges).
 * For broad `general_wing` complaints, at least 2 shared context keywords are required.
 * Always requires explicit committee review and approval before creating an incident.
 */
export function buildIncidentSuggestions(issues: Issue[]): IncidentSuggestion[] {
  const unlinkedActive = issues.filter(
    (i) => !i.incidentId && i.status !== 'VERIFIED_CLOSED'
  );

  const buckets = new Map<string, Issue[]>();
  for (const issue of unlinkedActive) {
    const normalizedTopic = isWaterLeakIssue(issue) ? 'Plumbing' : issue.category;
    const locationCluster = inferLocationCluster(issue);
    const key = `${issue.wing}__${normalizedTopic}__${locationCluster}`;
    const list = buckets.get(key) ?? [];
    list.push(issue);
    buckets.set(key, list);
  }

  const suggestions: IncidentSuggestion[] = [];
  for (const [key, list] of buckets.entries()) {
    if (list.length < 2) continue;

    const [wing, category, locationCluster] = key.split('__') as [
      WingName,
      IssueCategory,
      LocationCluster,
    ];

    // Compute per-issue tokens and shared keywords across cluster
    const issueTokensMap = new Map<string, Set<string>>();
    const tokenCounts = new Map<string, number>();
    for (const issue of list) {
      const tokens = extractContextTokens(
        `${issue.title} ${issue.description} ${issue.locationDetail}`
      );
      issueTokensMap.set(issue.id, tokens);
      for (const t of tokens) {
        tokenCounts.set(t, (tokenCounts.get(t) || 0) + 1);
      }
    }

    const sharedKeywords = Array.from(tokenCounts.entries())
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word]) => word);

    // Do NOT suggest grouping generic complaints without shared contextual evidence
    if (locationCluster === 'general_wing' && sharedKeywords.length < 2) {
      continue;
    }

    const affectedFlats = Array.from(new Set(list.map((i) => i.flat))).sort();
    const zoneLabel = formatLocationClusterLabel(locationCluster, wing);
    const hasWaterRiser =
      category === 'Plumbing' && locationCluster === 'riser_shaft' && list.some((i) => isWaterLeakIssue(i));

    const suggestedTitle = hasWaterRiser
      ? `${wing} vertical riser water-leakage incident (${affectedFlats.length} flats)`
      : `${zoneLabel} — ${category.toLowerCase()} incident (${list.length} reports)`;

    const matchReasons = [
      `Same building (${wing}) and location zone (${zoneLabel})`,
      `${list.length} active ungrouped reports across ${affectedFlats.join(', ')}`,
    ];
    if (sharedKeywords.length > 0) {
      matchReasons.push(`Shared context keywords: ${sharedKeywords.join(', ')}`);
    } else {
      matchReasons.push('Same location zone — review individual wording before approving.');
    }

    const perIssueMatchNote: Record<string, string> = {};
    for (const issue of list) {
      const tokens = issueTokensMap.get(issue.id) || new Set<string>();
      const matched = sharedKeywords.filter((kw) => tokens.has(kw));
      perIssueMatchNote[issue.id] =
        matched.length > 0
          ? `Shared terms: ${matched.slice(0, 3).join(', ')} · ${locationCluster.replace(/_/g, ' ')}`
          : `Matched ${zoneLabel}`;
    }

    const staff = getDefaultStaffForCategory(category);
    const totalEst = list.reduce((sum, i) => sum + (i.estimatedCostInr ?? 1500), 0);
    // Consolidated repair typically avoids duplicated callout costs (~30% est. savings)
    const consolidatedEst = Math.round((totalEst * 0.7) / 100) * 100;
    const isHighMatch =
      (locationCluster !== 'general_wing' && sharedKeywords.length >= 2) ||
      (list.length >= 3 && sharedKeywords.length >= 1);

    suggestions.push({
      id: `sug-${key}`,
      suggestedTitle,
      category,
      priority: list.length >= 3 ? 'HIGH' : highestPriority(list),
      wing,
      zoneLabel,
      locationCluster,
      affectedFlats,
      linkedIssues: [...list].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
      matchReasons,
      perIssueMatchNote,
      confidenceLabel: isHighMatch ? 'High match' : 'Needs review',
      suggestedAssigneeId: staff.id,
      suggestedAssigneeName: staff.name,
      suggestedDepartment: staff.department || 'Operations',
      estimatedCostInr: Math.max(2500, consolidatedEst),
    });
  }

  return suggestions.sort(
    (a, b) => b.linkedIssues.length - a.linkedIssues.length
  );
}

/**
 * Generates a concise committee-facing operational summary for an approved Incident.
 */
export function generateIncidentSummary(
  incident: Incident,
  linkedIssues: Issue[],
  societyName = 'Silver Oak Residency'
): string {
  const reporters = Array.from(new Set(linkedIssues.map((i) => `${i.reporterName} (${i.flat})`)));
  const waCount = linkedIssues.filter((i) => i.sourceChannel === 'whatsapp_sim').length;

  const lines = [
    `SOCIETYSIGNAL — OPERATIONAL INCIDENT SUMMARY`,
    `Society: ${societyName}`,
    `Incident: ${incident.incidentCode} · ${incident.title}`,
    `Generated: ${formatDateTime(new Date().toISOString())}`,
    `--------------------------------------------------`,
    `Status: ${incident.status.replace(/_/g, ' ')} | Priority: ${incident.priority}`,
    `Location / Zone: ${incident.zoneLabel}`,
    `Affected Flats (${incident.affectedFlats.length}): ${incident.affectedFlats.join(', ')}`,
    `Original Reports Linked: ${linkedIssues.length} (${waCount} via WhatsApp simulation)`,
    `Estimated Consolidated Budget: ${formatInr(incident.estimatedCostInr)}`,
    ``,
    `Maintenance Response`,
    `Assigned Team: ${incident.assignedToName || 'Unassigned'}${incident.assignedDepartment ? ` — ${incident.assignedDepartment}` : ''}`,
    `Committee Approved: ${incident.approvedAt ? `${formatDateTime(incident.approvedAt)} by ${incident.approvedBy || 'Committee'}` : 'Pending approval'}`,
    `Target Resolution: ${incident.targetDate ? formatShortDate(incident.targetDate) : 'TBD'}`,
    ``,
    `Linked Resident Reports (Preserved)`,
    ...linkedIssues.map(
      (i, idx) =>
        `${idx + 1}. ${i.ticketNumber} · ${i.flat} (${i.reporterName}) [${i.sourceChannel === 'whatsapp_sim' ? 'WhatsApp' : 'Portal'}]: ${i.sourceRawText ? `"${i.sourceRawText}"` : i.title}`
    ),
    ``,
    `Reporters Notified: ${reporters.join(', ')}`,
    ``,
    `Consolidated Updates`,
    ...(incident.updates.length > 0
      ? incident.updates.map((u) => `- ${formatDateTime(u.timestamp)} (${u.authorName}): ${u.body}`)
      : ['- No field updates logged yet.']),
    `--------------------------------------------------`,
    `Action Recommendation: Inspect shared ${incident.wing} infrastructure once and confirm resolution across all ${incident.affectedFlats.length} affected flats before final closure.`,
  ];

  return lines.join('\n');
}
