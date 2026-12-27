import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ALL_CATEGORIES,
  ALL_WINGS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  type IncomingSocietyMessage,
  type Incident,
  type IncidentStatus,
  type IncidentSuggestion,
  type Issue,
  type IssueCategory,
  type IssuePriority,
  type IssueStatus,
  type RecurringAlert,
  type WingName,
} from '../../types/domain';
import { OPERATIONS_STAFF } from '../../data/seedData';
import {
  computeInsights,
  detectRecurringIssues,
  formatDateTime,
  formatInr,
  formatShortDate,
  getSlaState,
} from '../../services/intelligence';
import type { RawChannelPayload } from '../../services/ingestionAdapter';
import { PriorityText, SlaText, StatusText } from '../ui/StatusDisplay';
import { IncidentsPanel } from './IncidentsPanel';
import { WhatsAppIntakeWorkspace } from '../intake/WhatsAppIntakeWorkspace';

export type CommitteeTab =
  | 'overview'
  | 'intake'
  | 'incidents'
  | 'issues'
  | 'escalations'
  | 'insights'
  | 'activity';

export function CommitteeWorkspace({
  activeTab,
  onTabChange,
  issues,
  incidents,
  incidentSuggestions,
  dismissedSuggestionCount = 0,
  intakeMessages,
  onSelectIssue,
  onQuickEscalate,
  onQuickAssign,
  onIngestMessages,
  onClearMessages,
  onApproveSuggestion,
  onDismissSuggestion,
  onRestoreDismissedSuggestions,
  onUpdateIncident,
  onPostIncidentUpdate,
}: {
  activeTab: CommitteeTab;
  onTabChange: (tab: CommitteeTab) => void;
  issues: Issue[];
  incidents: Incident[];
  incidentSuggestions: IncidentSuggestion[];
  dismissedSuggestionCount?: number;
  intakeMessages: IncomingSocietyMessage[];
  onSelectIssue: (id: string) => void;
  onQuickEscalate: (issueId: string) => void;
  onQuickAssign: (issueId: string, staffId: string) => void;
  onIngestMessages: (payloads: RawChannelPayload[]) => void;
  onClearMessages: () => void;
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
  onRestoreDismissedSuggestions: () => void;
  onUpdateIncident: (
    incidentId: string,
    updates: { status?: IncidentStatus; assignedToId?: string }
  ) => void;
  onPostIncidentUpdate: (incidentId: string, body: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [wingFilter, setWingFilter] = useState<WingName | 'ALL'>('ALL');
  const [catFilter, setCatFilter] = useState<IssueCategory | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<IssuePriority | 'ALL' | 'HIGH_CRITICAL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<IssueStatus | 'ALL' | 'OVERDUE' | 'OPEN'>('ALL');
  const [activityRoleFilter, setActivityRoleFilter] = useState<'all' | 'resident' | 'committee' | 'operations'>('all');
  const [expandedRecurringId, setExpandedRecurringId] = useState<string | null>(null);

  const insights = useMemo(() => computeInsights(issues), [issues]);
  const recurringAlerts = useMemo(() => detectRecurringIssues(issues), [issues]);

  const filteredIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return issues
      .filter((i) => {
        if (wingFilter !== 'ALL' && i.wing !== wingFilter) return false;
        if (catFilter !== 'ALL' && i.category !== catFilter) return false;
        if (priorityFilter === 'HIGH_CRITICAL' && i.priority !== 'HIGH' && i.priority !== 'CRITICAL')
          return false;
        if (priorityFilter !== 'ALL' && priorityFilter !== 'HIGH_CRITICAL' && i.priority !== priorityFilter)
          return false;
        if (statusFilter === 'OVERDUE' && getSlaState(i) !== 'overdue') return false;
        if (statusFilter === 'OPEN' && i.status === 'VERIFIED_CLOSED') return false;
        if (
          statusFilter !== 'ALL' &&
          statusFilter !== 'OVERDUE' &&
          statusFilter !== 'OPEN' &&
          i.status !== statusFilter
        )
          return false;
        if (
          q &&
          !(
            i.title.toLowerCase().includes(q) ||
            i.ticketNumber.toLowerCase().includes(q) ||
            i.reporterName.toLowerCase().includes(q) ||
            i.flat.toLowerCase().includes(q) ||
            (i.incidentId || '').toLowerCase().includes(q) ||
            (i.assignedToName || '').toLowerCase().includes(q)
          )
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [issues, search, wingFilter, catFilter, priorityFilter, statusFilter]);

  const prioritizedAttentionIssues = useMemo(() => {
    const pRank: Record<IssuePriority, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
    return issues
      .filter(
        (i) =>
          i.status === 'ESCALATED' ||
          i.status === 'REOPENED' ||
          i.status === 'REPORTED' ||
          getSlaState(i) === 'overdue'
      )
      .sort((a, b) => {
        const aOverdue = getSlaState(a) === 'overdue' ? 1 : 0;
        const bOverdue = getSlaState(b) === 'overdue' ? 1 : 0;
        const aEsc = a.status === 'ESCALATED' || a.status === 'REOPENED' ? 1 : 0;
        const bEsc = b.status === 'ESCALATED' || b.status === 'REOPENED' ? 1 : 0;
        return (
          bEsc - aEsc ||
          bOverdue - aOverdue ||
          pRank[b.priority] - pRank[a.priority] ||
          new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime()
        );
      })
      .slice(0, 7);
  }, [issues]);

  const escalationBuckets = useMemo(() => {
    const overdueOrEscalated = issues.filter(
      (i) => i.status === 'ESCALATED' || getSlaState(i) === 'overdue'
    );
    const overdueIds = new Set(overdueOrEscalated.map((i) => i.id));
    const reopened = issues.filter(
      (i) =>
        !overdueIds.has(i.id) &&
        (i.status === 'REOPENED' || (i.reopenCount > 0 && i.status !== 'VERIFIED_CLOSED'))
    );
    const dueSoon = issues.filter(
      (i) =>
        !overdueIds.has(i.id) &&
        getSlaState(i) === 'due_soon' &&
        i.status !== 'ESCALATED' &&
        i.status !== 'REOPENED'
    );
    return { overdueOrEscalated, reopened, dueSoon };
  }, [issues]);

  const consolidatedActivity = useMemo(() => {
    const rows = issues.flatMap((issue) =>
      issue.activities.map((act) => ({
        ...act,
        issueId: issue.id,
        ticketNumber: issue.ticketNumber,
        issueTitle: issue.title,
        wing: issue.wing,
        flat: issue.flat,
      }))
    );
    return rows
      .filter((r) => activityRoleFilter === 'all' || r.actorRole === activityRoleFilter)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 40);
  }, [issues, activityRoleFilter]);

  const openRecurringFilter = (alert: RecurringAlert) => {
    setWingFilter(alert.wing);
    setCatFilter(alert.category);
    setStatusFilter('ALL');
    onTabChange('issues');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      {activeTab !== 'intake' && (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#E2E8E5]">
          <div>
            <p className="text-xs text-[#6E7B76] mb-1">
              SocietySignal · Silver Oak Residency · Powai, Mumbai
            </p>
            <h1 className="text-2xl font-semibold text-[#141C19] tracking-tight">
              {activeTab === 'overview'
                ? 'Operations command'
                : activeTab === 'incidents'
                  ? 'Incidents & approval queue'
                  : activeTab === 'issues'
                    ? 'All society issues'
                    : activeTab === 'escalations'
                      ? 'Escalation queue'
                      : activeTab === 'insights'
                        ? 'Society insights & accountability'
                        : 'Consolidated activity timeline'}
            </h1>
          </div>
          <div className="text-xs text-[#6E7B76] flex items-center gap-3 tabular-nums">
            <span>
              Pending verification:{' '}
              <strong className="font-mono text-[#B45309]">
                {insights.awaitingVerification}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Open:{' '}
              <strong className="font-mono text-[#141C19]">
                {insights.openIssuesCount}
              </strong>
            </span>
          </div>
        </div>
      )}

      {/* WHATSAPP INTAKE SIMULATOR TAB */}
      {activeTab === 'intake' && (
        <WhatsAppIntakeWorkspace
          messages={intakeMessages}
          issues={issues}
          incidentSuggestions={incidentSuggestions}
          onIngestMessages={onIngestMessages}
          onClearMessages={onClearMessages}
          onSelectIssue={onSelectIssue}
          onGoToIncidents={() => onTabChange('incidents')}
        />
      )}

      {/* INCIDENTS & APPROVAL QUEUE TAB */}
      {activeTab === 'incidents' && (
        <IncidentsPanel
          suggestions={incidentSuggestions}
          dismissedCount={dismissedSuggestionCount}
          incidents={incidents}
          issues={issues}
          onApproveSuggestion={onApproveSuggestion}
          onDismissSuggestion={onDismissSuggestion}
          onRestoreDismissed={onRestoreDismissedSuggestions}
          onUpdateIncident={onUpdateIncident}
          onPostIncidentUpdate={onPostIncidentUpdate}
          onSelectIssue={onSelectIssue}
          onGoToIntake={() => onTabChange('intake')}
        />
      )}

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* SocietySignal Intake & Incident Summary Bar */}
          <div className="p-4 sm:p-5 rounded-lg bg-[#E7F1EE] border border-[#C6DFD7] flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#0F5C4D]">
                SocietySignal · Fragmented message intelligence
              </div>
              <p className="text-xs text-[#2B4640]">
                {incidentSuggestions.length > 0
                  ? `${incidentSuggestions.length} suggested incident group${incidentSuggestions.length === 1 ? '' : 's'} awaiting committee approval · ${incidents.length} approved incident${incidents.length === 1 ? '' : 's'} · ${intakeMessages.length} simulated WhatsApp message${intakeMessages.length === 1 ? '' : 's'} ingested.`
                  : `${incidents.length} approved incident${incidents.length === 1 ? '' : 's'} active · ${intakeMessages.length} simulated WhatsApp messages ingested.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onTabChange('intake')}
                className="px-3.5 py-2 text-xs font-medium text-[#0F5C4D] bg-white border border-[#C6DFD7] hover:bg-[#F6F8F7] rounded-md whitespace-nowrap"
              >
                WhatsApp Intake Simulator
              </button>
              <button
                type="button"
                onClick={() => onTabChange('incidents')}
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md whitespace-nowrap"
              >
                Review incidents ({incidentSuggestions.length})
              </button>
            </div>
          </div>
          {/* Actionable KPI Strip (single elevation) */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 border border-[#E2E8E5] rounded-lg bg-white divide-y xl:divide-y-0 md:divide-x divide-[#E2E8E5]">
            <button
              type="button"
              onClick={() => {
                setStatusFilter('OPEN');
                setPriorityFilter('ALL');
                setWingFilter('ALL');
                setCatFilter('ALL');
                onTabChange('issues');
              }}
              className="p-4 text-left hover:bg-[#F6F8F7] transition-colors"
            >
              <div className="text-xs text-[#6E7B76]">Open complaints</div>
              <div className="text-2xl font-display font-semibold text-[#141C19] mt-1 tabular-nums">
                {insights.openIssuesCount}
              </div>
              <div className="text-[11px] text-[#6E7B76] mt-0.5">
                {insights.awaitingAssignment} awaiting triage
              </div>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('escalations')}
              className="p-4 text-left hover:bg-[#F6F8F7] transition-colors"
            >
              <div className="text-xs text-[#6E7B76]">Overdue</div>
              <div
                className={`text-2xl font-display font-semibold mt-1 tabular-nums ${
                  insights.overdueCount > 0 ? 'text-[#B91C1C]' : 'text-[#141C19]'
                }`}
              >
                {insights.overdueCount}
              </div>
              <div className="text-[11px] text-[#6E7B76] mt-0.5">
                {insights.escalatedCount} escalated
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('OPEN');
                setPriorityFilter('HIGH_CRITICAL');
                setWingFilter('ALL');
                setCatFilter('ALL');
                onTabChange('issues');
              }}
              className="p-4 text-left hover:bg-[#F6F8F7] transition-colors"
            >
              <div className="text-xs text-[#6E7B76]">High priority</div>
              <div
                className={`text-2xl font-display font-semibold mt-1 tabular-nums ${
                  insights.highPriorityOpenCount > 0 ? 'text-[#B45309]' : 'text-[#141C19]'
                }`}
              >
                {insights.highPriorityOpenCount}
              </div>
              <div className="text-[11px] text-[#6E7B76] mt-0.5">High & critical open</div>
            </button>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('AWAITING_VERIFICATION');
                setPriorityFilter('ALL');
                onTabChange('issues');
              }}
              className="p-4 text-left hover:bg-[#F6F8F7] transition-colors"
            >
              <div className="text-xs text-[#6E7B76]">Pending verify</div>
              <div
                className={`text-2xl font-display font-semibold mt-1 tabular-nums ${
                  insights.awaitingVerification > 0 ? 'text-[#B45309]' : 'text-[#0F5C4D]'
                }`}
              >
                {insights.awaitingVerification}
              </div>
              <div className="text-[11px] text-[#6E7B76] mt-0.5">
                {insights.verifiedClosedCount} verified closed
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                const el = document.getElementById('recurring-issues-section');
                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="p-4 text-left hover:bg-[#F6F8F7] transition-colors"
            >
              <div className="text-xs text-[#6E7B76]">Recurring issues</div>
              <div className="text-2xl font-display font-semibold text-[#141C19] mt-1 tabular-nums">
                {recurringAlerts.length}
              </div>
              <div className="text-[11px] text-[#6E7B76] mt-0.5">
                Same location clusters
              </div>
            </button>
            <div className="p-4">
              <div className="text-xs text-[#6E7B76]">Avg resolution</div>
              <div className="text-2xl font-display font-semibold text-[#141C19] mt-1 tabular-nums">
                {insights.closedSampleCount > 0 ? `${insights.avgResolutionHours}h` : '—'}
              </div>
              <div className="text-[11px] text-[#6E7B76] mt-0.5">
                {insights.closedSampleCount > 0
                  ? `Across ${insights.closedSampleCount} completed`
                  : 'No completed data yet'}
              </div>
            </div>
          </div>

          {/* Core Differentiator Split: Admin Closure vs Resident Verification + Recurring Alerts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Admin vs Resident Verification Accountability Panel */}
            <section className="lg:col-span-7 border border-[#E2E8E5] rounded-lg bg-white p-5 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[#141C19]">
                    Verified Resolution Loop breakdown
                  </h2>
                  <p className="text-xs text-[#6E7B76] mt-0.5">
                    Administrative completion is tracked separately from resident-confirmed closure.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onTabChange('insights')}
                  className="text-xs font-medium text-[#0F5C4D] hover:underline whitespace-nowrap shrink-0"
                >
                  Full insights
                </button>
              </div>

              <div className="space-y-4">
                {[
                  {
                    label: 'Reported & triaged (awaiting staff)',
                    count: insights.awaitingAssignment,
                    pct: Math.round((insights.awaitingAssignment / Math.max(1, insights.totalIssues)) * 100),
                    bar: 'bg-[#6E7B76]',
                  },
                  {
                    label: 'Assigned & active field work',
                    count: insights.inProgressCount,
                    pct: Math.round((insights.inProgressCount / Math.max(1, insights.totalIssues)) * 100),
                    bar: 'bg-[#1D4ED8]',
                  },
                  {
                    label: 'Admin-completed (awaiting resident confirmation)',
                    count: insights.awaitingVerification,
                    pct: Math.round((insights.awaitingVerification / Math.max(1, insights.totalIssues)) * 100),
                    bar: 'bg-[#D97706]',
                  },
                  {
                    label: 'Verified closed by residents',
                    count: insights.verifiedClosedCount,
                    pct: Math.round((insights.verifiedClosedCount / Math.max(1, insights.totalIssues)) * 100),
                    bar: 'bg-[#0F5C4D]',
                  },
                  {
                    label: 'Reopened or escalated exceptions',
                    count: issues.filter((i) => i.status === 'REOPENED' || i.status === 'ESCALATED').length,
                    pct: Math.round(
                      (issues.filter((i) => i.status === 'REOPENED' || i.status === 'ESCALATED').length /
                        Math.max(1, insights.totalIssues)) *
                        100
                    ),
                    bar: 'bg-[#B91C1C]',
                  },
                ].map((row) => (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-3">
                      <span className="text-[#141C19]">{row.label}</span>
                      <span className="font-mono tabular-nums text-[#4A5752] shrink-0">
                        {row.count} ({row.pct}%)
                      </span>
                    </div>
                    <div className="h-2 bg-[#EFF3F1] rounded-sm overflow-hidden">
                      <div
                        className={`h-full rounded-sm ${row.bar} transition-all duration-300`}
                        style={{ width: `${Math.max(row.count > 0 ? 4 : 0, row.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#E2E8E5] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A5752]">
                <span>
                  Closure gap:{' '}
                  <strong className="font-mono tabular-nums text-[#B45309]">
                    {insights.awaitingVerification} tickets
                  </strong>{' '}
                  marked done by staff but not yet confirmed by residents.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('AWAITING_VERIFICATION');
                    onTabChange('issues');
                  }}
                  className="text-[#0F5C4D] font-medium hover:underline"
                >
                  Inspect list
                </button>
              </div>
            </section>

            {/* Recurring Issue Detection Panel */}
            <section
              id="recurring-issues-section"
              className="lg:col-span-5 border border-[#E2E8E5] rounded-lg bg-white p-5 space-y-4"
            >
              <div>
                <h2 className="text-base font-semibold text-[#141C19]">
                  Recurring issue alerts
                </h2>
                <p className="text-xs text-[#6E7B76] mt-0.5">
                  Repeated complaints at the same location zone with previous resolution history.
                </p>
              </div>

              {recurringAlerts.length === 0 ? (
                <p className="text-xs text-[#6E7B76] py-6 text-center">
                  No recurring issue clusters detected.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E8E5]">
                  {recurringAlerts.slice(0, 4).map((alert) => {
                    const isOpen = expandedRecurringId === alert.id;
                    return (
                      <div key={alert.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#141C19]">
                              {alert.zoneLabel}
                            </div>
                            <div className="text-[11px] text-[#6E7B76]">
                              {alert.category} · {alert.openCount} open · {alert.closedCount} verified closed
                              {alert.reopenedCount > 0 ? ` · ${alert.reopenedCount} reopened` : ''}
                            </div>
                          </div>
                          <span
                            className={`text-[11px] font-medium whitespace-nowrap tabular-nums shrink-0 ${
                              alert.severity === 'HIGH' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                            }`}
                          >
                            {alert.count} reports
                          </span>
                        </div>
                        <p className="text-xs text-[#4A5752] leading-relaxed">
                          {alert.recommendation}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRecurringId(isOpen ? null : alert.id)
                            }
                            className="font-medium text-[#141C19] hover:underline"
                          >
                            {isOpen ? 'Hide resolution history' : `View history (${alert.history.length})`}
                          </button>
                          <button
                            type="button"
                            onClick={() => openRecurringFilter(alert)}
                            className="inline-flex items-center gap-1 font-medium text-[#0F5C4D] hover:underline"
                          >
                            Filter ledger
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>

                        {isOpen && (
                          <div className="mt-2 p-3 rounded-md bg-[#F6F8F7] border border-[#E2E8E5] space-y-2">
                            {alert.history.map((h) => (
                              <button
                                key={h.id}
                                type="button"
                                onClick={() => onSelectIssue(h.id)}
                                className="w-full text-left text-[11px] pb-2 last:pb-0 border-b last:border-b-0 border-[#E2E8E5] hover:opacity-80 space-y-0.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-medium text-[#141C19] truncate">
                                    <span className="font-mono text-[#6E7B76]">{h.ticketNumber}</span> · {h.flat}
                                  </span>
                                  <StatusText status={h.status} />
                                </div>
                                <div className="text-[#4A5752] truncate">{h.title}</div>
                                {h.resolutionNote && (
                                  <div className="text-[#6E7B76] truncate">
                                    {h.rating ? `Rated ${h.rating}/5 · ` : ''}“{h.resolutionNote}”
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Priority Attention Queue */}
          <section className="border border-[#E2E8E5] rounded-lg bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8E5] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#141C19]">Needs committee attention</h2>
                <p className="text-xs text-[#6E7B76]">
                  Escalated, reopened, unassigned, or overdue tickets requiring follow-up.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTabChange('escalations')}
                className="text-xs font-medium text-[#0F5C4D] hover:underline whitespace-nowrap shrink-0"
              >
                Open escalation queue
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8E5] bg-[#F6F8F7] text-[11px] font-medium text-[#6E7B76]">
                    <th className="py-2.5 px-4">Ticket</th>
                    <th className="py-2.5 px-4">Issue</th>
                    <th className="py-2.5 px-4">Priority</th>
                    <th className="py-2.5 px-4">Wing / Flat</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Assigned</th>
                    <th className="py-2.5 px-4 text-right">Target SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E5] text-xs">
                  {prioritizedAttentionIssues.map((issue) => (
                    <tr
                      key={issue.id}
                      onClick={() => onSelectIssue(issue.id)}
                      className="hover:bg-[#F6F8F7] cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 font-mono tabular-nums text-[#4A5752] whitespace-nowrap">
                        {issue.ticketNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#141C19] max-w-xs truncate">
                        {issue.title}
                      </td>
                      <td className="py-3 px-4">
                        <PriorityText priority={issue.priority} />
                      </td>
                      <td className="py-3 px-4 text-[#4A5752] whitespace-nowrap">
                        {issue.wing}, {issue.flat}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={issue.status} />
                      </td>
                      <td
                        className="py-3 px-4 whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Assign staff for ${issue.ticketNumber}`}
                          value={issue.assignedToId || ''}
                          onChange={(e) => onQuickAssign(issue.id, e.target.value)}
                          className="px-2 py-1 text-xs bg-white border border-[#E2E8E5] rounded text-[#141C19]"
                        >
                          <option value="">Unassigned</option>
                          {OPERATIONS_STAFF.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <SlaText issue={issue} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ALL ISSUES LEDGER */}
      {activeTab === 'issues' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#6E7B76] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket #, title, flat, resident, assignee..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-[#E2E8E5] rounded-md text-[#141C19]"
              />
            </div>
            <select
              value={wingFilter}
              onChange={(e) => setWingFilter(e.target.value as typeof wingFilter)}
              className="px-3 py-2 text-xs bg-white border border-[#E2E8E5] rounded-md text-[#141C19]"
              aria-label="Filter by wing"
            >
              <option value="ALL">All wings</option>
              {ALL_WINGS.map((w) => (
                <option key={w} value={w}>{w}</option>
              ))}
            </select>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as typeof catFilter)}
              className="px-3 py-2 text-xs bg-white border border-[#E2E8E5] rounded-md text-[#141C19]"
              aria-label="Filter by category"
            >
              <option value="ALL">All categories</option>
              {ALL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as typeof priorityFilter)}
              className="px-3 py-2 text-xs bg-white border border-[#E2E8E5] rounded-md text-[#141C19]"
              aria-label="Filter by priority"
            >
              <option value="ALL">All priorities</option>
              <option value="HIGH_CRITICAL">High & Critical</option>
              {(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as IssuePriority[]).map((p) => (
                <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-2 text-xs bg-white border border-[#E2E8E5] rounded-md text-[#141C19]"
              aria-label="Filter by status"
            >
              <option value="ALL">All statuses</option>
              <option value="OPEN">Open / unresolved</option>
              <option value="OVERDUE">Overdue only</option>
              {(Object.keys(STATUS_LABELS) as IssueStatus[]).map((st) => (
                <option key={st} value={st}>{STATUS_LABELS[st]}</option>
              ))}
            </select>
            {(wingFilter !== 'ALL' || catFilter !== 'ALL' || priorityFilter !== 'ALL' || statusFilter !== 'ALL' || search) && (
              <button
                type="button"
                onClick={() => {
                  setWingFilter('ALL');
                  setCatFilter('ALL');
                  setPriorityFilter('ALL');
                  setStatusFilter('ALL');
                  setSearch('');
                }}
                className="text-xs font-medium text-[#0F5C4D] hover:underline px-2"
              >
                Clear
              </button>
            )}
          </div>

          <div className="border border-[#E2E8E5] rounded-lg bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8E5] bg-[#F6F8F7] text-[11px] font-medium text-[#6E7B76]">
                    <th className="py-2.5 px-4">Ticket</th>
                    <th className="py-2.5 px-4">Issue & Reporter</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">Priority</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Assignee</th>
                    <th className="py-2.5 px-4 text-right">Est. INR</th>
                    <th className="py-2.5 px-4 text-right">SLA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E5] text-xs">
                  {filteredIssues.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-[#6E7B76]">
                        No issues match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredIssues.map((issue) => (
                      <tr
                        key={issue.id}
                        onClick={() => onSelectIssue(issue.id)}
                        className="hover:bg-[#F6F8F7] cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-[#4A5752] whitespace-nowrap">
                          {issue.ticketNumber}
                        </td>
                        <td className="py-3 px-4 max-w-sm">
                          <div className="font-medium text-[#141C19] truncate">{issue.title}</div>
                          <div className="text-[11px] text-[#6E7B76] mt-0.5">
                            {issue.wing}, {issue.flat} · {issue.reporterName}
                            {issue.sourceChannel === 'whatsapp_sim' ? ' · WhatsApp sim' : ''}
                            {issue.incidentId ? ` · ${issue.incidentId}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#4A5752] whitespace-nowrap">
                          {issue.category}
                        </td>
                        <td className="py-3 px-4">
                          <PriorityText priority={issue.priority} />
                        </td>
                        <td className="py-3 px-4">
                          <StatusText status={issue.status} />
                        </td>
                        <td className="py-3 px-4 text-[#4A5752] whitespace-nowrap">
                          {issue.assignedToName || 'Unassigned'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#6E7B76] whitespace-nowrap">
                          {formatInr(issue.estimatedCostInr)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <SlaText issue={issue} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 border-t border-[#E2E8E5] bg-[#F6F8F7] text-[11px] text-[#6E7B76] tabular-nums">
              Showing {filteredIssues.length} of {issues.length} society issues. Click any row to triage, assign, or inspect the activity timeline.
            </div>
          </div>
        </div>
      )}

      {/* ESCALATION QUEUE */}
      {activeTab === 'escalations' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#E2E8E5] rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8E5]">
            <div className="p-4">
              <div className="text-xs text-[#6E7B76] inline-flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-[#B91C1C]" />
                Overdue or escalated
              </div>
              <div className="text-2xl font-display font-semibold text-[#B91C1C] mt-1 tabular-nums">
                {escalationBuckets.overdueOrEscalated.length}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-[#6E7B76] inline-flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5 text-[#991B1B]" />
                Reopened by residents
              </div>
              <div className="text-2xl font-display font-semibold text-[#141C19] mt-1 tabular-nums">
                {escalationBuckets.reopened.length}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-[#6E7B76] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#B45309]" />
                Approaching deadline (48h)
              </div>
              <div className="text-2xl font-display font-semibold text-[#B45309] mt-1 tabular-nums">
                {escalationBuckets.dueSoon.length}
              </div>
            </div>
          </div>

          {[
            {
              title: 'Overdue & escalated complaints',
              description: 'Past target resolution date or formally escalated for vendor/committee intervention.',
              items: escalationBuckets.overdueOrEscalated,
              allowEscalateButton: true,
            },
            {
              title: 'Reopened closures',
              description: 'Residents rejected previous completion — needs root-cause fix and fresh proof.',
              items: escalationBuckets.reopened,
              allowEscalateButton: true,
            },
            {
              title: 'Approaching target resolution (next 48 hours)',
              description: 'Proactively follow up before these breach SLA.',
              items: escalationBuckets.dueSoon,
              allowEscalateButton: false,
            },
          ].map((group) => (
            <section key={group.title} className="border border-[#E2E8E5] rounded-lg bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#E2E8E5]">
                <h2 className="text-sm font-semibold text-[#141C19]">
                  {group.title} ({group.items.length})
                </h2>
                <p className="text-xs text-[#6E7B76] mt-0.5">{group.description}</p>
              </div>
              {group.items.length === 0 ? (
                <div className="px-5 py-6 text-xs text-[#6E7B76] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  Queue clear in this category.
                </div>
              ) : (
                <div className="divide-y divide-[#E2E8E5]">
                  {group.items.map((issue) => (
                    <div
                      key={issue.id}
                      className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 text-xs">
                          <span className="font-mono text-[#6E7B76] tabular-nums">
                            {issue.ticketNumber}
                          </span>
                          <StatusText status={issue.status} />
                          <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                          <PriorityText priority={issue.priority} />
                          <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                          <SlaText issue={issue} />
                          {issue.reopenCount > 0 && (
                            <>
                              <span aria-hidden="true" className="text-[#CBD5D0]">·</span>
                              <span className="text-[#B91C1C] font-medium">
                                Reopened {issue.reopenCount}x
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-sm font-medium text-[#141C19]">{issue.title}</div>
                        <div className="text-xs text-[#6E7B76]">
                          {issue.wing}, {issue.flat} · {issue.category} · Target{' '}
                          {formatShortDate(issue.targetDate)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          aria-label={`Assign staff for ${issue.ticketNumber}`}
                          value={issue.assignedToId || ''}
                          onChange={(e) => onQuickAssign(issue.id, e.target.value)}
                          className="px-2.5 py-1.5 text-xs bg-white border border-[#CBD5D0] rounded-md text-[#141C19]"
                        >
                          <option value="">Unassigned</option>
                          {OPERATIONS_STAFF.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        {group.allowEscalateButton && issue.status !== 'ESCALATED' && (
                          <button
                            type="button"
                            onClick={() => onQuickEscalate(issue.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] hover:bg-[#FEE2E2] rounded-md whitespace-nowrap"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Escalate
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectIssue(issue.id)}
                          className="px-3 py-1.5 text-xs font-medium text-[#141C19] bg-white border border-[#CBD5D0] hover:bg-[#F6F8F7] rounded-md whitespace-nowrap"
                        >
                          Manage ticket
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* INSIGHTS & ACCOUNTABILITY TAB */}
      {activeTab === 'insights' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Most Reported Categories Chart */}
            <section className="border border-[#E2E8E5] rounded-lg bg-white p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#141C19]">
                  Most reported categories
                </h2>
                <p className="text-xs text-[#6E7B76]">
                  Total volume across Silver Oak Residency (open + verified).
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={insights.categoryBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 20, bottom: 4, left: 10 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#6E7B76' }} allowDecimals={false} />
                    <YAxis
                      type="category"
                      dataKey="category"
                      width={110}
                      tick={{ fontSize: 11, fill: '#141C19' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8E5',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Total tickets" fill="#0F5C4D" radius={[0, 3, 3, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Resolution Status Distribution */}
            <section className="border border-[#E2E8E5] rounded-lg bg-white p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#141C19]">
                  Loop stage distribution
                </h2>
                <p className="text-xs text-[#6E7B76]">
                  Comparing pending verification vs verified closed tickets.
                </p>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={insights.statusBreakdown}
                    margin={{ top: 10, right: 16, bottom: 16, left: -12 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E5" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#4A5752' }}
                      interval={0}
                      angle={-10}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#6E7B76' }} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E2E8E5',
                        borderRadius: '6px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Issues" radius={[3, 3, 0, 0]} barSize={32}>
                      {insights.statusBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Staff Accountability Table */}
          <section className="border border-[#E2E8E5] rounded-lg bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E2E8E5]">
              <h2 className="text-base font-semibold text-[#141C19]">
                Operations accountability & turnaround
              </h2>
              <p className="text-xs text-[#6E7B76]">
                Workload, resident-verified closures, reopened count, and estimated INR spend per staff member.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8E5] bg-[#F6F8F7] text-[11px] font-medium text-[#6E7B76]">
                    <th className="py-2.5 px-4">Staff member</th>
                    <th className="py-2.5 px-4">Department</th>
                    <th className="py-2.5 px-4 text-right">Active</th>
                    <th className="py-2.5 px-4 text-right">Awaiting verify</th>
                    <th className="py-2.5 px-4 text-right">Verified closed</th>
                    <th className="py-2.5 px-4 text-right">Overdue</th>
                    <th className="py-2.5 px-4 text-right">Reopened</th>
                    <th className="py-2.5 px-4 text-right">Avg hours</th>
                    <th className="py-2.5 px-4 text-right">Est. budget</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E5] text-xs">
                  {insights.staffMetrics.map((m) => (
                    <tr key={m.staffId} className="hover:bg-[#F6F8F7]">
                      <td className="py-3 px-4 font-medium text-[#141C19] whitespace-nowrap">
                        {m.name}
                      </td>
                      <td className="py-3 px-4 text-[#4A5752] whitespace-nowrap">
                        {m.department}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{m.assignedCount}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#B45309]">
                        {m.awaitingVerificationCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F5C4D] font-medium">
                        {m.verifiedClosedCount}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          m.overdueCount > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#6E7B76]'
                        }`}
                      >
                        {m.overdueCount}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums ${
                          m.reopenedCount > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#6E7B76]'
                        }`}
                      >
                        {m.reopenedCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#4A5752]">
                        {m.avgResolutionHours > 0 ? `${m.avgResolutionHours}h` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-[#141C19]">
                        {formatInr(m.totalEstimatedInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Secondary Committee Budget Visibility */}
          <section className="border border-[#E2E8E5] rounded-lg bg-[#F6F8F7] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-[#141C19]">
                Budget visibility (secondary committee view)
              </h2>
              <p className="text-xs text-[#6E7B76]">
                Total estimated repair cost across logged tickets helps committee planning without overshadowing complaint resolution and resident verification.
              </p>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] text-[#6E7B76]">Total estimated spend</div>
              <div className="text-xl font-mono font-semibold text-[#141C19] tabular-nums">
                {formatInr(insights.totalEstimatedSpendInr)}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* CONSOLIDATED ACTIVITY LOG */}
      {activeTab === 'activity' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF3F1] border border-[#E2E8E5] rounded-md w-fit">
            {[
              { key: 'all', label: 'All roles' },
              { key: 'resident', label: 'Residents' },
              { key: 'committee', label: 'Committee' },
              { key: 'operations', label: 'Operations' },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActivityRoleFilter(item.key as typeof activityRoleFilter)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  activityRoleFilter === item.key
                    ? 'bg-white text-[#141C19] shadow-sm'
                    : 'text-[#4A5752] hover:text-[#141C19]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="border border-[#E2E8E5] rounded-lg bg-white divide-y divide-[#E2E8E5]">
            {consolidatedActivity.map((act) => (
              <button
                key={`${act.issueId}-${act.id}`}
                type="button"
                onClick={() => onSelectIssue(act.issueId)}
                className="w-full text-left px-5 py-3.5 hover:bg-[#F6F8F7] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-medium text-[#141C19]">
                    {act.action}{' '}
                    <span className="font-mono text-[#6E7B76] font-normal">
                      · {act.ticketNumber}
                    </span>
                  </div>
                  <div className="text-xs text-[#6E7B76] truncate">
                    {act.actorName} (<span className="capitalize">{act.actorRole}</span>) ·{' '}
                    {act.wing}, {act.flat} · {act.issueTitle}
                  </div>
                  {act.note && <div className="text-xs text-[#4A5752]">{act.note}</div>}
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#6E7B76] whitespace-nowrap shrink-0">
                  {formatDateTime(act.timestamp)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
