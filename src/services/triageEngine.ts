import type { IssueCategory, IssuePriority, TriageSuggestion } from '../types/domain';

interface TriageRule {
  category: IssueCategory;
  department: string;
  assigneeId: string;
  assigneeName: string;
  keywords: string[];
  basePriority: IssuePriority;
  baseSlaDays: number;
  baseCostInr: number;
}

const TRIAGE_RULES: TriageRule[] = [
  {
    category: 'Plumbing',
    department: 'Plumbing & Sanitation',
    assigneeId: 'staff-mahesh',
    assigneeName: 'Mahesh Pawar',
    keywords: ['leak', 'leaking', 'leakage', 'seepage', 'pipe', 'tap', 'drain', 'flush', 'ceiling', 'damp', 'drip', 'bathroom', 'kitchen sink', 'choke', 'overflow'],
    basePriority: 'HIGH',
    baseSlaDays: 2,
    baseCostInr: 1800,
  },
  {
    category: 'Lift & Elevator',
    department: 'Lift & AMC Support',
    assigneeId: 'staff-suresh',
    assigneeName: 'Suresh Nair',
    keywords: ['lift', 'elevator', 'stuck', 'door', 'intercom lift', 'floor button', 'jerk', 'alarm', 'cabin'],
    basePriority: 'CRITICAL',
    baseSlaDays: 1,
    baseCostInr: 4500,
  },
  {
    category: 'Electrical',
    department: 'Electrical & Power',
    assigneeId: 'staff-suresh',
    assigneeName: 'Suresh Nair',
    keywords: ['light', 'power', 'spark', 'mcb', 'switch', 'short circuit', 'generator', 'dg', 'wiring', 'led', 'flicker', 'socket', 'inverter', 'dark'],
    basePriority: 'HIGH',
    baseSlaDays: 1,
    baseCostInr: 1200,
  },
  {
    category: 'Water Supply',
    department: 'Plumbing & Sanitation',
    assigneeId: 'staff-mahesh',
    assigneeName: 'Mahesh Pawar',
    keywords: ['water', 'pressure', 'tank', 'pump', 'motor', 'no water', 'muddy', 'smell', 'supply', 'overhead', 'borewell'],
    basePriority: 'HIGH',
    baseSlaDays: 1,
    baseCostInr: 2200,
  },
  {
    category: 'Security',
    department: 'Gate & Security',
    assigneeId: 'staff-vikram',
    assigneeName: 'Vikram Singh',
    keywords: ['gate', 'cctv', 'camera', 'guard', 'stranger', 'boom barrier', 'intercom', 'lock', 'access', 'entry', 'security', 'trespass'],
    basePriority: 'HIGH',
    baseSlaDays: 1,
    baseCostInr: 1500,
  },
  {
    category: 'Parking',
    department: 'Gate & Security',
    assigneeId: 'staff-vikram',
    assigneeName: 'Vikram Singh',
    keywords: ['parking', 'slot', 'bay', 'car', 'bike', 'ev charger', 'basement', 'ramp', 'sticker', 'blocked'],
    basePriority: 'MEDIUM',
    baseSlaDays: 3,
    baseCostInr: 800,
  },
  {
    category: 'Civil & Structural',
    department: 'Civil & Repairs',
    assigneeId: 'staff-dinesh',
    assigneeName: 'Dinesh Yadav',
    keywords: ['crack', 'plaster', 'tile', 'railing', 'concrete', 'pothole', 'terrace', 'waterproofing', 'wall', 'paint', 'slab'],
    basePriority: 'MEDIUM',
    baseSlaDays: 5,
    baseCostInr: 6500,
  },
  {
    category: 'Housekeeping',
    department: 'Housekeeping & Waste',
    assigneeId: 'staff-rekha',
    assigneeName: 'Rekha Devi',
    keywords: ['garbage', 'trash', 'clean', 'dirty', 'smell', 'pest', 'cockroach', 'mosquito', 'staircase', 'corridor', 'garden', 'waste', 'sweeping'],
    basePriority: 'LOW',
    baseSlaDays: 2,
    baseCostInr: 450,
  },
];

const URGENT_TERMS = ['urgent', 'emergency', 'sparking', 'stuck', 'flooding', 'burst', 'shock', 'fire', 'short circuit', 'hazard', 'immediately', 'children', 'elderly'];
const HIGH_TERMS = ['ceiling', 'major', 'heavy', 'continuous', 'since yesterday', 'broken', 'overflow', 'not working', 'no water'];

/**
 * Rule-based complaint categorisation & triage engine.
 * Runs fully client-side without requiring any external API key.
 */
export function suggestTriage(text: string): TriageSuggestion | null {
  const normalized = text.trim().toLowerCase();
  if (normalized.length < 8) return null;

  let bestRule = TRIAGE_RULES[0];
  let bestMatches: string[] = [];

  for (const rule of TRIAGE_RULES) {
    const matches = rule.keywords.filter((kw) => normalized.includes(kw));
    if (matches.length > bestMatches.length) {
      bestMatches = matches;
      bestRule = rule;
    }
  }

  if (bestMatches.length === 0) {
    return {
      category: 'Housekeeping',
      priority: 'MEDIUM',
      department: 'General Operations',
      suggestedAssigneeId: 'staff-rekha',
      suggestedAssigneeName: 'Rekha Devi',
      suggestedSlaDays: 3,
      estimatedCostInr: 500,
      matchedKeywords: [],
      explanation: 'No specific technical keywords matched. Defaulted to general operations review for committee triage.',
    };
  }

  let priority: IssuePriority = bestRule.basePriority;
  let slaDays = bestRule.baseSlaDays;

  if (URGENT_TERMS.some((term) => normalized.includes(term))) {
    priority = 'CRITICAL';
    slaDays = 1;
  } else if (HIGH_TERMS.some((term) => normalized.includes(term)) && priority !== 'CRITICAL') {
    priority = 'HIGH';
    slaDays = Math.min(slaDays, 2);
  }

  return {
    category: bestRule.category,
    priority,
    department: bestRule.department,
    suggestedAssigneeId: bestRule.assigneeId,
    suggestedAssigneeName: bestRule.assigneeName,
    suggestedSlaDays: slaDays,
    estimatedCostInr: bestRule.baseCostInr,
    matchedKeywords: bestMatches.slice(0, 4),
    explanation: `Matched ${bestMatches.slice(0, 3).map((k) => `"${k}"`).join(', ')} — routes to ${bestRule.department} (${bestRule.assigneeName}) with a ${slaDays}-day target.`,
  };
}
