import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  GitMerge,
  MessageCircle,
  Play,
  Send,
  Trash2,
} from 'lucide-react';
import {
  ALL_WINGS,
  type IncomingSocietyMessage,
  type IncidentSuggestion,
  type Issue,
  type WingName,
} from '../../types/domain';
import {
  defaultIngestionAdapter,
  EXTRA_SAMPLE_MESSAGES,
  FIVE_RESIDENT_LEAK_SCENARIO,
  type RawChannelPayload,
} from '../../services/ingestionAdapter';
import { detectPotentialDuplicates, formatDateTime } from '../../services/intelligence';
import { PriorityText } from '../ui/StatusDisplay';

export function WhatsAppIntakeWorkspace({
  messages,
  issues,
  incidentSuggestions,
  onIngestMessages,
  onClearMessages,
  onSelectIssue,
  onGoToIncidents,
}: {
  messages: IncomingSocietyMessage[];
  issues: Issue[];
  incidentSuggestions: IncidentSuggestion[];
  onIngestMessages: (payloads: RawChannelPayload[]) => void;
  onClearMessages: () => void;
  onSelectIssue: (issueId: string) => void;
  onGoToIncidents: () => void;
}) {
  const [senderName, setSenderName] = useState('Aarti Verma');
  const [wing, setWing] = useState<WingName>('Wing B');
  const [flat, setFlat] = useState('B-604');
  const [text, setText] = useState('');

  const livePreview = useMemo(() => {
    if (text.trim().length < 8) return null;
    const normalized = defaultIngestionAdapter.normalizeIncoming({
      senderName,
      wingHint: wing,
      flatHint: flat,
      text,
    });
    const draft = defaultIngestionAdapter.extractStructuredDraft(normalized);
    const duplicates = detectPotentialDuplicates(
      {
        title: draft.title,
        description: draft.description,
        category: draft.category,
        wing: draft.wing,
        flat: draft.flat,
      },
      issues
    );
    return { draft, duplicates };
  }, [senderName, wing, flat, text, issues]);

  const handleSendCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 6) return;
    onIngestMessages([
      {
        senderName: senderName.trim() || 'Resident',
        wingHint: wing,
        flatHint: flat.trim() || `${wing.slice(-1)}-101`,
        text: text.trim(),
      },
    ]);
    setText('');
  };

  const scenarioAlreadyLoaded = useMemo(
    () =>
      FIVE_RESIDENT_LEAK_SCENARIO.every((sample) =>
        messages.some((m) => m.senderName === sample.senderName && m.flat === sample.flatHint)
      ),
    [messages]
  );

  const convertedFromChatCount = useMemo(
    () => issues.filter((i) => i.sourceChannel === 'whatsapp_sim').length,
    [issues]
  );

  const issueById = useMemo(() => {
    const map = new Map<string, Issue>();
    issues.forEach((i) => map.set(i.id, i));
    return map;
  }, [issues]);

  return (
    <div className="space-y-6">
      {/* Honest Simulation Mode Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E5]">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0F5C4D] bg-[#E7F1EE] border border-[#C6DFD7] px-2.5 py-1 rounded">
            <MessageCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{defaultIngestionAdapter.modeLabel}</span>
          </div>
          <h1 className="text-2xl font-semibold text-[#141C19] tracking-tight">
            SocietySignal message intake
          </h1>
          <p className="text-xs text-[#4A5752] max-w-2xl">
            WhatsApp is one intake channel feeding the Verified Resolution Loop — not the whole system. This simulator uses a decoupled <code className="font-mono text-[11px] bg-[#EFF3F1] px-1 rounded">MessageIngestionAdapter</code> to turn informal messages into structured tickets while preserving each original message and sender.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onIngestMessages(FIVE_RESIDENT_LEAK_SCENARIO)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md transition-colors whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" />
            {scenarioAlreadyLoaded
              ? 'Replay 5-resident leak scenario'
              : 'Run 5-resident Wing B leak scenario'}
          </button>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#4A5752] bg-white border border-[#E2E8E5] hover:bg-[#F6F8F7] rounded-md whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear log
            </button>
          )}
        </div>
      </div>

      {/* Main Split: WhatsApp Conversation Thread (left) + Structured Signal & Grouping Suggestions (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* WhatsApp-Inspired Conversation Window */}
        <section className="lg:col-span-7 border border-[#E2E8E5] rounded-lg bg-white overflow-hidden flex flex-col">
          {/* Chat Header */}
          <div className="px-4 py-3 bg-[#0F5C4D] text-white flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                Silver Oak Residency — Residents Group
              </div>
              <div className="text-[11px] text-white/80 truncate">
                Simulation only · Not connected to live WhatsApp servers
              </div>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-white/90 shrink-0">
              {messages.length} msgs
            </span>
          </div>

          {/* Chat Thread Canvas */}
          <div className="bg-[#EEF3F0] p-4 min-h-[340px] max-h-[500px] overflow-y-auto space-y-3">
            {messages.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-3">
                <p className="text-sm font-medium text-[#141C19]">
                  No simulated WhatsApp messages yet
                </p>
                <p className="text-xs text-[#4A5752] max-w-md mx-auto">
                  Click <strong>Run 5-resident Wing B leak scenario</strong> above to inject five differently worded water-leakage complaints from B-702, B-904, B-502, B-1104, and B-302 — or send a custom message below.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="flex flex-col items-start gap-1 max-w-[92%]">
                  <div className="bg-white border border-[#DCE5DF] rounded-lg rounded-tl-sm px-3.5 py-2.5 shadow-sm w-full space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#0F5C4D]">
                        {msg.senderName} · {msg.flat}
                      </span>
                      <span className="font-mono tabular-nums text-[#6E7B76]">
                        {formatDateTime(msg.receivedAt)}
                      </span>
                    </div>
                    <p className="text-sm text-[#141C19] leading-relaxed">{msg.rawText}</p>

                    {/* Structured extraction footer inside card */}
                    <div className="pt-2 mt-1 border-t border-[#EFF3F1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4A5752]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-medium text-[#141C19]">{msg.extractedCategory}</span>
                        <span aria-hidden="true">·</span>
                        <PriorityText priority={msg.extractedPriority || 'MEDIUM'} />
                        <span aria-hidden="true">·</span>
                        <span>{msg.extractedLocation}</span>
                      </div>
                      {msg.convertedIssueId && msg.convertedTicketNumber && (
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          {issueById.get(msg.convertedIssueId)?.incidentId && (
                            <span className="font-mono text-[10px] font-medium text-[#0F5C4D]">
                              {issueById.get(msg.convertedIssueId)?.incidentId}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectIssue(msg.convertedIssueId!)}
                            className="font-mono font-medium text-[#0F5C4D] hover:underline whitespace-nowrap"
                          >
                            Ticket {msg.convertedTicketNumber} →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Sample One-Tap Message Chips */}
          <div className="px-4 py-2.5 bg-[#F6F8F7] border-t border-[#E2E8E5] space-y-1.5">
            <div className="text-[11px] font-medium text-[#6E7B76]">
              Quick-add individual resident message
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EXTRA_SAMPLE_MESSAGES.map((sample) => (
                <button
                  key={sample.senderName}
                  type="button"
                  onClick={() => onIngestMessages([sample])}
                  className="px-2.5 py-1 text-[11px] text-[#141C19] bg-white border border-[#CBD5D0] hover:bg-[#EFF3F1] rounded transition-colors whitespace-nowrap"
                >
                  + {sample.flatHint}: {sample.text.slice(0, 28)}...
                </button>
              ))}
            </div>
          </div>

          {/* Custom Message Composer */}
          <form onSubmit={handleSendCustom} className="p-4 bg-white border-t border-[#E2E8E5] space-y-3">
            <div className="grid grid-cols-3 gap-2 text-xs">
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Resident name"
                aria-label="Resident name"
                className="px-2.5 py-2 border border-[#CBD5D0] rounded-md text-[#141C19]"
              />
              <select
                value={wing}
                onChange={(e) => setWing(e.target.value as WingName)}
                aria-label="Wing"
                className="px-2.5 py-2 border border-[#CBD5D0] rounded-md bg-white text-[#141C19]"
              >
                {ALL_WINGS.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
              <input
                type="text"
                value={flat}
                onChange={(e) => setFlat(e.target.value)}
                placeholder="Flat (e.g. B-604)"
                aria-label="Flat number"
                className="px-2.5 py-2 border border-[#CBD5D0] rounded-md text-[#141C19] font-mono uppercase"
              />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Type an informal resident complaint (e.g. Water dripping from ceiling in B-604)..."
                className="flex-1 px-3 py-2.5 text-sm border border-[#CBD5D0] rounded-md text-[#141C19]"
              />
              <button
                type="submit"
                disabled={text.trim().length < 6}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] disabled:opacity-40 rounded-md whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                Ingest
              </button>
            </div>

            {livePreview && (
              <div className="text-[11px] text-[#4A5752] bg-[#F6F8F7] border border-[#E2E8E5] rounded-md px-3 py-2.5 space-y-1.5">
                <div className="font-semibold text-[#0F5C4D]">
                  Proposed structured complaint (before committee approval)
                </div>
                <div className="text-[#141C19] font-medium">{livePreview.draft.title}</div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span>Category: <strong>{livePreview.draft.category}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Priority: <strong>{livePreview.draft.priority}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>Location: <strong>{livePreview.draft.locationDetail}</strong></span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Suggested: <strong>{livePreview.draft.suggestedAssigneeName}</strong> ({livePreview.draft.suggestedSlaDays}d SLA)
                  </span>
                </div>
                {livePreview.duplicates.length > 0 && (
                  <div className="text-[#92400E] pt-1 border-t border-[#E2E8E5]">
                    Potential related active ticket{livePreview.duplicates.length === 1 ? '' : 's'}:{' '}
                    <span className="font-mono">
                      {livePreview.duplicates.map((m) => m.issue.ticketNumber).join(', ')}
                    </span>{' '}
                    — committee will review similarity before grouping.
                  </div>
                )}
              </div>
            )}
          </form>
        </section>

        {/* Right Rail: Signal Conversion Summary & Incident Grouping Suggestions */}
        <aside className="lg:col-span-5 space-y-4">
          <section className="border border-[#E2E8E5] rounded-lg bg-white p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#141C19]">
              Intake conversion status
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-md bg-[#F6F8F7] border border-[#E2E8E5]">
                <div className="text-[#6E7B76]">Simulated messages</div>
                <div className="text-xl font-display font-semibold text-[#141C19] mt-0.5 tabular-nums">
                  {messages.length}
                </div>
              </div>
              <div className="p-3 rounded-md bg-[#F6F8F7] border border-[#E2E8E5]">
                <div className="text-[#6E7B76]">Structured tickets</div>
                <div className="text-xl font-display font-semibold text-[#0F5C4D] mt-0.5 tabular-nums">
                  {convertedFromChatCount}
                </div>
              </div>
            </div>
            <p className="text-xs text-[#6E7B76] leading-relaxed">
              Every incoming message automatically creates a structured ticket while keeping the original sender name, flat, timestamp, and exact wording intact. Grouping into one incident always requires committee approval.
            </p>
          </section>

          <section className="border border-[#E2E8E5] rounded-lg bg-white p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#141C19] inline-flex items-center gap-1.5">
                  <GitMerge className="w-4 h-4 text-[#0F5C4D]" />
                  Suggested incident groups ({incidentSuggestions.length})
                </h2>
                <p className="text-xs text-[#6E7B76] mt-0.5">
                  Committee review is required before reports are merged into a shared incident.
                </p>
              </div>
            </div>

            {incidentSuggestions.length === 0 ? (
              <div className="py-5 text-xs text-[#6E7B76] flex items-center gap-2 border-t border-[#E2E8E5]">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
                No ungrouped related complaints awaiting approval.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8E5]">
                {incidentSuggestions.slice(0, 3).map((sug) => (
                  <div key={sug.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-[#141C19]">
                        {sug.suggestedTitle}
                      </div>
                      <span className="text-[11px] font-medium text-[#B45309] whitespace-nowrap shrink-0">
                        {sug.confidenceLabel}
                      </span>
                    </div>
                    <div className="text-xs text-[#4A5752]">
                      Flats: <span className="font-mono">{sug.affectedFlats.join(', ')}</span> ·{' '}
                      {sug.linkedIssues.length} original reports
                    </div>
                    <p className="text-[11px] text-[#6E7B76]">
                      {sug.matchReasons.join(' · ')}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onGoToIncidents}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#141C19] hover:bg-[#2A3531] rounded-md transition-colors"
            >
              Review & approve incident grouping
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>

          <section className="border border-[#E2E8E5] rounded-lg bg-[#F6F8F7] p-4 text-[11px] text-[#4A5752] space-y-1">
            <div className="font-semibold text-[#141C19]">Integration readiness</div>
            <p>
              Ingestion logic is isolated inside <code className="font-mono">src/services/ingestionAdapter.ts</code> behind <code className="font-mono">MessageIngestionAdapter</code>. A future WhatsApp Business Platform webhook can feed payloads directly into <code className="font-mono">normalizeIncoming()</code> without changing UI code.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
