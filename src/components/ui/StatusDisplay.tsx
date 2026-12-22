import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ImageOff,
  PauseCircle,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type { Issue, IssuePriority, IssueStatus } from '../../types/domain';
import { PRIORITY_LABELS, STATUS_LABELS } from '../../types/domain';
import { getDaysDeltaLabel, getSlaState } from '../../services/intelligence';

const STATUS_STYLE: Record<IssueStatus, { color: string; dot: string }> = {
  REPORTED: { color: 'text-[#4A5752]', dot: 'bg-[#6E7B76]' },
  TRIAGED: { color: 'text-[#374151]', dot: 'bg-[#4B5563]' },
  ASSIGNED: { color: 'text-[#1D4ED8]', dot: 'bg-[#1D4ED8]' },
  IN_PROGRESS: { color: 'text-[#0F5C4D]', dot: 'bg-[#0F5C4D]' },
  AWAITING_VERIFICATION: { color: 'text-[#B45309]', dot: 'bg-[#D97706]' },
  VERIFIED_CLOSED: { color: 'text-[#15803D]', dot: 'bg-[#16A34A]' },
  REOPENED: { color: 'text-[#B91C1C]', dot: 'bg-[#DC2626]' },
  ESCALATED: { color: 'text-[#991B1B]', dot: 'bg-[#B91C1C]' },
  ON_HOLD: { color: 'text-[#5B6573]', dot: 'bg-[#6B7280]' },
};

export function StatusText({ status, className = '' }: { status: IssueStatus; className?: string }) {
  const s = STATUS_STYLE[status];
  const Icon =
    status === 'VERIFIED_CLOSED'
      ? CheckCircle2
      : status === 'AWAITING_VERIFICATION'
        ? Clock
        : status === 'REOPENED'
          ? RotateCcw
          : status === 'ESCALATED'
            ? ShieldAlert
            : status === 'ON_HOLD'
              ? PauseCircle
              : null;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${s.color} ${className}`}>
      {Icon ? (
        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} aria-hidden="true" />
      )}
      {STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityText({ priority }: { priority: IssuePriority }) {
  const color =
    priority === 'CRITICAL'
      ? 'text-[#991B1B] font-semibold'
      : priority === 'HIGH'
        ? 'text-[#B45309] font-medium'
        : priority === 'MEDIUM'
          ? 'text-[#374151]'
          : 'text-[#6E7B76]';
  return <span className={`text-xs whitespace-nowrap ${color}`}>{PRIORITY_LABELS[priority]}</span>;
}

export function SlaText({ issue }: { issue: Issue }) {
  const sla = getSlaState(issue);
  if (sla === 'closed') {
    return <span className="text-xs text-[#15803D] font-medium whitespace-nowrap">Verified</span>;
  }
  const label = getDaysDeltaLabel(issue.targetDate);
  if (sla === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B91C1C] whitespace-nowrap tabular-nums">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (sla === 'due_soon') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#B45309] whitespace-nowrap tabular-nums">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return <span className="text-xs text-[#6E7B76] whitespace-nowrap tabular-nums">{label}</span>;
}

export function EvidenceImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFF3F1] text-[#6E7B76] px-4 py-6 text-center ${className}`}
      >
        <ImageOff className="w-5 h-5 mb-1.5 opacity-60" aria-hidden="true" />
        <span className="text-xs">{alt || 'Photo evidence unavailable'}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
