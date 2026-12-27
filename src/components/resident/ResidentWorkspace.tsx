import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Plus,
  QrCode,
  Search,
  Trash2,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Incident, Issue, UserProfile, VisitorPass } from '../../types/domain';
import {
  formatDateTime,
  formatShortDate,
  getLatestIssueUpdate,
  getSlaState,
  isVisitorPassExpired,
} from '../../services/intelligence';
import { EvidenceImage, PriorityText, SlaText, StatusText } from '../ui/StatusDisplay';
import { Modal } from '../ui/Modal';

export type ResidentTab = 'issues' | 'passes';

export function ResidentWorkspace({
  activeTab,
  onTabChange,
  resident,
  issues,
  incidents,
  visitorPasses,
  onSelectIssue,
  onOpenReportModal,
  onCreatePass,
  onRevokePass,
}: {
  activeTab: ResidentTab;
  onTabChange: (tab: ResidentTab) => void;
  resident: UserProfile;
  issues: Issue[];
  incidents: Incident[];
  visitorPasses: VisitorPass[];
  onSelectIssue: (id: string) => void;
  onOpenReportModal: () => void;
  onCreatePass: (payload: {
    visitorName: string;
    visitorPhone: string;
    purpose: VisitorPass['purpose'];
    validHours: number;
    vehicleNumber?: string;
  }) => void;
  onRevokePass: (passId: string) => void;
}) {
  const [filter, setFilter] = useState<'my_active' | 'verify' | 'resolved' | 'common' | 'all'>('all');
  const [search, setSearch] = useState('');
  const [showPassModal, setShowPassModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Visitor pass form state
  const [visitorName, setVisitorName] = useState('');
  const [visitorPhone, setVisitorPhone] = useState('');
  const [purpose, setPurpose] = useState<VisitorPass['purpose']>('Guest');
  const [validHours, setValidHours] = useState(8);
  const [vehicleNumber, setVehicleNumber] = useState('');

  const myIssues = useMemo(
    () => issues.filter((i) => i.reporterId === resident.id || i.flat === resident.flat),
    [issues, resident]
  );

  const pendingVerification = useMemo(
    () => myIssues.filter((i) => i.status === 'AWAITING_VERIFICATION'),
    [myIssues]
  );

  const myActiveCount = myIssues.filter((i) => i.status !== 'VERIFIED_CLOSED').length;
  const myVerifiedCount = myIssues.filter((i) => i.status === 'VERIFIED_CLOSED').length;
  const commonAreaCount = issues.filter((i) => i.isPublicCommonArea).length;

  const displayedIssues = useMemo(() => {
    let list = issues;
    if (filter === 'my_active') {
      list = myIssues.filter((i) => i.status !== 'VERIFIED_CLOSED');
    } else if (filter === 'verify') {
      list = pendingVerification;
    } else if (filter === 'resolved') {
      list = myIssues.filter((i) => i.status === 'VERIFIED_CLOSED');
    } else if (filter === 'common') {
      list = issues.filter((i) => i.isPublicCommonArea);
    } else {
      list = issues.filter(
        (i) =>
          i.reporterId === resident.id ||
          i.flat === resident.flat ||
          i.isPublicCommonArea
      );
    }

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.ticketNumber.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q) ||
          i.flat.toLowerCase().includes(q)
      );
    }

    return [...list].sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [issues, myIssues, pendingVerification, filter, search, resident.id, resident.flat]);

  const myPasses = useMemo(
    () => visitorPasses.filter((p) => p.flat === resident.flat || p.hostResidentName === resident.name),
    [visitorPasses, resident]
  );

  const incidentByCode = useMemo(() => {
    const map = new Map<string, Incident>();
    incidents.forEach((inc) => map.set(inc.incidentCode, inc));
    return map;
  }, [incidents]);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        setCopiedCode(code);
        setTimeout(() => setCopiedCode(null), 2000);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E5]">
        <div>
          <p className="text-xs text-[#6E7B76] mb-1">
            {resident.designation} · Silver Oak Residency
          </p>
          <h1 className="text-2xl font-semibold text-[#141C19] tracking-tight">
            {activeTab === 'issues'
              ? `Welcome back, ${resident.name.split(' ')[0]}`
              : 'Visitor passes'}
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 rounded-md bg-[#EFF3F1] border border-[#E2E8E5]">
            <button
              type="button"
              onClick={() => onTabChange('issues')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                activeTab === 'issues'
                  ? 'bg-white text-[#141C19] shadow-sm'
                  : 'text-[#4A5752] hover:text-[#141C19]'
              }`}
            >
              My issues
            </button>
            <button
              type="button"
              onClick={() => onTabChange('passes')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                activeTab === 'passes'
                  ? 'bg-white text-[#141C19] shadow-sm'
                  : 'text-[#4A5752] hover:text-[#141C19]'
              }`}
            >
              Visitor passes
            </button>
          </div>

          {activeTab === 'issues' ? (
            <button
              type="button"
              onClick={onOpenReportModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Report issue
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowPassModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5" />
              New pass
            </button>
          )}
        </div>
      </div>

      {activeTab === 'issues' ? (
        <>
          {/* Verification Action Banner */}
          {pendingVerification.length > 0 && (
            <div className="p-4 sm:p-5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[#78350F]">
                  {pendingVerification.length === 1
                    ? '1 completed issue is awaiting your verification'
                    : `${pendingVerification.length} completed issues are awaiting your verification`}
                </h2>
                <p className="text-xs text-[#92400E]">
                  Operations submitted repair proof for{' '}
                  <strong className="font-medium">{pendingVerification[0].ticketNumber}</strong> (
                  {pendingVerification[0].title}). Tickets remain open until you confirm resolution.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectIssue(pendingVerification[0].id)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#B45309] hover:bg-[#92400E] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Review & verify
              </button>
            </div>
          )}

          {/* Summary Row (single-level hairline grid) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2E8E5] rounded-lg bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8E5]">
            <div className="p-4 sm:p-5">
              <div className="text-xs text-[#6E7B76]">My active issues</div>
              <div className="text-2xl font-display font-semibold text-[#141C19] mt-1 tabular-nums">
                {myActiveCount}
              </div>
              <div className="text-xs text-[#6E7B76] mt-0.5">Open in {resident.flat}</div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-[#6E7B76]">Needs your verification</div>
              <div
                className={`text-2xl font-display font-semibold mt-1 tabular-nums ${
                  pendingVerification.length > 0 ? 'text-[#B45309]' : 'text-[#141C19]'
                }`}
              >
                {pendingVerification.length}
              </div>
              <div className="text-xs text-[#6E7B76] mt-0.5">Confirm or reopen</div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-[#6E7B76]">Verified resolved</div>
              <div className="text-2xl font-display font-semibold text-[#0F5C4D] mt-1 tabular-nums">
                {myVerifiedCount}
              </div>
              <div className="text-xs text-[#6E7B76] mt-0.5">Closed with your sign-off</div>
            </div>
            <div className="p-4 sm:p-5">
              <div className="text-xs text-[#6E7B76]">Common-area tracker</div>
              <div className="text-2xl font-display font-semibold text-[#141C19] mt-1 tabular-nums">
                {commonAreaCount}
              </div>
              <div className="text-xs text-[#6E7B76] mt-0.5">Shared society tickets</div>
            </div>
          </div>

          {/* Filter & Search Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF3F1] rounded-md border border-[#E2E8E5]">
              {[
                { key: 'all', label: 'All visible' },
                { key: 'verify', label: `Needs verify (${pendingVerification.length})` },
                { key: 'my_active', label: 'My active' },
                { key: 'resolved', label: 'Verified closed' },
                { key: 'common', label: 'Common area' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key as typeof filter)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    filter === tab.key
                      ? 'bg-white text-[#141C19] shadow-sm'
                      : 'text-[#4A5752] hover:text-[#141C19]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-3.5 h-3.5 text-[#6E7B76] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, ticket #, flat..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#E2E8E5] rounded-md text-[#141C19]"
              />
            </div>
          </div>

          {/* Issue List */}
          <div className="border border-[#E2E8E5] rounded-lg bg-white divide-y divide-[#E2E8E5] overflow-hidden">
            {displayedIssues.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <p className="text-sm font-medium text-[#141C19]">No matching issues found</p>
                <p className="text-xs text-[#6E7B76]">
                  Try clearing your filter or submit a new complaint ticket.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setSearch('');
                  }}
                  className="mt-2 px-3 py-1.5 text-xs font-medium text-[#0F5C4D] hover:underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              displayedIssues.map((issue) => {
                const latest = getLatestIssueUpdate(issue);
                const sla = getSlaState(issue);
                const sharedIncident = issue.incidentId
                  ? incidentByCode.get(issue.incidentId)
                  : undefined;
                const nextStepLabel =
                  issue.status === 'AWAITING_VERIFICATION'
                    ? 'Action needed: confirm fix or reopen'
                    : issue.status === 'VERIFIED_CLOSED'
                      ? 'Closed with resident confirmation'
                      : issue.status === 'REPORTED' || issue.status === 'TRIAGED'
                        ? 'Awaiting committee staff assignment'
                        : issue.assignedToName
                          ? `Being addressed by ${issue.assignedToName}`
                          : 'Scheduled for review';

                return (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => onSelectIssue(issue.id)}
                    className="w-full text-left px-4 sm:px-5 py-4 hover:bg-[#F6F8F7] transition-colors flex flex-col sm:flex-row sm:items-start gap-4"
                  >
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                        <span className="font-mono text-[#6E7B76] tabular-nums">
                          {issue.ticketNumber}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                        <StatusText status={issue.status} />
                        <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                        <PriorityText priority={issue.priority} />
                        {sharedIncident && (
                          <>
                            <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                            <span className="text-[#0F5C4D] font-medium">
                              Shared response ({sharedIncident.incidentCode})
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-[#141C19] leading-snug">
                        {issue.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E7B76]">
                        <span>{issue.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {issue.wing}, {issue.flat}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={issue.status === 'AWAITING_VERIFICATION' ? 'text-[#B45309] font-medium' : 'text-[#4A5752]'}>
                          {nextStepLabel}
                        </span>
                      </div>
                      <div className="text-xs text-[#4A5752] pt-0.5 truncate">
                        <span className="text-[#6E7B76]">Latest update:</span>{' '}
                        {latest.text}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      {issue.evidence[0] && (
                        <EvidenceImage
                          src={issue.evidence[0].url}
                          alt={issue.evidence[0].caption}
                          className="w-16 h-12 rounded border border-[#E2E8E5] hidden sm:block"
                        />
                      )}
                      <div className="text-right space-y-0.5">
                        <SlaText issue={issue} />
                        <div className="text-[11px] text-[#6E7B76] font-mono tabular-nums">
                          {sla === 'closed'
                            ? `Closed ${formatShortDate(issue.verifiedClosedAt || issue.updatedAt)}`
                            : `Target ${formatShortDate(issue.targetDate)}`}
                        </div>
                        {issue.status === 'AWAITING_VERIFICATION' && (
                          <div className="text-[11px] font-semibold text-[#B45309] pt-0.5">
                            Verify or reopen →
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </>
      ) : (
        /* Supporting Module: Visitor Pass Demonstration */
        <div className="space-y-4">
          <p className="text-xs text-[#4A5752] max-w-2xl">
            <strong className="text-[#141C19]">Supporting module:</strong> generate a temporary entry pass with a unique QR code for guests, deliveries, or maintenance vendors visiting {resident.flat}. Security personnel can verify this pass in the simulated gate check view.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {myPasses.map((pass) => (
              <div
                key={pass.id}
                className="border border-[#E2E8E5] rounded-lg bg-white p-5 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-[#6E7B76]">
                      {pass.purpose} · {pass.flat}
                    </div>
                    <h3 className="text-base font-semibold text-[#141C19] mt-0.5 truncate">
                      {pass.visitorName}
                    </h3>
                    <div className="text-xs text-[#6E7B76] font-mono tabular-nums mt-0.5">
                      {pass.visitorPhone}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      pass.status === 'CHECKED_IN'
                        ? 'text-[#0F5C4D]'
                        : pass.status === 'ACTIVE' && !isVisitorPassExpired(pass.validUntil)
                          ? 'text-[#1D4ED8]'
                          : 'text-[#6E7B76]'
                    }`}
                  >
                    {pass.status === 'CHECKED_IN'
                      ? 'Checked in'
                      : pass.status === 'ACTIVE' && !isVisitorPassExpired(pass.validUntil)
                        ? 'Active'
                        : pass.status === 'REVOKED'
                          ? 'Revoked'
                          : 'Expired'}
                  </span>
                </div>

                <div className="flex items-center gap-4 p-3 rounded-md bg-[#F6F8F7] border border-[#E2E8E5]">
                  <div className="p-2 bg-white rounded border border-[#E2E8E5] shrink-0">
                    <QRCodeSVG
                      value={`LOOPSOCIETY:${pass.passCode}:${pass.flat}`}
                      size={76}
                      level="M"
                      fgColor="#141C19"
                    />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="text-[11px] text-[#6E7B76]">Pass code</div>
                    <div className="font-mono text-lg font-semibold text-[#141C19] tracking-wide tabular-nums">
                      {pass.passCode}
                    </div>
                    <div className="text-[11px] text-[#6E7B76]">
                      Valid till {formatDateTime(pass.validUntil)}
                    </div>
                    {pass.vehicleNumber && (
                      <div className="text-[11px] font-mono text-[#4A5752]">
                        {pass.vehicleNumber}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => copyCode(pass.passCode)}
                    className="inline-flex items-center gap-1.5 text-[#0F5C4D] font-medium hover:underline"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedCode === pass.passCode ? 'Copied code' : 'Copy code'}
                  </button>
                  {pass.status === 'ACTIVE' && (
                    <button
                      type="button"
                      onClick={() => onRevokePass(pass.id)}
                      className="inline-flex items-center gap-1 text-[#B91C1C] hover:underline"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New Visitor Pass Modal */}
      <Modal
        open={showPassModal}
        onClose={() => setShowPassModal(false)}
        title="Generate visitor pass"
        subtitle={`Pre-authorise entry for ${resident.wing}, ${resident.flat}`}
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!visitorName.trim() || !visitorPhone.trim()) return;
            onCreatePass({
              visitorName: visitorName.trim(),
              visitorPhone: visitorPhone.trim(),
              purpose,
              validHours,
              vehicleNumber: vehicleNumber.trim() || undefined,
            });
            setVisitorName('');
            setVisitorPhone('');
            setVehicleNumber('');
            setShowPassModal(false);
          }}
          className="space-y-3 text-xs"
        >
          <label className="block space-y-1">
            <span className="font-medium text-[#141C19]">Visitor name *</span>
            <input
              type="text"
              required
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
              placeholder="e.g. Rohan Deshpande"
              className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-md"
            />
          </label>
          <label className="block space-y-1">
            <span className="font-medium text-[#141C19]">Mobile number *</span>
            <input
              type="tel"
              required
              value={visitorPhone}
              onChange={(e) => setVisitorPhone(e.target.value)}
              placeholder="+91 98200 00000"
              className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-md font-mono"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-medium text-[#141C19]">Purpose</span>
              <select
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as VisitorPass['purpose'])}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-md bg-white"
              >
                <option value="Guest">Guest</option>
                <option value="Delivery">Delivery</option>
                <option value="Maintenance Vendor">Maintenance Vendor</option>
                <option value="Domestic Help">Domestic Help</option>
                <option value="Cab">Cab</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[#141C19]">Validity window</span>
              <select
                value={validHours}
                onChange={(e) => setValidHours(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-md bg-white"
              >
                <option value={2}>2 hours</option>
                <option value={4}>4 hours</option>
                <option value={8}>8 hours</option>
                <option value={24}>24 hours</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="font-medium text-[#141C19]">Vehicle number (optional)</span>
            <input
              type="text"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
              placeholder="e.g. MH-02-AB-1234"
              className="w-full px-3 py-2 text-sm border border-[#CBD5D0] rounded-md font-mono uppercase"
            />
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8E5]">
            <button
              type="button"
              onClick={() => setShowPassModal(false)}
              className="px-3 py-2 text-[#4A5752]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md"
            >
              Create QR pass
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
