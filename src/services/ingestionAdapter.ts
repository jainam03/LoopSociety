import type {
  IncomingSocietyMessage,
  IssueCategory,
  IssuePriority,
  WingName,
} from '../types/domain';
import { suggestTriage } from './triageEngine';
import { createId } from './imageUtils';

export interface RawChannelPayload {
  senderName: string;
  senderPhone?: string;
  wingHint?: WingName;
  flatHint?: string;
  text: string;
  receivedAt?: string;
}

export interface ExtractedIssueDraft {
  title: string;
  description: string;
  category: IssueCategory;
  priority: IssuePriority;
  wing: WingName;
  flat: string;
  locationDetail: string;
  department: string;
  suggestedAssigneeId: string;
  suggestedAssigneeName: string;
  suggestedSlaDays: number;
  estimatedCostInr: number;
  explanation: string;
}

/**
 * Modular Message Ingestion Adapter interface.
 * Replace `SimulatedWhatsAppAdapter` with a real WhatsApp Business Platform
 * webhook adapter (mapping Meta webhook JSON payloads) without altering UI components.
 */
export interface MessageIngestionAdapter {
  readonly channel: IncomingSocietyMessage['channel'];
  readonly modeLabel: string;
  readonly isSimulated: boolean;
  normalizeIncoming(payload: RawChannelPayload): IncomingSocietyMessage;
  extractStructuredDraft(message: IncomingSocietyMessage): ExtractedIssueDraft;
}

function detectFlatAndWing(
  text: string,
  fallbackWing: WingName,
  fallbackFlat: string
): { wing: WingName; flat: string; zone: string } {
  const flatMatch = text.match(/\b([ABCD])\s*-?\s*(\d{3,4})\b/i);
  let wing: WingName = fallbackWing;
  let flat = fallbackFlat;

  if (flatMatch) {
    const letter = flatMatch[1].toUpperCase();
    flat = `${letter}-${flatMatch[2]}`;
    wing = (`Wing ${letter}` as WingName);
  } else {
    const wingMatch = text.match(/\bwing\s*([ABCD])\b/i);
    if (wingMatch) {
      wing = (`Wing ${wingMatch[1].toUpperCase()}` as WingName);
    }
  }

  const lower = text.toLowerCase();
  let zone = `${wing}, ${flat}`;
  if (lower.includes('kitchen')) zone = `Kitchen ceiling / shaft wall (${flat})`;
  else if (lower.includes('bathroom') || lower.includes('toilet') || lower.includes('duct'))
    zone = `Bathroom vertical riser duct (${flat})`;
  else if (lower.includes('bedroom')) zone = `Bedroom outer duct wall (${flat})`;
  else if (lower.includes('lobby') || lower.includes('corridor'))
    zone = `${wing} lift lobby / corridor`;
  else if (lower.includes('basement') || lower.includes('parking'))
    zone = `${wing} basement parking zone`;
  else if (lower.includes('lift') || lower.includes('elevator'))
    zone = `${wing} lift shaft`;
  else if (lower.includes('shaft') || lower.includes('riser'))
    zone = `${wing} common plumbing shaft`;

  return { wing, flat, zone };
}

function buildCleanTitle(rawText: string, category: IssueCategory, zone: string): string {
  const cleaned = rawText
    .replace(/\s+/g, ' ')
    .replace(/^(hi|hello|hey|good morning|good evening|urgent|sir|madam)[,!\s-]*/i, '')
    .trim();

  if (cleaned.length >= 12 && cleaned.length <= 72) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  if (cleaned.length > 72) {
    const truncated = cleaned.slice(0, 68).replace(/\s+\S*$/, '');
    return `${truncated.charAt(0).toUpperCase() + truncated.slice(1)}...`;
  }
  return `${category} issue reported at ${zone}`;
}

export class SimulatedWhatsAppAdapter implements MessageIngestionAdapter {
  readonly channel = 'whatsapp_sim' as const;
  readonly modeLabel = 'WhatsApp Integration — Simulation Mode';
  readonly isSimulated = true;

  normalizeIncoming(payload: RawChannelPayload): IncomingSocietyMessage {
    const fallbackWing: WingName = payload.wingHint || 'Wing B';
    const fallbackFlat = (payload.flatHint || 'B-702').trim().toUpperCase();
    const detected = detectFlatAndWing(payload.text, fallbackWing, fallbackFlat);
    const triage = suggestTriage(payload.text);

    const category = triage?.category || 'Housekeeping';
    const priority = triage?.priority || 'MEDIUM';

    return {
      id: createId('wa'),
      channel: this.channel,
      senderName: payload.senderName.trim() || 'Society Resident',
      senderPhone: payload.senderPhone?.trim() || '+91 98200 00000',
      wing: detected.wing,
      flat: detected.flat,
      rawText: payload.text.trim(),
      receivedAt: payload.receivedAt || new Date().toISOString(),
      extractedCategory: category,
      extractedPriority: priority,
      extractedLocation: detected.zone,
      extractedSummary: buildCleanTitle(payload.text, category, detected.zone),
      extractionReason:
        triage?.explanation || 'Rule-based parser extracted location and default triage.',
    };
  }

  extractStructuredDraft(message: IncomingSocietyMessage): ExtractedIssueDraft {
    const detected = detectFlatAndWing(message.rawText, message.wing, message.flat);
    const triage = suggestTriage(message.rawText);

    const category: IssueCategory = message.extractedCategory || triage?.category || 'Plumbing';
    const priority: IssuePriority = message.extractedPriority || triage?.priority || 'MEDIUM';

    return {
      title: message.extractedSummary || buildCleanTitle(message.rawText, category, detected.zone),
      description: `Reported via WhatsApp simulation by ${message.senderName} (${detected.flat}): "${message.rawText}"`,
      category,
      priority,
      wing: detected.wing,
      flat: detected.flat,
      locationDetail: message.extractedLocation || detected.zone,
      department: triage?.department || 'General Operations',
      suggestedAssigneeId: triage?.suggestedAssigneeId || 'staff-mahesh',
      suggestedAssigneeName: triage?.suggestedAssigneeName || 'Mahesh Pawar',
      suggestedSlaDays: triage?.suggestedSlaDays || 2,
      estimatedCostInr: triage?.estimatedCostInr || 1500,
      explanation:
        triage?.explanation || 'Extracted from informal WhatsApp message using rule-based parser.',
    };
  }
}

export const defaultIngestionAdapter: MessageIngestionAdapter = new SimulatedWhatsAppAdapter();

/**
 * 5-resident acceptance scenario:
 * Five distinct residents in Wing B report the SAME underlying vertical riser
 * water-leakage problem using completely different informal wording.
 */
export const FIVE_RESIDENT_LEAK_SCENARIO: RawChannelPayload[] = [
  {
    senderName: 'Ananya Kulkarni',
    senderPhone: '+91 98204 31120',
    wingHint: 'Wing B',
    flatHint: 'B-702',
    text: 'Hi team, water is dripping continuously from my kitchen ceiling near the common shaft pipe since morning. Paint has started bubbling!',
  },
  {
    senderName: 'Priya Menon',
    senderPhone: '+91 98195 44210',
    wingHint: 'Wing B',
    flatHint: 'B-904',
    text: 'Urgent — the bathroom duct wall in B-904 is completely damp and wet patches are spreading along the skirting line after peak water supply.',
  },
  {
    senderName: 'Sandeep Mehta',
    senderPhone: '+91 98218 67102',
    wingHint: 'Wing B',
    flatHint: 'B-502',
    text: 'There is heavy water seepage coming down the shaft corner above our utility sink in B-502. Looks like the main vertical pipe is leaking.',
  },
  {
    senderName: 'Ramesh Nair',
    senderPhone: '+91 98331 55091',
    wingHint: 'Wing B',
    flatHint: 'B-1104',
    text: 'Hello secretary, dampness and dripping pipe sound inside the B-1104 bathroom shaft wall. Can the plumber inspect the riser line today?',
  },
  {
    senderName: 'Kavita Joshi',
    senderPhone: '+91 98209 18344',
    wingHint: 'Wing B',
    flatHint: 'B-302',
    text: 'Water trickling down the kitchen pipe duct in B-302 again — our wooden cabinet base is getting soaked and smells damp.',
  },
];

export const EXTRA_SAMPLE_MESSAGES: RawChannelPayload[] = [
  {
    senderName: 'Meera Iyer',
    senderPhone: '+91 98212 90876',
    wingHint: 'Wing A',
    flatHint: 'A-1102',
    text: 'Passenger Lift 1 in Wing A jerked hard while stopping on Floor 11 today morning. Please get the AMC engineer to check urgently.',
  },
  {
    senderName: 'Deepa Chatterjee',
    senderPhone: '+91 98203 77190',
    wingHint: 'Wing C',
    flatHint: 'C-801',
    text: 'The wet-waste garbage chute flap on 8th floor Wing C won’t shut properly and the corridor smells bad.',
  },
  {
    senderName: 'Vikram Deshpande',
    senderPhone: '+91 98670 31008',
    wingHint: 'Wing D',
    flatHint: 'D-1002',
    text: 'Barely any water pressure in the morning shower line on 10th floor Wing D between 6:30 and 8 am.',
  },
];
