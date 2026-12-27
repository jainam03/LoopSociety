import React, { useMemo, useState } from 'react';
import { AlertTriangle, Camera, Check, Compass, Upload } from 'lucide-react';
import {
  ALL_CATEGORIES,
  ALL_WINGS,
  SLA_LABELS_BY_PRIORITY,
  STATUS_LABELS,
  type Issue,
  type IssueCategory,
  type IssuePriority,
  type UserProfile,
  type WingName,
} from '../../types/domain';
import { suggestTriage } from '../../services/triageEngine';
import { detectPotentialDuplicates, formatInr } from '../../services/intelligence';
import { compressImageFile } from '../../services/imageUtils';
import { SEED_IMAGES } from '../../data/seedData';
import { Modal } from '../ui/Modal';
import { EvidenceImage } from '../ui/StatusDisplay';

export function ReportIssueModal({
  open,
  onClose,
  resident,
  existingIssues,
  onSelectExisting,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  resident: UserProfile;
  existingIssues: Issue[];
  onSelectExisting: (issueId: string) => void;
  onSubmit: (payload: {
    title: string;
    description: string;
    category: IssueCategory;
    priority: IssuePriority;
    wing: WingName;
    flat: string;
    locationDetail: string;
    isPublicCommonArea: boolean;
    photoUrl?: string;
    photoCaption?: string;
    estimatedCostInr?: number;
    triageReason?: string;
  }) => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<IssueCategory>('Plumbing');
  const [priority, setPriority] = useState<IssuePriority>('MEDIUM');
  const [wing, setWing] = useState<WingName>(resident.wing || 'Wing B');
  const [flat, setFlat] = useState(resident.flat || 'B-702');
  const [locationDetail, setLocationDetail] = useState('');
  const [isPublicCommonArea, setIsPublicCommonArea] = useState(false);
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [appliedSuggestion, setAppliedSuggestion] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const suggestion = useMemo(() => suggestTriage(`${title} ${description}`), [title, description]);

  const duplicateMatches = useMemo(() => {
    if (title.trim().length < 5) return [];
    return detectPotentialDuplicates(
      { title, description, category, wing, flat },
      existingIssues
    );
  }, [title, description, category, wing, flat, existingIssues]);

  const handleApplySuggestion = () => {
    if (!suggestion) return;
    setCategory(suggestion.category);
    setPriority(suggestion.priority);
    setAppliedSuggestion(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    try {
      const compressed = await compressImageFile(file);
      setPhotoUrl(compressed);
      setPhotoCaption(file.name);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to attach image.');
    } finally {
      e.target.value = '';
    }
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCategory('Plumbing');
    setPriority('MEDIUM');
    setLocationDetail('');
    setIsPublicCommonArea(false);
    setPhotoUrl('');
    setPhotoCaption('');
    setAppliedSuggestion(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 5 || description.trim().length < 10) return;
    onSubmit({
      title: title.trim(),
      description: description.trim(),
      category,
      priority,
      wing,
      flat: flat.trim() || resident.flat || 'B-702',
      locationDetail: locationDetail.trim() || `${wing}, ${flat.trim() || 'Flat interior'}`,
      isPublicCommonArea,
      photoUrl: photoUrl || undefined,
      photoCaption: photoCaption || undefined,
      estimatedCostInr: suggestion?.estimatedCostInr,
      triageReason: suggestion?.explanation,
    });
    resetForm();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        resetForm();
        onClose();
      }}
      title="Report a society issue"
      subtitle="Describe the problem in plain language — LoopSociety will generate a tracked ticket and suggest routing."
      maxWidth="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1 text-xs">
          <span className="font-medium text-[#141C19]">Issue summary *</span>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setAppliedSuggestion(false);
            }}
            placeholder="e.g. Water is leaking from the ceiling near my kitchen"
            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-[#141C19]">Detailed description *</span>
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setAppliedSuggestion(false);
            }}
            placeholder="Mention when it started, exact room or floor spot, and whether it affects neighbours."
            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
          />
        </label>

        {/* Rule-Based Auto-Categorisation Assistant */}
        {suggestion && (
          <div className="p-3.5 rounded-md bg-[#E7F1EE] border border-[#C6DFD7] text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#0F5C4D] inline-flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Smart triage suggestion (rule-based, works offline)
              </span>
              <button
                type="button"
                onClick={handleApplySuggestion}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#0F5C4D] text-white hover:bg-[#0A463A] rounded transition-colors"
              >
                {appliedSuggestion ? <Check className="w-3 h-3" /> : null}
                {appliedSuggestion ? 'Applied' : 'Apply suggestion'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#141C19]">
              <span>
                Category: <strong>{suggestion.category}</strong>
              </span>
              <span aria-hidden="true" className="text-[#6E7B76]">·</span>
              <span>
                Priority: <strong>{suggestion.priority}</strong>
              </span>
              <span aria-hidden="true" className="text-[#6E7B76]">·</span>
              <span>
                Department: <strong>{suggestion.department}</strong>
              </span>
              <span aria-hidden="true" className="text-[#6E7B76]">·</span>
              <span>
                Est. cost: <strong className="font-mono tabular-nums">{formatInr(suggestion.estimatedCostInr)}</strong>
              </span>
            </div>
            <p className="text-[#3C5650]">{suggestion.explanation}</p>
          </div>
        )}

        {/* Duplicate Issue Detection Alert */}
        {duplicateMatches.length > 0 && (
          <div className="p-3.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-xs space-y-2">
            <div className="font-semibold text-[#92400E] inline-flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Possible duplicate / related active {duplicateMatches.length === 1 ? 'ticket' : 'tickets'} found
            </div>
            <div className="space-y-1.5">
              {duplicateMatches.map(({ issue: match, reason }) => (
                <div
                  key={match.id}
                  className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#FDE68A] rounded px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <span className="font-mono text-[#6E7B76] tabular-nums">{match.ticketNumber}</span>
                    <span className="mx-1.5 text-[#CBD5D0]">·</span>
                    <span className="font-medium text-[#141C19]">{match.title}</span>
                    <div className="text-[11px] text-[#6E7B76]">
                      Status: <strong className="text-[#141C19]">{STATUS_LABELS[match.status]}</strong>
                      {match.assignedToName ? ` · Assigned to ${match.assignedToName}` : ' · Awaiting assignment'} · {reason}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      onClose();
                      onSelectExisting(match.id);
                    }}
                    className="text-xs font-medium text-[#0F5C4D] hover:underline whitespace-nowrap shrink-0"
                  >
                    Open ticket
                  </button>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#92400E]">
              You can follow up on an existing ticket above or continue submitting if this is a separate issue.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-[#141C19]">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as IssueCategory)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
            >
              {ALL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-[#141C19]">Urgency</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as IssuePriority)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
            >
              <option value="LOW">Low — {SLA_LABELS_BY_PRIORITY.LOW}</option>
              <option value="MEDIUM">Medium — {SLA_LABELS_BY_PRIORITY.MEDIUM}</option>
              <option value="HIGH">High — {SLA_LABELS_BY_PRIORITY.HIGH}</option>
              <option value="CRITICAL">Critical — {SLA_LABELS_BY_PRIORITY.CRITICAL}</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-[#141C19]">Building / Wing</span>
            <select
              value={wing}
              onChange={(e) => setWing(e.target.value as WingName)}
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
            >
              {ALL_WINGS.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium text-[#141C19]">Flat / Spot</span>
            <input
              type="text"
              value={flat}
              onChange={(e) => setFlat(e.target.value)}
              placeholder="e.g. B-702 or Basement P2"
              className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-[#141C19]">Exact location inside flat or wing</span>
          <input
            type="text"
            value={locationDetail}
            onChange={(e) => setLocationDetail(e.target.value)}
            placeholder="e.g. Kitchen ceiling, common shaft wall"
            className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
          />
        </label>

        <label className="flex items-center gap-2 text-xs text-[#4A5752] cursor-pointer">
          <input
            type="checkbox"
            checked={isPublicCommonArea}
            onChange={(e) => setIsPublicCommonArea(e.target.checked)}
            className="rounded border-[#CBD5D0] text-[#0F5C4D] focus:ring-[#0F5C4D]"
          />
          This is a shared common-area issue (visible to neighbours)
        </label>

        {/* Photo attachment */}
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 font-medium text-[#141C19] bg-[#F6F8F7] border border-[#CBD5D0] rounded-md hover:bg-[#EFF3F1] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Attach photo
              <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            </label>
            <button
              type="button"
              onClick={() => {
                setUploadError('');
                setPhotoUrl(SEED_IMAGES.ceilingLeak);
                setPhotoCaption('Attached ceiling dampness photo');
              }}
              className="inline-flex items-center gap-1.5 text-[#4A5752] hover:text-[#141C19] hover:underline"
            >
              <Camera className="w-3.5 h-3.5" />
              Use sample leak photo
            </button>
          </div>
          {uploadError && (
            <p className="text-xs text-[#B91C1C]">{uploadError}</p>
          )}
          {photoUrl && (
            <div className="flex items-center gap-3 p-2 border border-[#E2E8E5] rounded-md">
              <EvidenceImage src={photoUrl} alt="Preview" className="w-16 h-12 rounded" />
              <span className="text-xs text-[#4A5752] flex-1 truncate">{photoCaption || 'Photo ready'}</span>
              <button
                type="button"
                onClick={() => {
                  setPhotoUrl('');
                  setPhotoCaption('');
                }}
                className="text-xs text-[#B91C1C] hover:underline"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#E2E8E5]">
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="px-4 py-2 text-xs font-medium text-[#4A5752] hover:text-[#141C19]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={title.trim().length < 5 || description.trim().length < 10}
            className="px-5 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] disabled:opacity-50 rounded-md transition-colors"
          >
            Submit issue ticket
          </button>
        </div>
      </form>
    </Modal>
  );
}
