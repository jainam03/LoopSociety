import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  GitMerge,
  MessageCircle,
  Send,
  Users,
  X,
} from 'lucide-react';
import { OPERATIONS_STAFF } from '../../data/seedData';
import type {
  Incident,
  IncidentStatus,
  IncidentSuggestion,
  Issue,
} from '../../types/domain';
import { formatDateTime, formatInr, formatShortDate } from '../../services/intelligence';
import { generateIncidentSummary } from '../../services/incidentIntelligence';
import { Modal } from '../ui/Modal';
import { PriorityText, StatusText } from '../ui/StatusDisplay';

export function IncidentsPanel({
  suggestions,
  dismissedCount = 0,
  incidents,
  issues,
  onApproveSuggestion,
  onDismissSuggestion,
  onRestoreDismissed,
  onUpdateIncident,
  onPostIncidentUpdate,
  onSelectIssue,
  onGoToIntake,
}: {
  suggestions: IncidentSuggestion[];
  dismissedCount?: number;
  incidents: Incident[];
  issues: Issue[];
  onApproveSuggestion: (
    suggestion: IncidentSuggestion,
    config: {
      title: string;
      assignedToId: string;
      slaDays: number;
      note: string;
      selectedIssueIds: string[];
    }
  ) => void;
  onDismissSuggestion: (suggestionId: string) => void;
  onRestoreDismissed: () => void;
  onUpdateIncident: (
    incidentId: string,
    updates: { status?: IncidentStatus; assignedToId?: string }
  ) => void;
  onPostIncidentUpdate: (incidentId: string, body: string) => void;
  onSelectIssue: (issueId: string) => void;
  onGoToIntake: () => void;
}) {
  const [approving, setApproving] = useState<IncidentSuggestion | null>(null);
  const [approveTitle, setApproveTitle] = useState('');
  const [approveStaffId, setApproveStaffId] = useState('staff-mahesh');
  const [approveSlaDays, setApproveSlaDays] = useState(2);
  const [approveNote, setApproveNote] = useState('');
  const [selectedIdsForMerge, setSelectedIdsForMerge] = useState<string[]>([]);

  const [expandedIncidentId, setExpandedIncidentId] = useState<string | null>(null);
  const [updateDrafts, setUpdateDrafts] = useState<Record<string, string>>({});
  const [summaryIncident, setSummaryIncident] = useState<Incident | null>(null);
  const [summaryCopied, setSummaryCopied] = useState(false);

  const openApprovalModal = (sug: IncidentSuggestion) => {
    setApproving(sug);
    setApproveTitle(sug.suggestedTitle);
    setApproveStaffId(sug.suggestedAssigneeId);
    setApproveSlaDays(2);
    setSelectedIdsForMerge(sug.linkedIssues.map((i) => i.id));
    setApproveNote(
      `Approved grouping of ${sug.linkedIssues.length} related resident reports into one coordinated maintenance response.`
    );
  };

  const toggleIssueSelection = (issueId: string) => {
    setSelectedIdsForMerge((prev) =>
      prev.includes(issueId) ? prev.filter((id) => id !== issueId) : [...prev, issueId]
    );
  };

  const getLinkedIssues = (incident: Incident) =>
    issues.filter((i) => incident.linkedIssueIds.includes(i.id));

  const summaryText = summaryIncident
    ? generateIncidentSummary(summaryIncident, getLinkedIssues(summaryIncident))
    : '';

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setSummaryCopied(true);
      setTimeout(() => setSummaryCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = summaryText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        setSummaryCopied(true);
        setTimeout(() => setSummaryCopied(false), 2000);
      }
    }
  };

  const downloadSummary = () => {
    if (!summaryIncident) return;
    const blob = new Blob([summaryText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${summaryIncident.incidentCode}-operational-summary.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Pending Committee Approval Suggestions */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#141C19]">
              Suggested incidents awaiting committee approval ({suggestions.length})
            </h2>
            <p className="text-xs text-[#6E7B76]">
              Related reports are never merged silently. Committee approval creates one coordinated incident while preserving every original resident ticket.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {dismissedCount > 0 && (
              <button
                type="button"
                onClick={onRestoreDismissed}
                className="px-3 py-1.5 text-xs font-medium text-[#4A5752] bg-white border border-[#E2E8E5] hover:bg-[#F6F8F7] rounded-md whitespace-nowrap"
              >
                Restore dismissed ({dismissedCount})
              </button>
            )}
            <button
              type="button"
              onClick={onGoToIntake}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F5C4D] bg-[#E7F1EE] hover:bg-[#D5E7E2] rounded-md whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp Intake Simulator
            </button>
          </div>
        </div>

        {suggestions.length === 0 ? (
          <div className="border border-[#E2E8E5] rounded-lg bg-white p-6 text-xs text-[#6E7B76] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
            No pending incident grouping suggestions right now. Use the WhatsApp Intake Simulator to test multi-resident signal grouping.
          </div>
        ) : (
          <div className="space-y-3">
            {suggestions.map((sug) => (
              <div
                key={sug.id}
                className="border border-[#FDE68A] rounded-lg bg-[#FFFBEB] p-5 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#92400E]">
                      <span className="font-semibold inline-flex items-center gap-1">
                        <GitMerge className="w-3.5 h-3.5" />
                        {sug.confidenceLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{sug.wing}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sug.category}</span>
                      <span aria-hidden="true">·</span>
                      <PriorityText priority={sug.priority} />
                    </div>
                    <h3 className="text-base font-semibold text-[#141C19]">
                      {sug.suggestedTitle}
                    </h3>
                    <div className="text-xs text-[#4A5752]">
                      Affected flats ({sug.affectedFlats.length}):{' '}
                      <span className="font-mono font-medium text-[#141C19]">
                        {sug.affectedFlats.join(', ')}
                      </span>{' '}
                      · Est. consolidated cost (secondary):{' '}
                      <span className="font-mono tabular-nums text-[#141C19]">
                        {formatInr(sug.estimatedCostInr)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDismissSuggestion(sug.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#78350F] bg-white border border-[#FCD34D] hover:bg-[#FEF3C7] rounded-md transition-colors whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      Keep separate
                    </button>
                    <button
                      type="button"
                      onClick={() => openApprovalModal(sug)}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md transition-colors whitespace-nowrap"
                    >
                      Review & approve grouping
                    </button>
                  </div>
                </div>

                <ul className="text-xs text-[#78350F] space-y-0.5 pl-4 list-disc">
                  {sug.matchReasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>

                <div className="border-t border-[#FDE68A] pt-3 space-y-1.5">
                  <div className="text-[11px] font-medium text-[#92400E]">
                    Original reports & evidence preserved separately ({sug.linkedIssues.length}):
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    {sug.linkedIssues.map((iss) => (
                      <button
                        key={iss.id}
                        type="button"
                        onClick={() => onSelectIssue(iss.id)}
                        className="text-left px-3 py-2 bg-white border border-[#FDE68A] rounded text-xs hover:bg-[#FEF9C3]/40 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[#6E7B76] tabular-nums">
                            {iss.ticketNumber} · {iss.flat}
                          </span>
                          <span className="text-[10px] text-[#6E7B76]">
                            {iss.sourceChannel === 'whatsapp_sim' ? 'WhatsApp sim' : 'Portal'}
                            {iss.evidence.length > 0 ? ` · ${iss.evidence.length} photo${iss.evidence.length === 1 ? '' : 's'}` : ''}
                          </span>
                        </div>
                        <div className="font-medium text-[#141C19] truncate mt-0.5">
                          {iss.sourceRawText || iss.title}
                        </div>
                        <div className="text-[10px] text-[#92400E] mt-0.5 truncate">
                          {sug.perIssueMatchNote[iss.id] || iss.locationDetail}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Approved Common Incidents */}
      <section className="space-y-3 pt-2 border-t border-[#E2E8E5]">
        <div>
          <h2 className="text-base font-semibold text-[#141C19]">
            Approved incidents ({incidents.length})
          </h2>
          <p className="text-xs text-[#6E7B76]">
            Coordinated maintenance responses managing multiple linked resident reports as one operational incident.
          </p>
        </div>

        {incidents.length === 0 ? (
          <div className="border border-dashed border-[#CBD5D0] rounded-lg bg-white p-8 text-center text-xs text-[#6E7B76]">
            No approved incidents yet. Approve a suggestion above to assign a single maintenance team across all affected flats.
          </div>
        ) : (
          <div className="space-y-4">
            {incidents.map((inc) => {
              const linked = getLinkedIssues(inc);
              const isExpanded = expandedIncidentId === inc.id;
              const draft = updateDrafts[inc.id] || '';
              return (
                <article
                  key={inc.id}
                  className="border border-[#E2E8E5] rounded-lg bg-white p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <span className="font-mono font-semibold text-[#0F5C4D] tabular-nums">
                          {inc.incidentCode}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                        <span className="font-medium text-[#141C19]">
                          {inc.status.replace(/_/g, ' ')}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                        <PriorityText priority={inc.priority} />
                        <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                        <span className="text-[#6E7B76]">{inc.zoneLabel}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#141C19]">{inc.title}</h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4A5752]">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-[#0F5C4D]" />
                          Affected flats ({inc.affectedFlats.length}):{' '}
                          <strong className="font-mono text-[#141C19]">
                            {inc.affectedFlats.join(', ')}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Assigned: <strong className="text-[#141C19]">{inc.assignedToName || 'Unassigned'}</strong>
                        </span>
                        {inc.targetDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Target {formatShortDate(inc.targetDate)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setSummaryIncident(inc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F5C4D] bg-[#E7F1EE] hover:bg-[#D5E7E2] rounded-md whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Operational summary
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIncidentId(isExpanded ? null : inc.id)
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#141C19] bg-white border border-[#CBD5D0] hover:bg-[#F6F8F7] rounded-md whitespace-nowrap"
                      >
                        {linked.length} original reports
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Quick Committee Controls */}
                  <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#E2E8E5] text-xs">
                    <label className="inline-flex items-center gap-2">
                      <span className="text-[#6E7B76]">Status</span>
                      <select
                        value={inc.status}
                        onChange={(e) =>
                          onUpdateIncident(inc.id, { status: e.target.value as IncidentStatus })
                        }
                        className="px-2.5 py-1.5 border border-[#CBD5D0] rounded bg-white text-[#141C19]"
                      >
                        <option value="APPROVED">Approved</option>
                        <option value="ASSIGNED">Assigned</option>
                        <option value="IN_PROGRESS">In progress</option>
                        <option value="AWAITING_VERIFICATION">Awaiting verification</option>
                        <option value="RESOLVED">Resolved</option>
                      </select>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <span className="text-[#6E7B76]">Response team</span>
                      <select
                        value={inc.assignedToId || ''}
                        onChange={(e) =>
                          onUpdateIncident(inc.id, { assignedToId: e.target.value })
                        }
                        className="px-2.5 py-1.5 border border-[#CBD5D0] rounded bg-white text-[#141C19]"
                      >
                        {OPERATIONS_STAFF.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.department})
                          </option>
                        ))}
                      </select>
                    </label>
                    <span className="text-[#6E7B76] ml-auto">
                      Approved {inc.approvedAt ? formatDateTime(inc.approvedAt) : '—'}
                    </span>
                  </div>

                  {/* Preserved Linked Original Reports */}
                  {isExpanded && (
                    <div className="p-3.5 rounded-md bg-[#F6F8F7] border border-[#E2E8E5] space-y-2">
                      <div className="text-xs font-semibold text-[#141C19]">
                        Preserved original resident reports ({linked.length})
                      </div>
                      <div className="divide-y divide-[#E2E8E5]">
                        {linked.map((iss) => (
                          <button
                            key={iss.id}
                            type="button"
                            onClick={() => onSelectIssue(iss.id)}
                            className="w-full text-left py-2.5 first:pt-1 last:pb-1 hover:opacity-80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-medium text-[#141C19]">
                                <span className="font-mono text-[#6E7B76] tabular-nums">
                                  {iss.ticketNumber}
                                </span>{' '}
                                · {iss.reporterName} ({iss.flat}) ·{' '}
                                <span className="text-[#0F5C4D]">
                                  {iss.sourceChannel === 'whatsapp_sim' ? 'WhatsApp sim' : 'Portal'}
                                  {iss.evidence.length > 0 ? ` · ${iss.evidence.length} photo${iss.evidence.length === 1 ? '' : 's'}` : ''}
                                </span>
                              </div>
                              <p className="text-[#4A5752]">
                                {iss.sourceRawText ? `"${iss.sourceRawText}"` : iss.title}
                              </p>
                            </div>
                            <StatusText status={iss.status} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Consolidated Updates */}
                  <div className="space-y-2 pt-2 border-t border-[#E2E8E5]">
                    <div className="text-xs font-medium text-[#4A5752]">
                      Consolidated updates ({inc.updates.length})
                    </div>
                    {inc.updates.slice(-3).map((u) => (
                      <div key={u.id} className="text-xs text-[#374151] bg-[#F6F8F7] px-3 py-2 rounded">
                        <span className="font-medium text-[#141C19]">{u.authorName}</span>
                        <span className="text-[#6E7B76] font-mono tabular-nums text-[11px]">
                          {' '}· {formatDateTime(u.timestamp)}
                        </span>
                        <div className="mt-0.5">{u.body}</div>
                      </div>
                    ))}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!draft.trim()) return;
                        onPostIncidentUpdate(inc.id, draft.trim());
                        setUpdateDrafts((prev) => ({ ...prev, [inc.id]: '' }));
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={draft}
                        onChange={(e) =>
                          setUpdateDrafts((prev) => ({ ...prev, [inc.id]: e.target.value }))
                        }
                        placeholder="Post one consolidated update across all affected flats..."
                        className="flex-1 px-3 py-2 text-xs border border-[#CBD5D0] rounded-md"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim()}
                        className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-[#141C19] hover:bg-[#2A3531] disabled:opacity-40 rounded-md whitespace-nowrap"
                      >
                        <Send className="w-3 h-3" />
                        Broadcast
                      </button>
                    </form>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Committee Approval Modal */}
      <Modal
        open={Boolean(approving)}
        onClose={() => setApproving(null)}
        title="Approve incident grouping"
        subtitle={
          approving
            ? `Group ${approving.linkedIssues.length} resident reports across ${approving.affectedFlats.join(', ')}`
            : ''
        }
        maxWidth="max-w-lg"
      >
        {approving && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (selectedIdsForMerge.length < 2) return;
              onApproveSuggestion(approving, {
                title: approveTitle.trim() || approving.suggestedTitle,
                assignedToId: approveStaffId,
                slaDays: approveSlaDays,
                note: approveNote.trim(),
                selectedIssueIds: selectedIdsForMerge,
              });
              setApproving(null);
            }}
            className="space-y-4 text-xs"
          >
            <label className="block space-y-1">
              <span className="font-medium text-[#141C19]">Incident title</span>
              <input
                type="text"
                required
                value={approveTitle}
                onChange={(e) => setApproveTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-md"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#141C19]">
                  Review & select related reports ({selectedIdsForMerge.length} of {approving.linkedIssues.length} selected)
                </span>
                <span className="text-[11px] text-[#6E7B76]">Min. 2 required</span>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-[#E2E8E5] border border-[#E2E8E5] rounded-md bg-[#F6F8F7]">
                {approving.linkedIssues.map((iss) => {
                  const checked = selectedIdsForMerge.includes(iss.id);
                  return (
                    <label
                      key={iss.id}
                      className="flex items-start gap-2.5 px-3 py-2.5 cursor-pointer hover:bg-white transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleIssueSelection(iss.id)}
                        className="mt-0.5 rounded border-[#CBD5D0] text-[#0F5C4D] focus:ring-[#0F5C4D]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-[#141C19]">
                          <span className="font-mono text-[#6E7B76]">{iss.ticketNumber}</span> · {iss.flat} · {iss.reporterName}
                        </div>
                        <div className="text-[#4A5752] truncate">
                          {iss.sourceRawText || iss.title}
                        </div>
                        <div className="text-[10px] text-[#6E7B76]">
                          {approving.perIssueMatchNote[iss.id] || iss.locationDetail}
                          {iss.evidence.length > 0 ? ` · ${iss.evidence.length} photo${iss.evidence.length === 1 ? '' : 's'} preserved` : ''}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-[#141C19]">Assign single response team</span>
                <select
                  value={approveStaffId}
                  onChange={(e) => setApproveStaffId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#CBD5D0] rounded-md bg-white"
                >
                  {OPERATIONS_STAFF.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.department})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-[#141C19]">Target SLA (days)</span>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={approveSlaDays}
                  onChange={(e) => setApproveSlaDays(Math.max(1, Number(e.target.value) || 2))}
                  className="w-full px-3 py-2 border border-[#CBD5D0] rounded-md font-mono tabular-nums"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="font-medium text-[#141C19]">Approval note</span>
              <textarea
                rows={2}
                value={approveNote}
                onChange={(e) => setApproveNote(e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5D0] rounded-md"
              />
            </label>
            <p className="text-[11px] text-[#6E7B76]">
              Selected original reports and all attached photos remain preserved separately and linked to this incident. Unchecked tickets stay independent.
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8E5]">
              <button type="button" onClick={() => setApproving(null)} className="px-3 py-2 text-[#4A5752]">
                Cancel
              </button>
              <button
                type="submit"
                disabled={selectedIdsForMerge.length < 2}
                className="px-4 py-2 font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] disabled:opacity-40 rounded-md"
              >
                Approve & assign ({selectedIdsForMerge.length})
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Operational Summary Modal */}
      <Modal
        open={Boolean(summaryIncident)}
        onClose={() => setSummaryIncident(null)}
        title={
          summaryIncident
            ? `Operational summary · ${summaryIncident.incidentCode}`
            : 'Operational summary'
        }
        subtitle="Concise committee-facing brief including all affected flats and preserved reports"
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <pre className="p-4 rounded-md bg-[#F6F8F7] border border-[#E2E8E5] text-[11px] leading-relaxed font-mono text-[#141C19] whitespace-pre-wrap overflow-x-auto max-h-[55vh]">
            {summaryText}
          </pre>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8E5]">
            <button
              type="button"
              onClick={copySummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141C19] bg-white border border-[#CBD5D0] hover:bg-[#F6F8F7] rounded-md"
            >
              <Copy className="w-3.5 h-3.5" />
              {summaryCopied ? 'Copied' : 'Copy summary'}
            </button>
            <button
              type="button"
              onClick={downloadSummary}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md"
            >
              <Download className="w-3.5 h-3.5" />
              Download (.txt)
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
