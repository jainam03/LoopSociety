import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';
import heroImage from '../../assets/images/hero_indian_residency_1798364584585.jpg';
import courtyardImage from '../../assets/images/society_courtyard_detail_1798364584692.jpg';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  type Issue,
  type UserRole,
} from '../../types/domain';
import { SOCIETY_INFO } from '../../data/seedData';
import { computeInsights, formatShortDate } from '../../services/intelligence';
import type { CommitteeTab } from '../committee/CommitteeWorkspace';
import { SurveyInsightsSection } from './SurveyInsightsSection';

interface LandingPageProps {
  issues: Issue[];
  onEnterWorkspace: (
    role: UserRole,
    options?: { committeeTab?: CommitteeTab; issueId?: string }
  ) => void;
}

const LOOP_STEPS = [
  {
    num: '01',
    title: 'Report',
    body: 'Resident logs a structured ticket or sends an informal message via simulated WhatsApp intake.',
  },
  {
    num: '02',
    title: 'Triage',
    body: 'Committee sets priority, checks SLA target, and reviews duplicate or same-zone alerts.',
  },
  {
    num: '03',
    title: 'Assign',
    body: 'Clear ownership goes to a named plumber, electrician, technician, or security supervisor.',
  },
  {
    num: '04',
    title: 'Work & proof',
    body: 'Assigned staff updates progress and attaches completion photos and notes from the site.',
  },
  {
    num: '05',
    title: 'Resident verifies',
    body: 'Ticket enters awaiting verification. Administrative completion alone never closes it.',
  },
  {
    num: '06',
    title: 'Verified closed',
    body: 'Resident confirms the fix with feedback—or reopens it straight into the escalation queue.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  issues,
  onEnterWorkspace,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [detailImgFailed, setDetailImgFailed] = useState(false);

  const insights = useMemo(() => computeInsights(issues), [issues]);

  const sampleVerifyIssue = useMemo(
    () =>
      issues.find((i) => i.ticketNumber === 'LS-1042') ||
      issues.find((i) => i.status === 'AWAITING_VERIFICATION') ||
      issues[0],
    [issues]
  );

  return (
    <div className="min-h-screen bg-[#F6F8F7] text-[#141C19] flex flex-col">
      {/* Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#F6F8F7]/95 backdrop-blur-sm border-b border-[#E2E8E5]">
        <div className="max-w-[1200px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#141C19] whitespace-nowrap shrink-0"
          >
            LoopSociety
          </a>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4A5752]"
          >
            <a
              href="#workflow"
              className="hover:text-[#141C19] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#capabilities"
              className="hover:text-[#141C19] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workspaces"
              className="hover:text-[#141C19] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Workspaces
            </a>
            <a
              href="#research"
              className="hover:text-[#141C19] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Research
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onEnterWorkspace('committee')}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Open demo
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-[1200px] mx-auto px-5 sm:px-8 pt-10 pb-12 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium text-[#0F5C4D] tracking-normal mb-4">
                For Indian residential housing societies
              </p>
              <h1
                className="font-display font-bold tracking-tight text-[#141C19] leading-[1.06]"
                style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.6rem)' }}
              >
                Every complaint closed only when residents confirm.
              </h1>
              <p className="mt-5 text-[15px] sm:text-base text-[#4A5752] leading-relaxed max-w-[54ch]">
                LoopSociety replaces lost WhatsApp threads and silent ticket closures with a single accountability trail—from reporting an issue to verified resolution.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('committee')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#0F5C4D] hover:bg-[#0A463A] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Open interactive demo
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onEnterWorkspace('committee', { committeeTab: 'intake' })
                  }
                  className="text-sm font-medium text-[#141C19] hover:text-[#0F5C4D] underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Try WhatsApp intake
                </button>
              </div>

              <div className="mt-8 pt-6 border-t border-[#E2E8E5] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E7B76]">
                <span>{SOCIETY_INFO.name} sample</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{issues.length} seeded tickets</span>
                <span aria-hidden="true">·</span>
                <span>Local browser storage</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[260px] sm:min-h-[340px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#E2E8E5] bg-[#EFF3F1]">
                {heroImgFailed ? (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-8 text-center bg-gradient-to-br from-[#EFF3F1] to-[#E2E8E5]">
                    <Building2 className="w-10 h-10 text-[#0F5C4D]" />
                    <div className="font-display font-semibold text-[#141C19]">
                      {SOCIETY_INFO.name}
                    </div>
                    <p className="text-xs text-[#6E7B76] max-w-xs">
                      From reporting an issue to getting it resolved.
                    </p>
                  </div>
                ) : (
                  <img
                    src={heroImage}
                    alt="Sunlit courtyard and balconies of a modern Indian residential housing society"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Full-width 4-column live sample metrics strip */}
          <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 border border-[#E2E8E5] rounded-lg bg-white divide-x divide-y lg:divide-y-0 divide-[#E2E8E5]">
            <div className="p-5 sm:p-6">
              <div className="text-xs text-[#6E7B76]">Open complaints</div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-[#141C19] tabular-nums">
                {insights.openIssuesCount}
              </div>
              <div className="mt-1 text-xs text-[#4A5752]">
                Across A, B, and C wings
              </div>
            </div>
            <div className="p-5 sm:p-6">
              <div className="text-xs text-[#6E7B76]">Overdue SLA</div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-[#B91C1C] tabular-nums">
                {insights.overdueCount}
              </div>
              <div className="mt-1 text-xs text-[#4A5752]">
                Flagged in escalation queue
              </div>
            </div>
            <div className="p-5 sm:p-6">
              <div className="text-xs text-[#6E7B76]">Awaiting verification</div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-[#B45309] tabular-nums">
                {insights.awaitingVerification}
              </div>
              <div className="mt-1 text-xs text-[#4A5752]">
                Waiting on resident sign-off
              </div>
            </div>
            <div className="p-5 sm:p-6">
              <div className="text-xs text-[#6E7B76]">Avg verified resolution</div>
              <div className="mt-1.5 font-mono text-2xl sm:text-3xl font-semibold text-[#0F5C4D] tabular-nums">
                {insights.closedSampleCount > 0
                  ? `${insights.avgResolutionHours}h`
                  : '—'}
              </div>
              <div className="mt-1 text-xs text-[#4A5752] tabular-nums">
                {insights.closedSampleCount > 0
                  ? `From ${insights.closedSampleCount} closed tickets`
                  : 'No completed data yet'}
              </div>
            </div>
          </div>
          <p className="mt-2.5 text-xs text-[#6E7B76]">
            Numbers above are computed live from the loaded {SOCIETY_INFO.name} demo dataset in your browser.
          </p>
        </section>

        {/* Verified Resolution Loop */}
        <section
          id="workflow"
          className="border-t border-[#E2E8E5] bg-white scroll-mt-16"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-[#0F5C4D] mb-2">
                  The Verified Resolution Loop
                </p>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#141C19]">
                  Marking work done is not the same as fixing the problem.
                </h2>
              </div>
              <div className="inline-flex items-center gap-2 text-xs text-[#4A5752] shrink-0">
                <RotateCcw className="w-3.5 h-3.5 text-[#0F5C4D]" />
                <span>Reopened issues route straight back for escalation</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10 border-t border-[#E2E8E5] pt-10">
              {LOOP_STEPS.map((step) => (
                <div key={step.num} className="space-y-2">
                  <div className="font-mono text-xs text-[#0F5C4D] tabular-nums">
                    {step.num}
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#141C19]">
                    {step.title}
                  </h3>
                  <p className="text-sm text-[#4A5752] leading-relaxed">
                    {step.body}
                  </p>
                </div>
              ))}
            </div>

            {/* Live example card adjacent to workflow claim */}
            {sampleVerifyIssue && (
              <div className="mt-12 border border-[#E2E8E5] rounded-lg bg-[#F6F8F7] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6E7B76]">
                    <span className="font-mono font-medium text-[#141C19] tabular-nums">
                      {sampleVerifyIssue.ticketNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{STATUS_LABELS[sampleVerifyIssue.status]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{PRIORITY_LABELS[sampleVerifyIssue.priority]} priority</span>
                    <span aria-hidden="true">·</span>
                    <span>{sampleVerifyIssue.flat}</span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-semibold text-[#141C19]">
                    {sampleVerifyIssue.title}
                  </h3>
                  <p className="text-sm text-[#4A5752] leading-relaxed">
                    Assigned to{' '}
                    <span className="font-medium text-[#141C19]">
                      {sampleVerifyIssue.assignedToName || 'committee triage'}
                    </span>{' '}
                    · target {formatShortDate(sampleVerifyIssue.targetDate)}. Open this exact ticket as a resident to test verifying or reopening the fix.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onEnterWorkspace('resident', {
                      issueId: sampleVerifyIssue.id,
                    })
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#141C19] bg-white border border-[#CBD5D0] hover:border-[#0F5C4D] hover:text-[#0F5C4D] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Inspect as resident
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Capabilities — Asymmetric Bento Grid */}
        <section
          id="capabilities"
          className="border-t border-[#E2E8E5] scroll-mt-16"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#0F5C4D] mb-2">
                Focused operations
              </p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#141C19]">
                Built for complaint follow-through, not bloated ERP menus.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Wide card 1 */}
              <article className="lg:col-span-7 border border-[#E2E8E5] rounded-xl bg-white overflow-hidden flex flex-col">
                <div className="p-6 sm:p-8 flex-1 space-y-3">
                  <div className="font-mono text-xs text-[#6E7B76] tabular-nums">
                    01
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#141C19]">
                    Location-aware recurring issue alerts
                  </h3>
                  <p className="text-sm text-[#4A5752] leading-relaxed max-w-[60ch]">
                    LoopSociety spots repeat complaints inside the same building zone—such as a vertical riser shaft or lift lobby—without blindly merging unrelated issues that merely share a wing or category. Committee reviewers see past ticket history, reopen counts, and match notes before approving any incident group.
                  </p>
                </div>
                <div className="aspect-[16/9] sm:aspect-[21/9] w-full border-t border-[#E2E8E5] bg-[#EFF3F1] overflow-hidden">
                  {detailImgFailed ? (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#6E7B76]">
                      Wing corridor and shared zone monitoring
                    </div>
                  ) : (
                    <img
                      src={courtyardImage}
                      alt="Minimal sunlit residential lobby and staircase corridor with green railings"
                      referrerPolicy="no-referrer"
                      onError={() => setDetailImgFailed(true)}
                      className="w-full h-full object-cover object-center"
                    />
                  )}
                </div>
              </article>

              {/* Narrow card 2 */}
              <article className="lg:col-span-5 border border-[#E2E8E5] rounded-xl bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="font-mono text-xs text-[#6E7B76] tabular-nums">
                    02
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#141C19]">
                    WhatsApp intake simulator
                  </h3>
                  <p className="text-sm text-[#4A5752] leading-relaxed">
                    Convert informal resident messages into structured tickets with proposed category, priority, location, SLA target, and duplicate matches before anything is merged.
                  </p>
                  <p className="text-xs text-[#6E7B76] pt-1">
                    Simulation Mode · runs locally via a modular ingestion adapter so a real webhook can replace it later.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onEnterWorkspace('committee', { committeeTab: 'intake' })
                  }
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C4D] hover:underline underline-offset-4 w-fit"
                >
                  Open intake simulator
                  <ArrowRight className="w-4 h-4" />
                </button>
              </article>

              {/* Narrow card 3 */}
              <article className="lg:col-span-5 border border-[#E2E8E5] rounded-xl bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="font-mono text-xs text-[#6E7B76] tabular-nums">
                    03
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#141C19]">
                    Clear resident timelines
                  </h3>
                  <p className="text-sm text-[#4A5752] leading-relaxed">
                    Residents always see current status, who is assigned, the latest update, the expected target date, and whether neighboring flats reported the same problem—without internal cost clutter.
                  </p>
                </div>
                <div className="text-xs text-[#6E7B76]">
                  Visitor pass QR lookup included as a lightweight supporting module.
                </div>
              </article>

              {/* Wide card 4 */}
              <article className="lg:col-span-7 border border-[#E2E8E5] rounded-xl bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <div className="font-mono text-xs text-[#6E7B76] tabular-nums">
                    04
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#141C19]">
                    SLA queues, staff assignment, and secondary budget context
                  </h3>
                  <p className="text-sm text-[#4A5752] leading-relaxed max-w-[60ch]">
                    Committee secretaries filter immediately by priority, overdue status, or unresolved tickets and assign staff inline. Estimated repair spend sits inside Committee Insights to support planning without distracting from closing resident issues.
                  </p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5 border-t border-[#E2E8E5] text-xs">
                  <div>
                    <div className="font-mono font-semibold text-[#141C19] tabular-nums">24h</div>
                    <div className="text-[#6E7B76] mt-0.5">Critical SLA</div>
                  </div>
                  <div>
                    <div className="font-mono font-semibold text-[#141C19] tabular-nums">48h</div>
                    <div className="text-[#6E7B76] mt-0.5">High SLA</div>
                  </div>
                  <div>
                    <div className="font-mono font-semibold text-[#141C19] tabular-nums">4 days</div>
                    <div className="text-[#6E7B76] mt-0.5">Medium SLA</div>
                  </div>
                  <div>
                    <div className="font-mono font-semibold text-[#141C19] tabular-nums">5 days</div>
                    <div className="text-[#6E7B76] mt-0.5">Low SLA</div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Three Role Workspaces */}
        <section
          id="workspaces"
          className="border-t border-[#E2E8E5] bg-white scroll-mt-16"
        >
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-medium text-[#0F5C4D] mb-2">
                Interactive demo workspaces
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141C19]">
                Switch roles to walk through the full loop.
              </h2>
            </div>

            <div className="border-t border-[#E2E8E5] divide-y divide-[#E2E8E5]">
              {[
                {
                  role: 'committee' as UserRole,
                  title: 'Committee Member',
                  meta: 'Secretary · Overview, triage, incidents & escalations',
                  description:
                    'Review incoming messages, approve or dismiss incident groups, assign technicians inline, and track SLA turnaround.',
                  cta: 'Open committee view',
                },
                {
                  role: 'resident' as UserRole,
                  title: 'Resident',
                  meta: 'Wing B-702 · Report, track & verify',
                  description:
                    'Log new issues with duplicate warnings, read plain-language next steps, and verify completed fixes or reopen them.',
                  cta: 'Open resident view',
                },
                {
                  role: 'operations' as UserRole,
                  title: 'Operations & Security',
                  meta: 'Field staff · Assigned tasks & simulated gate lookup',
                  description:
                    'Pick up assigned repairs, post completion notes with proof, submit for resident confirmation, and verify visitor pass codes.',
                  cta: 'Open operations view',
                },
              ].map((ws) => (
                <button
                  key={ws.role}
                  type="button"
                  onClick={() => onEnterWorkspace(ws.role)}
                  className="w-full text-left py-7 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F6F8F7] -mx-4 px-4 rounded-lg transition-colors group"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <h3 className="font-display text-lg font-semibold text-[#141C19] group-hover:text-[#0F5C4D] transition-colors">
                        {ws.title}
                      </h3>
                      <span className="text-xs text-[#6E7B76]">{ws.meta}</span>
                    </div>
                    <p className="text-sm text-[#4A5752] leading-relaxed">
                      {ws.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F5C4D] whitespace-nowrap shrink-0">
                    {ws.cta}
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Grounded in Survey Research (Interactive Charts) */}
        <SurveyInsightsSection />

        {/* Closing Action */}
        <section className="border-t border-[#E2E8E5] bg-[#141C19] text-white">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-16 lg:py-20 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-xl space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                Walk through the {SOCIETY_INFO.name} demo.
              </h2>
              <p className="text-sm text-[#CBD5D0] leading-relaxed">
                All actions persist in your browser so you can report, triage, group, assign, verify, or reopen tickets—and reset the dataset anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkspace('committee')}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-[#141C19] bg-white hover:bg-[#EFF3F1] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Open interactive demo
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#23302B] bg-[#141C19] text-[#9AA9A3]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display font-semibold text-white">LoopSociety</span>
            <span aria-hidden="true">·</span>
            <span>From reporting an issue to getting it resolved.</span>
          </div>
          <div className="text-[#9AA9A3]">
            Interactive prototype using localStorage · simulated intake & gate lookup
          </div>
        </div>
      </footer>
    </div>
  );
};
