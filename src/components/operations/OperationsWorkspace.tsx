import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  MapPin,
  Play,
  QrCode,
  ScanLine,
  ShieldCheck,
} from 'lucide-react';
import { OPERATIONS_STAFF } from '../../data/seedData';
import type { Incident, Issue, VisitorPass } from '../../types/domain';
import { formatDateTime, formatShortDate, isVisitorPassExpired } from '../../services/intelligence';
import { PriorityText, SlaText, StatusText } from '../ui/StatusDisplay';

export type OperationsTab = 'tasks' | 'gate';

export function OperationsWorkspace({
  activeTab,
  onTabChange,
  activeStaffId,
  onChangeStaff,
  issues,
  incidents,
  visitorPasses,
  onSelectIssue,
  onQuickStart,
  onVerifyPass,
  onCheckoutPass,
}: {
  activeTab: OperationsTab;
  onTabChange: (tab: OperationsTab) => void;
  activeStaffId: string;
  onChangeStaff: (staffId: string) => void;
  issues: Issue[];
  incidents: Incident[];
  visitorPasses: VisitorPass[];
  onSelectIssue: (id: string) => void;
  onQuickStart: (issueId: string) => void;
  onVerifyPass: (passId: string, verifierName: string) => void;
  onCheckoutPass: (passId: string) => void;
}) {
  const activeStaff =
    OPERATIONS_STAFF.find((s) => s.id === activeStaffId) || OPERATIONS_STAFF[0];

  const [taskFilter, setTaskFilter] = useState<'active' | 'awaiting' | 'all'>('active');
  const [scanInput, setScanInput] = useState('');
  const [scanResult, setScanResult] = useState<VisitorPass | null>(null);
  const [scanError, setScanError] = useState('');

  const myTasks = useMemo(() => {
    const mine = issues.filter((i) => i.assignedToId === activeStaff.id);
    if (taskFilter === 'active') {
      return mine.filter(
        (i) => i.status !== 'VERIFIED_CLOSED' && i.status !== 'AWAITING_VERIFICATION'
      );
    }
    if (taskFilter === 'awaiting') {
      return mine.filter((i) => i.status === 'AWAITING_VERIFICATION');
    }
    return mine;
  }, [issues, activeStaff.id, taskFilter]);

  const myIncidents = useMemo(
    () => incidents.filter((inc) => inc.assignedToId === activeStaff.id && inc.status !== 'RESOLVED'),
    [incidents, activeStaff.id]
  );

  const handleLookupPass = (codeToCheck: string) => {
    const cleaned = codeToCheck.trim().toUpperCase().replace(/^LOOPSOCIETY:/, '').split(':')[0];
    setScanError('');
    const found = visitorPasses.find((p) => p.passCode.toUpperCase() === cleaned);
    if (!found) {
      setScanResult(null);
      setScanError(`No visitor pass found for "${cleaned}". Check the code or pick an active pass below.`);
      return;
    }
    setScanResult(found);
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* Simple Mobile-Friendly Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8E5]">
        <div>
          <p className="text-xs text-[#6E7B76]">Field Operations & Security</p>
          <h1 className="text-xl font-semibold text-[#141C19] mt-0.5">
            {activeTab === 'tasks' ? 'My assigned tasks' : 'Gate visitor check'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeStaffId}
            onChange={(e) => onChangeStaff(e.target.value)}
            aria-label="Switch operations staff member"
            className="px-3 py-2 text-xs bg-white border border-[#CBD5D0] rounded-md text-[#141C19] min-h-[40px]"
          >
            {OPERATIONS_STAFF.map((staff) => (
              <option key={staff.id} value={staff.id}>
                {staff.name} · {staff.designation}
              </option>
            ))}
          </select>
          <div className="inline-flex p-0.5 rounded-md bg-[#EFF3F1] border border-[#E2E8E5]">
            <button
              type="button"
              onClick={() => onTabChange('tasks')}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap min-h-[38px] ${
                activeTab === 'tasks'
                  ? 'bg-white text-[#141C19] shadow-sm'
                  : 'text-[#4A5752]'
              }`}
            >
              Tasks
            </button>
            <button
              type="button"
              onClick={() => onTabChange('gate')}
              className={`px-3 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap min-h-[38px] ${
                activeTab === 'gate'
                  ? 'bg-white text-[#141C19] shadow-sm'
                  : 'text-[#4A5752]'
              }`}
            >
              Gate pass
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'tasks' ? (
        <div className="space-y-4">
          {myIncidents.length > 0 && (
            <section className="space-y-2.5">
              <div className="text-xs font-semibold text-[#0F5C4D]">
                Assigned consolidated incidents ({myIncidents.length})
              </div>
              {myIncidents.map((inc) => {
                const linked = issues.filter((i) => inc.linkedIssueIds.includes(i.id));
                return (
                  <article
                    key={inc.id}
                    className="border border-[#C6DFD7] rounded-lg bg-[#E7F1EE] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#0F5C4D] tabular-nums">
                        {inc.incidentCode} · {inc.status.replace(/_/g, ' ')}
                      </span>
                      {inc.targetDate && (
                        <span className="font-mono tabular-nums text-[#2B4640]">
                          Target {formatShortDate(inc.targetDate)}
                        </span>
                      )}
                    </div>
                    <h2 className="text-sm font-semibold text-[#141C19]">{inc.title}</h2>
                    <div className="text-xs text-[#2B4640]">
                      Affected flats: <strong className="font-mono">{inc.affectedFlats.join(', ')}</strong> ·{' '}
                      {linked.length} linked reports
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {linked.map((iss) => (
                        <button
                          key={iss.id}
                          type="button"
                          onClick={() => onSelectIssue(iss.id)}
                          className="px-2.5 py-1.5 text-[11px] font-mono bg-white border border-[#C6DFD7] rounded hover:bg-[#F6F8F7] text-[#141C19]"
                        >
                          {iss.ticketNumber} · {iss.flat}
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </section>
          )}

          <div className="flex items-center gap-1 p-1 bg-[#EFF3F1] border border-[#E2E8E5] rounded-md w-fit">
            {[
              { key: 'active', label: 'To complete' },
              { key: 'awaiting', label: 'Sent for verify' },
              { key: 'all', label: 'All mine' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTaskFilter(t.key as typeof taskFilter)}
                className={`px-3.5 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  taskFilter === t.key ? 'bg-white text-[#141C19] shadow-sm' : 'text-[#4A5752]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {myTasks.length === 0 ? (
            <div className="border border-[#E2E8E5] rounded-lg bg-white p-8 text-center space-y-1.5">
              <CheckCircle2 className="w-6 h-6 text-[#0F5C4D] mx-auto" />
              <p className="text-sm font-medium text-[#141C19]">No tasks in this queue</p>
              <p className="text-xs text-[#6E7B76]">
                Switch staff profile above or view “All mine” to inspect previous completions.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {myTasks.map((task) => (
                <article
                  key={task.id}
                  className="border border-[#E2E8E5] rounded-lg bg-white p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-x-2">
                      <span className="font-mono font-medium text-[#4A5752] tabular-nums">
                        {task.ticketNumber}
                      </span>
                      <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                      <StatusText status={task.status} />
                      <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                      <PriorityText priority={task.priority} />
                    </div>
                    <SlaText issue={task} />
                  </div>

                  <div>
                    <h2 className="text-base font-semibold text-[#141C19] leading-snug">
                      {task.title}
                    </h2>
                    <p className="text-xs text-[#4A5752] mt-1 leading-relaxed">
                      {task.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E7B76] pt-1">
                    <span className="inline-flex items-center gap-1 font-medium text-[#141C19]">
                      <MapPin className="w-3.5 h-3.5 text-[#0F5C4D]" />
                      {task.wing}, {task.flat}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{task.locationDetail}</span>
                  </div>

                  {/* Mobile-sized Action Buttons (≥ 44px height) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#E2E8E5]">
                    {task.status === 'ASSIGNED' || task.status === 'REOPENED' || task.status === 'ESCALATED' ? (
                      <button
                        type="button"
                        onClick={() => onQuickStart(task.id)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors min-h-[44px]"
                      >
                        <Play className="w-4 h-4" />
                        Start work
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => onSelectIssue(task.id)}
                      className={`inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-medium rounded-md transition-colors min-h-[44px] ${
                        task.status === 'IN_PROGRESS'
                          ? 'sm:col-span-2 text-white bg-[#0F5C4D] hover:bg-[#0A463A]'
                          : 'text-[#141C19] bg-[#F6F8F7] border border-[#CBD5D0] hover:bg-[#EFF3F1]'
                      }`}
                    >
                      <Camera className="w-4 h-4" />
                      {task.status === 'IN_PROGRESS'
                        ? 'Upload proof & submit for verification'
                        : task.status === 'AWAITING_VERIFICATION'
                          ? 'View submitted proof'
                          : 'Open details & update'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Gate Security Visitor Pass Scanner */
        <div className="space-y-4">
          <div className="border border-[#E2E8E5] rounded-lg bg-white p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-md bg-[#E7F1EE] text-[#0F5C4D] shrink-0">
                <ScanLine className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-[#141C19]">
                  Verify visitor pass code
                </h2>
                <p className="text-xs text-[#6E7B76] mt-0.5">
                  Supporting module (simulated code lookup — no live camera scanning). Enter the pass code shown on the resident’s QR screen or select a sample pass below.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLookupPass(scanInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={scanInput}
                onChange={(e) => setScanInput(e.target.value)}
                placeholder="e.g. VP-7421"
                className="flex-1 px-3 py-2.5 text-sm font-mono uppercase border border-[#CBD5D0] rounded-md min-h-[44px]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md min-h-[44px] whitespace-nowrap"
              >
                Verify
              </button>
            </form>

            {scanError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded-md">
                {scanError}
              </p>
            )}

            {scanResult && (
              <div className="p-4 rounded-md bg-[#F6F8F7] border border-[#E2E8E5] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#6E7B76] font-mono tabular-nums">
                      {scanResult.passCode} · {scanResult.purpose}
                    </div>
                    <div className="text-base font-semibold text-[#141C19] mt-0.5">
                      {scanResult.visitorName}
                    </div>
                    <div className="text-xs text-[#4A5752]">
                      Visiting {scanResult.hostResidentName} · {scanResult.wing}, {scanResult.flat}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      scanResult.status === 'CHECKED_IN'
                        ? 'text-[#0F5C4D]'
                        : scanResult.status === 'ACTIVE' && !isVisitorPassExpired(scanResult.validUntil)
                          ? 'text-[#1D4ED8]'
                          : 'text-[#B91C1C]'
                    }`}
                  >
                    {scanResult.status === 'ACTIVE' && isVisitorPassExpired(scanResult.validUntil)
                      ? 'EXPIRED'
                      : scanResult.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-[#6E7B76] font-mono tabular-nums">
                  {scanResult.visitorPhone} · Valid until {formatDateTime(scanResult.validUntil)}
                </div>
                {scanResult.status === 'ACTIVE' && isVisitorPassExpired(scanResult.validUntil) && (
                  <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded">
                    This pass has expired. Ask the resident to generate a fresh QR pass before entry.
                  </p>
                )}
                {scanResult.status === 'REVOKED' && (
                  <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] px-3 py-2 rounded">
                    This pass was revoked by the resident. Do not permit entry.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {scanResult.status === 'ACTIVE' && !isVisitorPassExpired(scanResult.validUntil) && (
                    <button
                      type="button"
                      onClick={() => {
                        onVerifyPass(scanResult.id, activeStaff.name);
                        setScanResult({
                          ...scanResult,
                          status: 'CHECKED_IN',
                          checkedInAt: new Date().toISOString(),
                          verifiedBy: activeStaff.name,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md min-h-[44px]"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Approve & check in
                    </button>
                  )}
                  {scanResult.status === 'CHECKED_IN' && (
                    <button
                      type="button"
                      onClick={() => {
                        onCheckoutPass(scanResult.id);
                        setScanResult({
                          ...scanResult,
                          status: 'EXPIRED',
                          checkedOutAt: new Date().toISOString(),
                        });
                      }}
                      className="px-4 py-2.5 text-xs font-medium text-[#141C19] bg-white border border-[#CBD5D0] rounded-md min-h-[44px]"
                    >
                      Mark visitor exited
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <section className="border border-[#E2E8E5] rounded-lg bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E2E8E5]">
              <h3 className="text-xs font-semibold text-[#141C19]">
                Today’s visitor passes (tap to simulate QR scan)
              </h3>
            </div>
            <div className="divide-y divide-[#E2E8E5]">
              {visitorPasses.map((pass) => (
                <div
                  key={pass.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#141C19] truncate">
                      {pass.visitorName}
                    </div>
                    <div className="text-xs text-[#6E7B76]">
                      <span className="font-mono tabular-nums">{pass.passCode}</span> · {pass.flat} ·{' '}
                      {pass.purpose}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setScanInput(pass.passCode);
                      handleLookupPass(pass.passCode);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F5C4D] bg-[#E7F1EE] hover:bg-[#D5E7E2] rounded-md whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Simulate scan
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
