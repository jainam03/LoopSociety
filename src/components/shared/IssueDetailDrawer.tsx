import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  MessageSquare,
  RotateCcw,
  Send,
  Star,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  SLA_LABELS_BY_PRIORITY,
  STATUS_LABELS,
  type Issue,
  type IssueCategory,
  type IssuePriority,
  type IssueStatus,
  type UserProfile,
  type UserRole,
} from '../../types/domain';
import { OPERATIONS_STAFF, SEED_IMAGES } from '../../data/seedData';
import {
  formatDateTime,
  formatInr,
  formatShortDate,
  generateHandoverSummary,
} from '../../services/intelligence';
import { suggestTriage } from '../../services/triageEngine';
import { compressImageFile } from '../../services/imageUtils';
import { Drawer, Modal } from '../ui/Modal';
import { EvidenceImage, PriorityText, SlaText, StatusText } from '../ui/StatusDisplay';
import { VerifiedLoopStepper } from '../ui/VerifiedLoopStepper';

interface IssueDetailDrawerProps {
  issue: Issue | null;
  role: UserRole;
  currentUser: UserProfile;
  onClose: () => void;
  onAddComment: (issueId: string, body: string) => void;
  onAddEvidence: (issueId: string, url: string, caption: string, kind: 'report' | 'progress' | 'resolution') => void;
  onResidentVerify: (issueId: string, rating: number, feedback: string) => void;
  onResidentReopen: (issueId: string, reason: string) => void;
  onCommitteeUpdate: (
    issueId: string,
    updates: {
      category?: IssueCategory;
      priority?: IssuePriority;
      status?: IssueStatus;
      assignedToId?: string;
      targetDate?: string;
      estimatedCostInr?: number;
      note?: string;
    }
  ) => void;
  onOpsUpdate: (
    issueId: string,
    newStatus: 'IN_PROGRESS' | 'AWAITING_VERIFICATION',
    note: string,
    evidence?: { url: string; caption: string }
  ) => void;
}

export function IssueDetailDrawer({
  issue,
  role,
  currentUser,
  onClose,
  onAddComment,
  onAddEvidence,
  onResidentVerify,
  onResidentReopen,
  onCommitteeUpdate,
  onOpsUpdate,
}: IssueDetailDrawerProps) {
  const [commentText, setCommentText] = useState('');
  const [verifyMode, setVerifyMode] = useState<'none' | 'confirm' | 'reopen'>('none');
  const [rating, setRating] = useState(5);
  const [verifyFeedback, setVerifyFeedback] = useState('');
  const [reopenReason, setReopenReason] = useState('');

  // Committee edit state (derived from issue key via inputs using local overrides)
  const [comNote, setComNote] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<IssueCategory | ''>('');
  const [selectedPriority, setSelectedPriority] = useState<IssuePriority | ''>('');
  const [selectedStatus, setSelectedStatus] = useState<IssueStatus | ''>('');
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [selectedTargetDate, setSelectedTargetDate] = useState<string>('');
  const [estimatedCost, setEstimatedCost] = useState<string>('');
  const [uploadError, setUploadError] = useState<string>('');
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [handoverCopied, setHandoverCopied] = useState(false);

  // Ops completion state
  const [opsNote, setOpsNote] = useState('');
  const [opsPhotoUrl, setOpsPhotoUrl] = useState('');
  const [opsPhotoCaption, setOpsPhotoCaption] = useState('');

  const committeeValues = useMemo(() => {
    if (!issue) return null;
    return {
      category: selectedCategory || issue.category,
      priority: selectedPriority || issue.priority,
      status: selectedStatus || issue.status,
      assignedToId: selectedStaffId !== null ? selectedStaffId : issue.assignedToId || '',
      targetDate: selectedTargetDate || issue.targetDate.slice(0, 10),
      estimatedCost: estimatedCost !== '' ? estimatedCost : String(issue.estimatedCostInr ?? 0),
    };
  }, [issue, selectedCategory, selectedPriority, selectedStatus, selectedStaffId, selectedTargetDate, estimatedCost]);

  const triageHint = useMemo(() => {
    if (!issue) return null;
    return suggestTriage(`${issue.title} ${issue.description}`);
  }, [issue]);

  if (!issue || !committeeValues) return null;

  const resetLocalState = () => {
    setVerifyMode('none');
    setVerifyFeedback('');
    setReopenReason('');
    setComNote('');
    setSelectedCategory('');
    setSelectedPriority('');
    setSelectedStatus('');
    setSelectedStaffId(null);
    setSelectedTargetDate('');
    setEstimatedCost('');
    setUploadError('');
    setOpsNote('');
    setOpsPhotoUrl('');
    setOpsPhotoCaption('');
  };

  const handleClose = () => {
    resetLocalState();
    setHandoverOpen(false);
    onClose();
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (dataUrl: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const compressed = await compressImageFile(file);
      onResult(compressed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to attach image.');
    } finally {
      e.target.value = '';
    }
  };

  const submitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(issue.id, commentText.trim());
    setCommentText('');
  };

  const handleCommitteeSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDate = committeeValues.targetDate ? new Date(committeeValues.targetDate) : null;
    const safeTargetDate =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : issue.targetDate;
    onCommitteeUpdate(issue.id, {
      category: committeeValues.category,
      priority: committeeValues.priority,
      status: committeeValues.status,
      assignedToId: committeeValues.assignedToId,
      targetDate: safeTargetDate,
      estimatedCostInr: Math.max(0, Number(committeeValues.estimatedCost) || 0),
      note: comNote.trim() || undefined,
    });
    resetLocalState();
  };

  const handleApproveAndAssignSuggested = () => {
    if (!triageHint) return;
    const target = new Date(Date.now() + triageHint.suggestedSlaDays * 24 * 60 * 60 * 1000).toISOString();
    onCommitteeUpdate(issue.id, {
      category: triageHint.category,
      priority: triageHint.priority,
      status: 'ASSIGNED',
      assignedToId: triageHint.suggestedAssigneeId,
      targetDate: target,
      estimatedCostInr: issue.estimatedCostInr ?? triageHint.estimatedCostInr,
      note: `Committee approved intake and assigned ${triageHint.suggestedAssigneeName} (${triageHint.department}).`,
    });
    resetLocalState();
  };

  const handoverText = generateHandoverSummary(issue);

  const handleCopyHandover = async () => {
    try {
      await navigator.clipboard.writeText(handoverText);
      setHandoverCopied(true);
      setTimeout(() => setHandoverCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = handoverText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        setHandoverCopied(true);
        setTimeout(() => setHandoverCopied(false), 2000);
      }
    }
  };

  const handleDownloadHandover = () => {
    const blob = new Blob([handoverText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${issue.ticketNumber}-handover-slip.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const canResidentVerify = role === 'resident' && issue.status === 'AWAITING_VERIFICATION';
  const canResidentReopen =
    role === 'resident' &&
    (issue.status === 'AWAITING_VERIFICATION' || issue.status === 'VERIFIED_CLOSED');

  const isOpsAssignedToMe = role === 'operations' && issue.assignedToId === currentUser.id;
  const canOpsAct = role === 'operations' && issue.status !== 'VERIFIED_CLOSED';

  return (
    <>
    <Drawer
      open={Boolean(issue)}
      onClose={handleClose}
      title={issue.title}
      subtitle={`${issue.ticketNumber} · ${issue.wing} · ${issue.flat} · Reported by ${issue.reporterName}`}
    >
      <div className="space-y-6">
        {/* Top Metadata Row (Zero-pill) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8E5]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#4A5752]">
            <StatusText status={issue.status} />
            <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
            <PriorityText priority={issue.priority} />
            <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
            <span>{issue.category}</span>
            <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
            <SlaText issue={issue} />
            {role !== 'resident' && (
              <>
                <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                <span className="font-mono tabular-nums text-[#6E7B76]">{formatInr(issue.estimatedCostInr)}</span>
              </>
            )}
          </div>
          {(role === 'committee' || role === 'operations' || issue.status === 'VERIFIED_CLOSED') && (
            <button
              type="button"
              onClick={() => setHandoverOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#0F5C4D] bg-[#E7F1EE] hover:bg-[#D5E7E2] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <FileText className="w-3.5 h-3.5" />
              Handover slip
            </button>
          )}
        </div>
        {uploadError && (
          <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-md">
            {uploadError}
          </p>
        )}

        {/* Signature Verified Resolution Loop Stepper */}
        <div className="p-4 rounded-lg bg-[#F6F8F7] border border-[#E2E8E5]">
          <VerifiedLoopStepper
            status={issue.status}
            adminCompleted={Boolean(issue.adminCompletedAt)}
            reopenCount={issue.reopenCount}
          />
        </div>

        {/* Resident Verification Call-to-Action */}
        {(canResidentVerify || canResidentReopen) && (
          <div className="p-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB] space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#78350F]">
                  {issue.status === 'AWAITING_VERIFICATION'
                    ? 'Work marked complete — confirm resolution at your flat'
                    : 'Issue previously verified closed'}
                </h3>
                <p className="text-xs text-[#92400E] mt-0.5">
                  {issue.status === 'AWAITING_VERIFICATION'
                    ? `${issue.assignedToName || 'Operations team'} submitted this issue for your verification. It will not close until you confirm.`
                    : 'If the same problem has returned, you can reopen this ticket to keep the history intact.'}
                </p>
              </div>
            </div>

            {verifyMode === 'none' && (
              <div className="flex flex-wrap items-center gap-2">
                {canResidentVerify && (
                  <button
                    type="button"
                    onClick={() => setVerifyMode('confirm')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Confirm resolution
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setVerifyMode('reopen')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#991B1B] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reopen issue
                </button>
              </div>
            )}

            {verifyMode === 'confirm' && (
              <div className="space-y-3 pt-2 border-t border-[#FDE68A]">
                <div>
                  <label className="block text-xs font-medium text-[#78350F] mb-1.5">
                    Satisfaction rating
                  </label>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        className="p-1 rounded hover:bg-[#FEF3C7]"
                        aria-label={`Rate ${star} out of 5`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= rating ? 'fill-[#D97706] text-[#D97706]' : 'text-[#D6B97A]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#78350F] mb-1">
                    Feedback note (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={verifyFeedback}
                    onChange={(e) => setVerifyFeedback(e.target.value)}
                    placeholder="e.g. No more dripping after morning water supply check."
                    className="w-full px-3 py-2 text-sm bg-white border border-[#FCD34D] rounded-md text-[#141C19]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResidentVerify(issue.id, rating, verifyFeedback.trim());
                      resetLocalState();
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md"
                  >
                    Mark as verified closed
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerifyMode('none')}
                    className="px-3 py-2 text-xs font-medium text-[#78350F] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {verifyMode === 'reopen' && (
              <div className="space-y-3 pt-2 border-t border-[#FDE68A]">
                <div>
                  <label className="block text-xs font-medium text-[#991B1B] mb-1">
                    Why is this issue still unresolved? (required)
                  </label>
                  <textarea
                    rows={2}
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder="Describe what is still broken or has returned..."
                    className="w-full px-3 py-2 text-sm bg-white border border-[#FCA5A5] rounded-md text-[#141C19]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={reopenReason.trim().length < 4}
                    onClick={() => {
                      onResidentReopen(issue.id, reopenReason.trim());
                      resetLocalState();
                    }}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-50 rounded-md"
                  >
                    Reopen and notify committee
                  </button>
                  <button
                    type="button"
                    onClick={() => setVerifyMode('none')}
                    className="px-3 py-2 text-xs font-medium text-[#78350F] hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Verification record if already confirmed */}
        {issue.verification?.confirmed && (
          <div className="p-4 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] text-xs space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#166534] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Resident-verified closure
              </span>
              <span className="text-[#15803D] font-mono tabular-nums">
                {issue.verification.rating ? `${issue.verification.rating}/5 rating · ` : ''}
                {formatShortDate(issue.verification.respondedAt)}
              </span>
            </div>
            {issue.verification.feedback && (
              <p className="text-[#14532D] pt-1">"{issue.verification.feedback}"</p>
            )}
          </div>
        )}

        {/* Description & Location */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-[#4A5752]">Issue details</h3>
          <p className="text-sm text-[#141C19] leading-relaxed">{issue.description}</p>
          {(issue.sourceChannel === 'whatsapp_sim' || issue.incidentId) && (
            <div className="p-3 rounded-md bg-[#F6F8F7] border border-[#E2E8E5] text-xs space-y-1">
              {issue.sourceChannel === 'whatsapp_sim' && (
                <div>
                  <span className="font-semibold text-[#0F5C4D]">Source:</span>{' '}
                  WhatsApp Integration — Simulation Mode ({issue.reporterName}, {issue.flat})
                  {issue.sourceRawText && (
                    <p className="text-[#4A5752] italic mt-0.5">“{issue.sourceRawText}”</p>
                  )}
                </div>
              )}
              {issue.incidentId && (
                <div className="text-[#141C19]">
                  <span className="font-semibold">Grouped incident ID:</span>{' '}
                  <span className="font-mono text-[#0F5C4D]">{issue.incidentId}</span>
                </div>
              )}
            </div>
          )}
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 pt-3 border-t border-[#E2E8E5] text-xs">
            <div>
              <dt className="text-[#6E7B76]">Location</dt>
              <dd className="text-[#141C19] font-medium mt-0.5">{issue.locationDetail}</dd>
            </div>
            <div>
              <dt className="text-[#6E7B76]">Assigned to</dt>
              <dd className="text-[#141C19] font-medium mt-0.5">
                {issue.assignedToName || 'Unassigned'}
              </dd>
            </div>
            <div>
              <dt className="text-[#6E7B76]">Expected resolution</dt>
              <dd className="text-[#141C19] font-mono tabular-nums mt-0.5">
                {formatShortDate(issue.targetDate)}
                <span className="block text-[11px] font-sans text-[#6E7B76]">
                  {SLA_LABELS_BY_PRIORITY[issue.priority]}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-[#6E7B76]">Reported on</dt>
              <dd className="text-[#141C19] font-mono tabular-nums mt-0.5">
                {formatDateTime(issue.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-[#6E7B76]">Department</dt>
              <dd className="text-[#141C19] font-medium mt-0.5">
                {issue.assignedDepartment || 'Pending triage'}
              </dd>
            </div>
            <div>
              <dt className="text-[#6E7B76]">Visibility</dt>
              <dd className="text-[#141C19] font-medium mt-0.5">
                {issue.isPublicCommonArea ? 'Society common area' : 'Private flat issue'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Committee Management Controls */}
        {role === 'committee' && (
          <form
            onSubmit={handleCommitteeSave}
            className="p-4 rounded-lg border border-[#E2E8E5] bg-[#F6F8F7] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#141C19] inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#0F5C4D]" />
                Committee approval, triage & assignment
              </h3>
              <span className="text-[11px] text-[#6E7B76]">
                Changes log automatically to timeline
              </span>
            </div>
            {(issue.status === 'REPORTED' || issue.status === 'TRIAGED') && triageHint && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-md bg-[#E7F1EE] border border-[#C6DFD7] text-xs">
                <span className="text-[#141C19]">
                  Suggested: <strong>{triageHint.category}</strong> · <strong>{triageHint.priority}</strong> →{' '}
                  <strong>{triageHint.suggestedAssigneeName}</strong> ({triageHint.suggestedSlaDays}d SLA)
                </span>
                <button
                  type="button"
                  onClick={handleApproveAndAssignSuggested}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded transition-colors whitespace-nowrap"
                >
                  Approve & assign
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[#4A5752]">Category</span>
                <select
                  value={committeeValues.category}
                  onChange={(e) => setSelectedCategory(e.target.value as IssueCategory)}
                  className="w-full px-2.5 py-2 bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
                >
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#4A5752]">Priority</span>
                <select
                  value={committeeValues.priority}
                  onChange={(e) => setSelectedPriority(e.target.value as IssuePriority)}
                  className="w-full px-2.5 py-2 bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="CRITICAL">Critical</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#4A5752]">Assign operations staff</span>
                <select
                  value={committeeValues.assignedToId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  className="w-full px-2.5 py-2 bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
                >
                  <option value="">Unassigned</option>
                  {OPERATIONS_STAFF.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.department})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#4A5752]">Workflow status</span>
                <select
                  value={committeeValues.status}
                  onChange={(e) => setSelectedStatus(e.target.value as IssueStatus)}
                  className="w-full px-2.5 py-2 bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
                >
                  {(Object.keys(STATUS_LABELS) as IssueStatus[])
                    .filter((st) => st !== 'VERIFIED_CLOSED')
                    .map((st) => (
                      <option key={st} value={st}>{STATUS_LABELS[st]}</option>
                    ))}
                  {issue.status === 'VERIFIED_CLOSED' && (
                    <option value="VERIFIED_CLOSED">Verified closed (Resident confirmed)</option>
                  )}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[#4A5752]">Target resolution date</span>
                <input
                  type="date"
                  value={committeeValues.targetDate}
                  onChange={(e) => setSelectedTargetDate(e.target.value)}
                  className="w-full px-2.5 py-2 bg-white border border-[#CBD5D0] rounded-md text-[#141C19] font-mono tabular-nums"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#4A5752]">Estimated cost (INR)</span>
                <input
                  type="number"
                  min={0}
                  step={50}
                  value={committeeValues.estimatedCost}
                  onChange={(e) => setEstimatedCost(e.target.value)}
                  className="w-full px-2.5 py-2 bg-white border border-[#CBD5D0] rounded-md text-[#141C19] font-mono tabular-nums"
                />
              </label>
            </div>
            <input
              type="text"
              value={comNote}
              onChange={(e) => setComNote(e.target.value)}
              placeholder="Optional note for activity log (e.g. Approved contractor quote, urgent follow-up)"
              className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
            />
            <div className="flex items-center justify-between gap-2 pt-1">
              <p className="text-[11px] text-[#6E7B76]">
                Note: Committee cannot mark Verified Closed — residents must confirm.
              </p>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Save update
              </button>
            </div>
          </form>
        )}

        {/* Operations Staff Task Controls */}
        {canOpsAct && (
          <div className="p-4 rounded-lg border border-[#E2E8E5] bg-[#F6F8F7] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#141C19]">
                {isOpsAssignedToMe ? 'Your task update' : 'Operations task action'}
              </h3>
              {issue.status !== 'IN_PROGRESS' && issue.status !== 'AWAITING_VERIFICATION' && (
                <button
                  type="button"
                  onClick={() => {
                    onOpsUpdate(issue.id, 'IN_PROGRESS', 'Started on-site inspection and repair work.');
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
                >
                  Start work
                </button>
              )}
            </div>

            {issue.status !== 'AWAITING_VERIFICATION' && (
              <div className="space-y-2.5 pt-2 border-t border-[#E2E8E5]">
                <textarea
                  rows={2}
                  value={opsNote}
                  onChange={(e) => setOpsNote(e.target.value)}
                  placeholder="Describe work completed or parts replaced before requesting resident verification..."
                  className="w-full px-3 py-2 text-xs bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#141C19] bg-white border border-[#CBD5D0] rounded-md hover:bg-[#EFF3F1] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Upload proof photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleFileUpload(e, (url) => {
                          setOpsPhotoUrl(url);
                          setOpsPhotoCaption('Uploaded completion evidence photo');
                        })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setOpsPhotoUrl(SEED_IMAGES.pipeRepair);
                      setOpsPhotoCaption('Sample repair photo: sealed valve and dry surface.');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#4A5752] hover:text-[#141C19] underline-offset-2 hover:underline"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Attach sample proof
                  </button>
                </div>
                {opsPhotoUrl && (
                  <div className="flex items-center gap-3 p-2 bg-white border border-[#E2E8E5] rounded-md">
                    <EvidenceImage src={opsPhotoUrl} alt={opsPhotoCaption} className="w-16 h-12 rounded" />
                    <input
                      type="text"
                      value={opsPhotoCaption}
                      onChange={(e) => setOpsPhotoCaption(e.target.value)}
                      className="flex-1 text-xs px-2 py-1 border border-[#E2E8E5] rounded text-[#141C19]"
                      placeholder="Photo caption"
                    />
                  </div>
                )}
                <button
                  type="button"
                  disabled={opsNote.trim().length < 4}
                  onClick={() => {
                    onOpsUpdate(
                      issue.id,
                      'AWAITING_VERIFICATION',
                      opsNote.trim(),
                      opsPhotoUrl ? { url: opsPhotoUrl, caption: opsPhotoCaption || 'Completion proof' } : undefined
                    );
                    setOpsNote('');
                    setOpsPhotoUrl('');
                    setOpsPhotoCaption('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] disabled:opacity-50 rounded-md transition-colors"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Submit for resident verification
                </button>
              </div>
            )}
          </div>
        )}

        {/* Evidence Photos */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[#4A5752]">
              Supporting evidence ({issue.evidence.length})
            </h3>
            <label className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5C4D] hover:underline cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Add photo
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleFileUpload(e, (url) => {
                    onAddEvidence(
                      issue.id,
                      url,
                      `Added by ${currentUser.name}`,
                      role === 'operations' ? 'progress' : 'report'
                    );
                  })
                }
              />
            </label>
          </div>
          {issue.evidence.length === 0 ? (
            <p className="text-xs text-[#6E7B76] py-3 border-y border-dashed border-[#E2E8E5]">
              No photographs attached yet. Residents or operations staff can attach inspection and repair proof.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {issue.evidence.map((ev) => (
                <figure key={ev.id} className="border border-[#E2E8E5] rounded-lg overflow-hidden bg-white">
                  <EvidenceImage src={ev.url} alt={ev.caption} className="w-full aspect-[4/3]" />
                  <figcaption className="p-2.5 text-xs space-y-0.5">
                    <div className="text-[#141C19] font-medium capitalize">
                      {ev.kind === 'resolution' ? 'Resolution proof' : ev.kind === 'progress' ? 'Progress photo' : 'Report photo'}
                    </div>
                    <p className="text-[#4A5752]">{ev.caption}</p>
                    <p className="text-[11px] text-[#6E7B76] font-mono tabular-nums pt-0.5">
                      {ev.uploadedBy} · {formatShortDate(ev.uploadedAt)}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </section>

        {/* Comments & Follow-ups */}
        <section className="space-y-3 pt-2 border-t border-[#E2E8E5]">
          <h3 className="text-xs font-semibold text-[#4A5752] inline-flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" />
            Comments & follow-up ({issue.comments.length})
          </h3>
          {issue.comments.length > 0 && (
            <div className="space-y-2.5">
              {issue.comments.map((cm) => (
                <div key={cm.id} className="p-3 rounded-md bg-[#F6F8F7] text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[#141C19]">
                      {cm.authorName}{' '}
                      <span className="text-[#6E7B76] font-normal capitalize">· {cm.authorRole}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[#6E7B76]">
                      {formatDateTime(cm.timestamp)}
                    </span>
                  </div>
                  <p className="text-[#374151] leading-relaxed">{cm.body}</p>
                </div>
              ))}
            </div>
          )}
          <form onSubmit={submitComment} className="flex gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Write a follow-up update or question..."
              className="flex-1 px-3 py-2 text-xs bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#141C19] hover:bg-[#2A3531] disabled:opacity-40 rounded-md transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              Post
            </button>
          </form>
        </section>

        {/* Full Audit Activity Timeline */}
        <section className="space-y-3 pt-2 border-t border-[#E2E8E5]">
          <h3 className="text-xs font-semibold text-[#4A5752]">
            Complete activity timeline ({issue.activities.length})
          </h3>
          <ol className="space-y-0">
            {[...issue.activities].reverse().map((act, idx, arr) => (
              <li key={act.id} className="relative pl-5 pb-4 last:pb-0">
                {idx < arr.length - 1 && (
                  <span
                    className="absolute left-[5px] top-2.5 bottom-0 w-px bg-[#E2E8E5]"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`absolute left-0 top-1.5 w-[11px] h-[11px] rounded-full border-2 border-white ${
                    act.newStatus === 'VERIFIED_CLOSED'
                      ? 'bg-[#16A34A]'
                      : act.newStatus === 'REOPENED' || act.newStatus === 'ESCALATED'
                        ? 'bg-[#DC2626]'
                        : act.newStatus === 'AWAITING_VERIFICATION'
                          ? 'bg-[#D97706]'
                          : 'bg-[#0F5C4D]'
                  }`}
                  aria-hidden="true"
                />
                <div className="text-xs space-y-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-medium text-[#141C19]">{act.action}</span>
                    <span className="font-mono tabular-nums text-[11px] text-[#6E7B76]">
                      {formatDateTime(act.timestamp)}
                    </span>
                  </div>
                  <div className="text-[#6E7B76]">
                    {act.actorName} <span className="capitalize">({act.actorRole})</span>
                    {act.previousStatus && act.newStatus && (
                      <span>
                        {' '}· {STATUS_LABELS[act.previousStatus]} → {STATUS_LABELS[act.newStatus]}
                      </span>
                    )}
                  </div>
                  {act.note && <p className="text-[#4A5752] pt-0.5">{act.note}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </Drawer>

    <Modal
      open={handoverOpen}
      onClose={() => setHandoverOpen(false)}
      title={`Handover slip · ${issue.ticketNumber}`}
      subtitle="Shareable work order and resident verification record"
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <pre className="p-4 rounded-md bg-[#F6F8F7] border border-[#E2E8E5] text-[11px] leading-relaxed font-mono text-[#141C19] whitespace-pre-wrap overflow-x-auto">
          {handoverText}
        </pre>
        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#E2E8E5]">
          <button
            type="button"
            onClick={handleCopyHandover}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#141C19] bg-white border border-[#CBD5D0] hover:bg-[#F6F8F7] rounded-md"
          >
            <Copy className="w-3.5 h-3.5" />
            {handoverCopied ? 'Copied' : 'Copy text'}
          </button>
          <button
            type="button"
            onClick={handleDownloadHandover}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md"
          >
            <Download className="w-3.5 h-3.5" />
            Download slip (.txt)
          </button>
        </div>
      </div>
    </Modal>
    </>
  );
}
