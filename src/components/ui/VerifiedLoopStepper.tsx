import { AlertTriangle, Check, PauseCircle, RotateCcw } from 'lucide-react';
import { CORE_LOOP_STEPS, STATUS_LABELS, type IssueStatus } from '../../types/domain';

const STEP_SHORT_LABELS: Record<IssueStatus, string> = {
  REPORTED: 'Reported',
  TRIAGED: 'Triaged',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In progress',
  AWAITING_VERIFICATION: 'Resident verify',
  VERIFIED_CLOSED: 'Verified closed',
  REOPENED: 'Reopened',
  ESCALATED: 'Escalated',
  ON_HOLD: 'On hold',
};

function resolveCurrentStepIndex(status: IssueStatus): number {
  const idx = CORE_LOOP_STEPS.indexOf(status);
  if (idx !== -1) return idx;
  if (status === 'REOPENED') return 3; // returned to active resolution work
  if (status === 'ESCALATED') return 3;
  if (status === 'ON_HOLD') return 2;
  return 0;
}

export function VerifiedLoopStepper({
  status,
  adminCompleted,
  reopenCount = 0,
}: {
  status: IssueStatus;
  adminCompleted?: boolean;
  reopenCount?: number;
}) {
  const currentIdx = resolveCurrentStepIndex(status);
  const isBranchState = status === 'REOPENED' || status === 'ESCALATED' || status === 'ON_HOLD';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#4A5752]">Verified Resolution Loop</span>
        <div className="flex items-center gap-3 text-xs text-[#6E7B76]">
          <span>
            Admin work:{' '}
            <strong className={adminCompleted ? 'text-[#0F5C4D] font-medium' : 'text-[#4A5752] font-medium'}>
              {adminCompleted ? 'Submitted' : 'Pending'}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Resident check:{' '}
            <strong
              className={
                status === 'VERIFIED_CLOSED'
                  ? 'text-[#15803D] font-medium'
                  : status === 'AWAITING_VERIFICATION'
                    ? 'text-[#B45309] font-medium'
                    : 'text-[#4A5752] font-medium'
              }
            >
              {status === 'VERIFIED_CLOSED'
                ? 'Confirmed'
                : status === 'AWAITING_VERIFICATION'
                  ? 'Action needed'
                  : 'Not yet ready'}
            </strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
        {CORE_LOOP_STEPS.map((step, index) => {
          const isCompleted =
            status === 'VERIFIED_CLOSED' ? true : index < currentIdx;
          const isActive = status === step && !isBranchState;

          return (
            <div key={step} className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5">
                <div
                  className={`h-1.5 flex-1 rounded-sm transition-colors ${
                    isCompleted
                      ? 'bg-[#0F5C4D]'
                      : isActive
                        ? step === 'AWAITING_VERIFICATION'
                          ? 'bg-[#D97706]'
                          : 'bg-[#0F5C4D]/75'
                        : 'bg-[#E2E8E5]'
                  }`}
                />
              </div>
              <div className="flex items-center gap-1 text-xs">
                {isCompleted ? (
                  <Check className="w-3.5 h-3.5 text-[#0F5C4D] shrink-0" aria-hidden="true" />
                ) : (
                  <span className="font-mono text-[11px] text-[#6E7B76] tabular-nums">
                    {index + 1}.
                  </span>
                )}
                <span
                  className={`truncate ${
                    isActive
                      ? 'font-semibold text-[#141C19]'
                      : isCompleted
                        ? 'text-[#0F5C4D] font-medium'
                        : 'text-[#6E7B76]'
                  }`}
                >
                  {STEP_SHORT_LABELS[step]}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {(isBranchState || reopenCount > 0) && (
        <div
          className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs ${
            status === 'ESCALATED'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : status === 'REOPENED'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                : status === 'ON_HOLD'
                  ? 'bg-[#F3F4F6] border-[#E5E7EB] text-[#374151]'
                  : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
          }`}
        >
          {status === 'REOPENED' ? (
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : status === 'ESCALATED' ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : status === 'ON_HOLD' ? (
            <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {isBranchState
              ? `Exception state: ${STATUS_LABELS[status]}. ${
                  status === 'REOPENED'
                    ? 'Resident rejected previous closure — requires root-cause fix and fresh verification.'
                    : status === 'ESCALATED'
                      ? 'Flagged for immediate committee escalation and vendor/staff intervention.'
                      : 'Paused temporarily pending approval, parts, or scheduled maintenance window.'
                }`
              : `This ticket has been reopened ${reopenCount} ${reopenCount === 1 ? 'time' : 'times'} before.`}
          </span>
        </div>
      )}
    </div>
  );
}
