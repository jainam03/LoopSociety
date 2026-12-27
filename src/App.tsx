import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  GitMerge,
  Home,
  LayoutDashboard,
  Menu,
  MessageCircle,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  SLA_HOURS_BY_PRIORITY,
  STATUS_LABELS,
  type IncomingSocietyMessage,
  type Incident,
  type IncidentStatus,
  type IncidentSuggestion,
  type Issue,
  type IssueCategory,
  type IssuePriority,
  type IssueStatus,
  type UserProfile,
  type UserRole,
  type VisitorPass,
  type WingName,
} from './types/domain';
import { DEMO_USERS, OPERATIONS_STAFF, SOCIETY_INFO } from './data/seedData';
import { repository } from './services/repository';
import { getSlaState } from './services/intelligence';
import { buildIncidentSuggestions } from './services/incidentIntelligence';
import { defaultIngestionAdapter, type RawChannelPayload } from './services/ingestionAdapter';
import { createId } from './services/imageUtils';
import { ResidentWorkspace, type ResidentTab } from './components/resident/ResidentWorkspace';
import { CommitteeWorkspace, type CommitteeTab } from './components/committee/CommitteeWorkspace';
import { OperationsWorkspace, type OperationsTab } from './components/operations/OperationsWorkspace';
import { IssueDetailDrawer } from './components/shared/IssueDetailDrawer';
import { ReportIssueModal } from './components/shared/ReportIssueModal';
import { LandingPage } from './components/landing/LandingPage';
import { Modal } from './components/ui/Modal';

export default function App() {
  const [role, setRole] = useState<UserRole>(() => repository.getActiveRole());
  const [activeOpsStaffId, setActiveOpsStaffId] = useState<string>(() =>
    repository.getActiveOpsStaffId()
  );
  const [issues, setIssues] = useState<Issue[]>(() => repository.getIssues());
  const [visitorPasses, setVisitorPasses] = useState<VisitorPass[]>(() =>
    repository.getVisitorPasses()
  );
  const [incidents, setIncidents] = useState<Incident[]>(() => repository.getIncidents());
  const [intakeMessages, setIntakeMessages] = useState<IncomingSocietyMessage[]>(() =>
    repository.getIntakeMessages()
  );
  const [dismissedSuggestionIds, setDismissedSuggestionIds] = useState<string[]>(() =>
    repository.getDismissedSuggestionIds()
  );

  // Role-specific navigation tabs
  const [residentTab, setResidentTab] = useState<ResidentTab>('issues');
  const [committeeTab, setCommitteeTab] = useState<CommitteeTab>('overview');
  const [operationsTab, setOperationsTab] = useState<OperationsTab>('tasks');

  // Landing view
  const [showLanding, setShowLanding] = useState(true);

  // UI overlays
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist changes to repository (localStorage)
  useEffect(() => {
    const saved = repository.saveIssues(issues);
    if (!saved) {
      showToast('Browser storage is nearly full. Remove large photos or reset demo data to keep changes.');
    }
  }, [issues, showToast]);

  useEffect(() => {
    const saved = repository.saveVisitorPasses(visitorPasses);
    if (!saved) {
      showToast('Could not save visitor pass to browser storage.');
    }
  }, [visitorPasses, showToast]);

  useEffect(() => {
    const saved = repository.saveIncidents(incidents);
    if (!saved) {
      showToast('Could not save incident updates to browser storage.');
    }
  }, [incidents, showToast]);

  useEffect(() => {
    const saved = repository.saveIntakeMessages(intakeMessages);
    if (!saved) {
      showToast('Could not save simulated intake messages to browser storage.');
    }
  }, [intakeMessages, showToast]);

  useEffect(() => {
    repository.saveDismissedSuggestionIds(dismissedSuggestionIds);
  }, [dismissedSuggestionIds]);

  useEffect(() => {
    repository.saveActiveRole(role);
  }, [role]);

  useEffect(() => {
    repository.saveActiveOpsStaffId(activeOpsStaffId);
  }, [activeOpsStaffId]);

  const currentUser: UserProfile = useMemo(() => {
    if (role === 'operations') {
      return OPERATIONS_STAFF.find((s) => s.id === activeOpsStaffId) || DEMO_USERS.operations;
    }
    return DEMO_USERS[role];
  }, [role, activeOpsStaffId]);

  const selectedIssue = useMemo(
    () => issues.find((i) => i.id === selectedIssueId) || null,
    [issues, selectedIssueId]
  );

  const escalationCount = useMemo(
    () => issues.filter((i) => i.status === 'ESCALATED' || i.status === 'REOPENED' || getSlaState(i) === 'overdue').length,
    [issues]
  );

  const allIncidentSuggestions = useMemo(
    () => buildIncidentSuggestions(issues),
    [issues]
  );

  const incidentSuggestions = useMemo(
    () => allIncidentSuggestions.filter((s) => !dismissedSuggestionIds.includes(s.id)),
    [allIncidentSuggestions, dismissedSuggestionIds]
  );

  const residentVerifyCount = useMemo(
    () =>
      issues.filter(
        (i) =>
          (i.reporterId === DEMO_USERS.resident.id || i.flat === DEMO_USERS.resident.flat) &&
          i.status === 'AWAITING_VERIFICATION'
      ).length,
    [issues]
  );

  const switchRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setMobileMenuOpen(false);
    setSelectedIssueId(null);
  };

  const handleEnterWorkspace = (
    nextRole: UserRole,
    options?: { committeeTab?: CommitteeTab; issueId?: string }
  ) => {
    setRole(nextRole);
    if (nextRole === 'committee' && options?.committeeTab) {
      setCommitteeTab(options.committeeTab);
    }
    if (options?.issueId) {
      if (nextRole === 'resident') setResidentTab('issues');
      setSelectedIssueId(options.issueId);
    } else {
      setSelectedIssueId(null);
    }
    setShowLanding(false);
    window.scrollTo({ top: 0 });
  };

  // --- Workflow Mutations ---

  const handleCreateIssue = (payload: {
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
  }) => {
    const now = new Date().toISOString();
    const maxNum = issues.reduce((max, i) => {
      const n = parseInt(i.ticketNumber.replace('LS-', ''), 10);
      return Number.isNaN(n) ? max : Math.max(max, n);
    }, 1042);
    const ticketNumber = `LS-${maxNum + 1}`;
    const slaHours = SLA_HOURS_BY_PRIORITY[payload.priority];
    const targetDate = new Date(Date.now() + slaHours * 60 * 60 * 1000).toISOString();

    const newIssue: Issue = {
      id: createId('iss'),
      ticketNumber,
      title: payload.title,
      description: payload.description,
      category: payload.category,
      priority: payload.priority,
      status: 'REPORTED',
      wing: payload.wing,
      flat: payload.flat,
      locationDetail: payload.locationDetail,
      isPublicCommonArea: payload.isPublicCommonArea,
      reporterId: DEMO_USERS.resident.id,
      reporterName: DEMO_USERS.resident.name,
      reporterFlat: DEMO_USERS.resident.flat || 'B-702',
      createdAt: now,
      updatedAt: now,
      targetDate,
      estimatedCostInr: payload.estimatedCostInr,
      triageReason: payload.triageReason,
      reopenCount: 0,
      evidence: payload.photoUrl
        ? [
            {
              id: createId('ev'),
              uploadedAt: now,
              uploadedBy: DEMO_USERS.resident.name,
              uploadedRole: 'resident',
              kind: 'report',
              url: payload.photoUrl,
              caption: payload.photoCaption || 'Reported issue photo',
            },
          ]
        : [],
      comments: [],
      activities: [
        {
          id: createId('ac'),
          timestamp: now,
          action: 'Issue reported by resident',
          actorName: DEMO_USERS.resident.name,
          actorRole: 'resident',
          newStatus: 'REPORTED',
          note: payload.photoUrl ? 'Included supporting photograph.' : undefined,
        },
      ],
    };

    setIssues((prev) => [newIssue, ...prev]);
    setSelectedIssueId(newIssue.id);
    showToast(`Ticket ${ticketNumber} created and logged for committee triage.`);
  };

  const handleAddComment = (issueId: string, body: string) => {
    const now = new Date().toISOString();
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.id !== issueId) return issue;
        return {
          ...issue,
          updatedAt: now,
          comments: [
            ...issue.comments,
            {
              id: `cm-${Date.now()}`,
              timestamp: now,
              authorName: currentUser.name,
              authorRole: role,
              body,
            },
          ],
          activities: [
            ...issue.activities,
            {
              id: `ac-${Date.now()}`,
              timestamp: now,
              action: 'Comment added',
              actorName: currentUser.name,
              actorRole: role,
              note: body,
            },
          ],
        };
      })
    );
    showToast('Comment posted to timeline.');
  };

  const handleAddEvidence = (
    issueId: string,
    url: string,
    caption: string,
    kind: 'report' | 'progress' | 'resolution'
  ) => {
    const now = new Date().toISOString();
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.id !== issueId) return issue;
        return {
          ...issue,
          updatedAt: now,
          evidence: [
            ...issue.evidence,
            {
              id: `ev-${Date.now()}`,
              uploadedAt: now,
              uploadedBy: currentUser.name,
              uploadedRole: role,
              kind,
              url,
              caption,
            },
          ],
          activities: [
            ...issue.activities,
            {
              id: `ac-${Date.now()}`,
              timestamp: now,
              action: 'Photo evidence attached',
              actorName: currentUser.name,
              actorRole: role,
              note: caption,
            },
          ],
        };
      })
    );
    showToast('Evidence photo uploaded.');
  };

  const handleResidentVerify = (issueId: string, rating: number, feedback: string) => {
    const now = new Date().toISOString();
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.id !== issueId) return issue;
        return {
          ...issue,
          status: 'VERIFIED_CLOSED',
          updatedAt: now,
          verifiedClosedAt: now,
          verification: {
            confirmed: true,
            rating,
            feedback: feedback || undefined,
            respondedAt: now,
            reopenCount: issue.reopenCount,
          },
          activities: [
            ...issue.activities,
            {
              id: `ac-${Date.now()}`,
              timestamp: now,
              action: `Resolution confirmed by resident (${rating}/5)`,
              actorName: currentUser.name,
              actorRole: 'resident',
              previousStatus: issue.status,
              newStatus: 'VERIFIED_CLOSED',
              note: feedback || 'Resident verified work complete.',
            },
          ],
        };
      })
    );
    showToast('Issue confirmed and marked Verified Closed.');
  };

  const handleResidentReopen = (issueId: string, reason: string) => {
    const now = new Date().toISOString();
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.id !== issueId) return issue;
        return {
          ...issue,
          status: 'REOPENED',
          updatedAt: now,
          verifiedClosedAt: undefined,
          reopenCount: issue.reopenCount + 1,
          verification: {
            confirmed: false,
            feedback: reason,
            respondedAt: now,
            reopenCount: issue.reopenCount + 1,
          },
          comments: [
            ...issue.comments,
            {
              id: `cm-${Date.now()}`,
              timestamp: now,
              authorName: currentUser.name,
              authorRole: 'resident',
              body: `Reopened issue: ${reason}`,
            },
          ],
          activities: [
            ...issue.activities,
            {
              id: `ac-${Date.now()}`,
              timestamp: now,
              action: 'Issue reopened by resident',
              actorName: currentUser.name,
              actorRole: 'resident',
              previousStatus: issue.status,
              newStatus: 'REOPENED',
              note: reason,
            },
          ],
        };
      })
    );
    showToast('Issue reopened and escalated to the committee queue.');
  };

  const handleCommitteeUpdate = (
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
  ) => {
    const now = new Date().toISOString();
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.id !== issueId) return issue;
        const staff = updates.assignedToId
          ? OPERATIONS_STAFF.find((s) => s.id === updates.assignedToId)
          : undefined;
        let nextStatus = updates.status || issue.status;
        // Auto-move REPORTED/TRIAGED to ASSIGNED when staff is assigned
        if (
          staff &&
          staff.id !== issue.assignedToId &&
          (nextStatus === 'REPORTED' || nextStatus === 'TRIAGED')
        ) {
          nextStatus = 'ASSIGNED';
        }
        // Committee cannot bypass resident verification to mark VERIFIED_CLOSED
        if (nextStatus === 'VERIFIED_CLOSED' && issue.status !== 'VERIFIED_CLOSED') {
          nextStatus = 'AWAITING_VERIFICATION';
        }

        const changes: string[] = [];
        if (updates.category && updates.category !== issue.category) {
          changes.push(`category → ${updates.category}`);
        }
        if (updates.priority && updates.priority !== issue.priority) {
          changes.push(`priority → ${updates.priority}`);
        }
        if (updates.assignedToId === '') {
          changes.push('unassigned staff');
        } else if (staff && staff.id !== issue.assignedToId) {
          changes.push(`assigned → ${staff.name}`);
        }
        if (nextStatus !== issue.status) {
          changes.push(`status → ${STATUS_LABELS[nextStatus]}`);
        }

        const clearingAssignee = updates.assignedToId === '';
        return {
          ...issue,
          category: updates.category || issue.category,
          priority: updates.priority || issue.priority,
          status: nextStatus,
          assignedToId: clearingAssignee
            ? undefined
            : updates.assignedToId !== undefined
              ? updates.assignedToId
              : issue.assignedToId,
          assignedToName: clearingAssignee
            ? undefined
            : staff
              ? staff.name
              : issue.assignedToName,
          assignedDepartment: clearingAssignee
            ? undefined
            : staff
              ? staff.department
              : issue.assignedDepartment,
          targetDate: updates.targetDate || issue.targetDate,
          estimatedCostInr:
            updates.estimatedCostInr !== undefined ? updates.estimatedCostInr : issue.estimatedCostInr,
          updatedAt: now,
          activities: [
            ...issue.activities,
            {
              id: createId('ac'),
              timestamp: now,
              action:
                changes.length > 0
                  ? `Committee updated: ${changes.join(', ')}`
                  : 'Committee updated ticket details',
              actorName: currentUser.name,
              actorRole: 'committee',
              previousStatus: issue.status !== nextStatus ? issue.status : undefined,
              newStatus: issue.status !== nextStatus ? nextStatus : undefined,
              note: updates.note,
            },
          ],
        };
      })
    );
    showToast('Ticket updated and logged to timeline.');
  };

  const handleQuickEscalate = (issueId: string) => {
    handleCommitteeUpdate(issueId, {
      status: 'ESCALATED',
      note: 'Escalated from committee queue for priority follow-up.',
    });
  };

  const handleQuickAssign = (issueId: string, staffId: string) => {
    const staff = OPERATIONS_STAFF.find((s) => s.id === staffId);
    handleCommitteeUpdate(issueId, {
      assignedToId: staffId,
      note: staff
        ? `Assigned to ${staff.name} (${staff.department}) from committee queue.`
        : 'Unassigned from committee queue.',
    });
  };

  const handleOpsUpdate = (
    issueId: string,
    newStatus: 'IN_PROGRESS' | 'AWAITING_VERIFICATION',
    note: string,
    evidence?: { url: string; caption: string }
  ) => {
    const now = new Date().toISOString();
    setIssues((prev) =>
      prev.map((issue) => {
        if (issue.id !== issueId) return issue;
        return {
          ...issue,
          status: newStatus,
          updatedAt: now,
          adminCompletedAt:
            newStatus === 'AWAITING_VERIFICATION' ? now : issue.adminCompletedAt,
          evidence: evidence
            ? [
                ...issue.evidence,
                {
                  id: `ev-${Date.now()}`,
                  uploadedAt: now,
                  uploadedBy: currentUser.name,
                  uploadedRole: 'operations',
                  kind: newStatus === 'AWAITING_VERIFICATION' ? 'resolution' : 'progress',
                  url: evidence.url,
                  caption: evidence.caption,
                },
              ]
            : issue.evidence,
          comments: note
            ? [
                ...issue.comments,
                {
                  id: `cm-${Date.now()}`,
                  timestamp: now,
                  authorName: currentUser.name,
                  authorRole: 'operations',
                  body: note,
                },
              ]
            : issue.comments,
          activities: [
            ...issue.activities,
            {
              id: `ac-${Date.now()}`,
              timestamp: now,
              action:
                newStatus === 'AWAITING_VERIFICATION'
                  ? 'Submitted for resident verification'
                  : 'Started work on site',
              actorName: currentUser.name,
              actorRole: 'operations',
              previousStatus: issue.status,
              newStatus,
              note,
            },
          ],
        };
      })
    );
    showToast(
      newStatus === 'AWAITING_VERIFICATION'
        ? 'Submitted for resident verification — ticket stays open until confirmed.'
        : 'Marked as In Progress.'
    );
  };

  // --- Visitor Pass Mutations ---
  const handleCreatePass = (payload: {
    visitorName: string;
    visitorPhone: string;
    purpose: VisitorPass['purpose'];
    validHours: number;
    vehicleNumber?: string;
  }) => {
    const now = Date.now();
    const existingCodes = new Set(visitorPasses.map((p) => p.passCode.toUpperCase()));
    let randomCode = `VP-${Math.floor(1000 + Math.random() * 8999)}`;
    let attempts = 0;
    while (existingCodes.has(randomCode) && attempts < 20) {
      randomCode = `VP-${Math.floor(1000 + Math.random() * 8999)}`;
      attempts++;
    }
    const newPass: VisitorPass = {
      id: createId('vp'),
      passCode: randomCode,
      visitorName: payload.visitorName,
      visitorPhone: payload.visitorPhone,
      purpose: payload.purpose,
      hostResidentName: DEMO_USERS.resident.name,
      wing: DEMO_USERS.resident.wing || 'Wing B',
      flat: DEMO_USERS.resident.flat || 'B-702',
      validFrom: new Date(now).toISOString(),
      validUntil: new Date(now + payload.validHours * 3600 * 1000).toISOString(),
      status: 'ACTIVE',
      vehicleNumber: payload.vehicleNumber,
    };
    setVisitorPasses((prev) => [newPass, ...prev]);
    showToast(`Visitor pass ${randomCode} created with QR code.`);
  };

  const handleRevokePass = (passId: string) => {
    setVisitorPasses((prev) =>
      prev.map((p) => (p.id === passId ? { ...p, status: 'REVOKED' } : p))
    );
    showToast('Visitor pass revoked.');
  };

  const handleVerifyPass = (passId: string, verifierName: string) => {
    const now = new Date().toISOString();
    setVisitorPasses((prev) =>
      prev.map((p) =>
        p.id === passId
          ? { ...p, status: 'CHECKED_IN', checkedInAt: now, verifiedBy: verifierName }
          : p
      )
    );
    showToast('Visitor checked in at gate.');
  };

  const handleCheckoutPass = (passId: string) => {
    const now = new Date().toISOString();
    setVisitorPasses((prev) =>
      prev.map((p) =>
        p.id === passId ? { ...p, status: 'EXPIRED', checkedOutAt: now } : p
      )
    );
    showToast('Visitor marked exited.');
  };

  // --- SocietySignal Ingestion & Incident Grouping Mutations ---
  const handleIngestMessages = (payloads: RawChannelPayload[]) => {
    if (payloads.length === 0) return;

    const currentMaxNum = issues.reduce((max, i) => {
      const n = parseInt(i.ticketNumber.replace('LS-', ''), 10);
      return Number.isNaN(n) ? max : Math.max(max, n);
    }, 1042);

    const newMessages: IncomingSocietyMessage[] = [];
    const newIssues: Issue[] = [];

    payloads.forEach((payload, index) => {
      const msgTimestamp = new Date(Date.now() - (payloads.length - index) * 60_000).toISOString();
      const normalized = defaultIngestionAdapter.normalizeIncoming({
        ...payload,
        receivedAt: payload.receivedAt || msgTimestamp,
      });
      const draft = defaultIngestionAdapter.extractStructuredDraft(normalized);
      const ticketNumber = `LS-${currentMaxNum + index + 1}`;
      const issueId = createId('iss');
      const targetDate = new Date(
        Date.now() + draft.suggestedSlaDays * 24 * 60 * 60 * 1000
      ).toISOString();

      normalized.convertedIssueId = issueId;
      normalized.convertedTicketNumber = ticketNumber;
      newMessages.push(normalized);

      newIssues.push({
        id: issueId,
        ticketNumber,
        title: draft.title,
        description: draft.description,
        category: draft.category,
        priority: draft.priority,
        status: 'REPORTED',
        wing: draft.wing,
        flat: draft.flat,
        locationDetail: draft.locationDetail,
        isPublicCommonArea: draft.wing === 'Common Area' || draft.locationDetail.toLowerCase().includes('shaft'),
        reporterId: `wa-res-${normalized.flat.toLowerCase()}`,
        reporterName: normalized.senderName,
        reporterFlat: normalized.flat,
        createdAt: normalized.receivedAt,
        updatedAt: normalized.receivedAt,
        targetDate,
        estimatedCostInr: draft.estimatedCostInr,
        triageReason: draft.explanation,
        sourceChannel: 'whatsapp_sim',
        sourceMessageId: normalized.id,
        sourceRawText: normalized.rawText,
        reopenCount: 0,
        evidence: [],
        comments: [],
        activities: [
          {
            id: createId('ac'),
            timestamp: normalized.receivedAt,
            action: 'Ingested via WhatsApp Intake Simulator',
            actorName: normalized.senderName,
            actorRole: 'resident',
            newStatus: 'REPORTED',
            note: `Original message preserved (${normalized.flat}).`,
          },
        ],
      });
    });

    setIntakeMessages((prev) => [...prev, ...newMessages]);
    setIssues((prev) => [...newIssues, ...prev]);
    showToast(
      payloads.length === 1
        ? `Message ingested as ticket ${newIssues[0].ticketNumber}.`
        : `${payloads.length} WhatsApp messages converted into ${payloads.length} original tickets.`
    );
  };

  const handleClearIntakeMessages = () => {
    setIntakeMessages([]);
    showToast('Simulated chat log cleared. Existing structured tickets remain preserved.');
  };

  const handleDismissSuggestion = (suggestionId: string) => {
    setDismissedSuggestionIds((prev) =>
      prev.includes(suggestionId) ? prev : [...prev, suggestionId]
    );
    showToast('Suggestion dismissed. Reports remain separate and unmerged.');
  };

  const handleRestoreDismissedSuggestions = () => {
    setDismissedSuggestionIds([]);
    showToast('Dismissed incident suggestions restored for review.');
  };

  const handleApproveSuggestion = (
    suggestion: IncidentSuggestion,
    config: {
      title: string;
      assignedToId: string;
      slaDays: number;
      note: string;
      selectedIssueIds: string[];
    }
  ) => {
    const now = new Date().toISOString();
    const staff = OPERATIONS_STAFF.find((s) => s.id === config.assignedToId) || OPERATIONS_STAFF[0];
    const targetDate = new Date(Date.now() + config.slaDays * 24 * 60 * 60 * 1000).toISOString();
    const incidentCode = `INC-${201 + incidents.length}`;
    const incidentId = createId('inc');
    const selectedIssues = suggestion.linkedIssues.filter((i) =>
      config.selectedIssueIds.includes(i.id)
    );
    const linkedIds = selectedIssues.map((i) => i.id);
    if (linkedIds.length < 2) {
      showToast('Select at least 2 related reports to group into an incident.');
      return;
    }
    const affectedFlats = Array.from(new Set(selectedIssues.map((i) => i.flat))).sort();

    const newIncident: Incident = {
      id: incidentId,
      incidentCode,
      title: config.title,
      summary: config.note,
      category: suggestion.category,
      priority: suggestion.priority,
      wing: suggestion.wing,
      zoneLabel: suggestion.zoneLabel,
      affectedFlats,
      linkedIssueIds: linkedIds,
      status: 'ASSIGNED',
      assignedToId: staff.id,
      assignedToName: staff.name,
      assignedDepartment: staff.department,
      targetDate,
      createdAt: now,
      approvedAt: now,
      approvedBy: currentUser.name,
      estimatedCostInr: Math.max(
        2500,
        Math.round(
          (selectedIssues.reduce((sum, i) => sum + (i.estimatedCostInr ?? 1500), 0) * 0.7) / 100
        ) * 100
      ),
      updates: [
        {
          id: createId('iu'),
          timestamp: now,
          authorName: currentUser.name,
          authorRole: 'committee',
          body:
            config.note ||
            `Committee approved grouping of ${linkedIds.length} reports and assigned ${staff.name}.`,
        },
      ],
    };

    setIncidents((prev) => [newIncident, ...prev]);
    setIssues((prev) =>
      prev.map((issue) => {
        if (!linkedIds.includes(issue.id)) return issue;
        const nextStatus: IssueStatus =
          issue.status === 'REPORTED' || issue.status === 'TRIAGED'
            ? 'ASSIGNED'
            : issue.status;
        return {
          ...issue,
          incidentId: incidentCode,
          assignedToId: staff.id,
          assignedToName: staff.name,
          assignedDepartment: staff.department,
          targetDate,
          status: nextStatus,
          updatedAt: now,
          activities: [
            ...issue.activities,
            {
              id: createId('ac'),
              timestamp: now,
              action: `Grouped into incident ${incidentCode} & assigned to ${staff.name}`,
              actorName: currentUser.name,
              actorRole: 'committee',
              previousStatus: issue.status !== nextStatus ? issue.status : undefined,
              newStatus: issue.status !== nextStatus ? nextStatus : undefined,
              note: `Committee approved grouping across flats ${affectedFlats.join(', ')}. Original report and evidence preserved.`,
            },
          ],
        };
      })
    );
    showToast(`Incident ${incidentCode} approved with ${linkedIds.length} linked reports.`);
  };

  const handleUpdateIncident = (
    incidentId: string,
    updates: { status?: IncidentStatus; assignedToId?: string }
  ) => {
    const now = new Date().toISOString();
    const staff = updates.assignedToId
      ? OPERATIONS_STAFF.find((s) => s.id === updates.assignedToId)
      : undefined;

    let affectedTicketIds: string[] = [];
    let incidentCode = '';

    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== incidentId) return inc;
        affectedTicketIds = inc.linkedIssueIds;
        incidentCode = inc.incidentCode;
        return {
          ...inc,
          status: updates.status || inc.status,
          assignedToId: staff ? staff.id : inc.assignedToId,
          assignedToName: staff ? staff.name : inc.assignedToName,
          assignedDepartment: staff ? staff.department : inc.assignedDepartment,
          updates: [
            ...inc.updates,
            {
              id: createId('iu'),
              timestamp: now,
              authorName: currentUser.name,
              authorRole: role,
              body: `Updated${updates.status ? ` status to ${updates.status.replace(/_/g, ' ')}` : ''}${staff ? ` · assigned team to ${staff.name}` : ''}.`,
            },
          ],
        };
      })
    );

    if (staff && affectedTicketIds.length > 0) {
      setIssues((prev) =>
        prev.map((issue) =>
          affectedTicketIds.includes(issue.id)
            ? {
                ...issue,
                assignedToId: staff.id,
                assignedToName: staff.name,
                assignedDepartment: staff.department,
                updatedAt: now,
                activities: [
                  ...issue.activities,
                  {
                    id: createId('ac'),
                    timestamp: now,
                    action: `Incident ${incidentCode} reassigned to ${staff.name}`,
                    actorName: currentUser.name,
                    actorRole: role,
                  },
                ],
              }
            : issue
        )
      );
    }
    showToast('Incident updated.');
  };

  const handlePostIncidentUpdate = (incidentId: string, body: string) => {
    const now = new Date().toISOString();
    let affectedTicketIds: string[] = [];
    let incidentCode = '';

    setIncidents((prev) =>
      prev.map((inc) => {
        if (inc.id !== incidentId) return inc;
        affectedTicketIds = inc.linkedIssueIds;
        incidentCode = inc.incidentCode;
        return {
          ...inc,
          updates: [
            ...inc.updates,
            {
              id: createId('iu'),
              timestamp: now,
              authorName: currentUser.name,
              authorRole: role,
              body,
            },
          ],
        };
      })
    );

    if (affectedTicketIds.length > 0) {
      setIssues((prev) =>
        prev.map((issue) =>
          affectedTicketIds.includes(issue.id)
            ? {
                ...issue,
                updatedAt: now,
                comments: [
                  ...issue.comments,
                  {
                    id: createId('cm'),
                    timestamp: now,
                    authorName: currentUser.name,
                    authorRole: role,
                    body: `[${incidentCode}] ${body}`,
                  },
                ],
              }
            : issue
        )
      );
    }
    showToast('Consolidated update broadcast to all linked tickets.');
  };

  const handleResetDemo = () => {
    const fresh = repository.resetDemoData();
    setIssues(fresh.issues);
    setVisitorPasses(fresh.visitorPasses);
    setIncidents(fresh.incidents);
    setIntakeMessages(fresh.intakeMessages);
    setDismissedSuggestionIds(fresh.dismissedSuggestionIds);
    setSelectedIssueId(null);
    setResetModalOpen(false);
    showToast('Demo data restored to default sample dataset.');
  };

  // --- Navigation Items per Role ---
  const navItems =
    role === 'committee'
      ? [
          { id: 'overview', label: 'Overview', icon: LayoutDashboard, active: committeeTab === 'overview', onClick: () => setCommitteeTab('overview') },
          { id: 'intake', label: 'WhatsApp intake', icon: MessageCircle, active: committeeTab === 'intake', onClick: () => setCommitteeTab('intake'), count: intakeMessages.length > 0 ? intakeMessages.length : undefined },
          { id: 'incidents', label: 'Incidents', icon: GitMerge, active: committeeTab === 'incidents', onClick: () => setCommitteeTab('incidents'), count: incidentSuggestions.length + incidents.length, alert: incidentSuggestions.length > 0 },
          { id: 'issues', label: 'All issues', icon: ClipboardList, active: committeeTab === 'issues', onClick: () => setCommitteeTab('issues'), count: issues.length },
          { id: 'escalations', label: 'Escalation queue', icon: AlertTriangle, active: committeeTab === 'escalations', onClick: () => setCommitteeTab('escalations'), count: escalationCount, alert: escalationCount > 0 },
          { id: 'insights', label: 'Insights', icon: BarChart3, active: committeeTab === 'insights', onClick: () => setCommitteeTab('insights') },
          { id: 'activity', label: 'Activity log', icon: Activity, active: committeeTab === 'activity', onClick: () => setCommitteeTab('activity') },
        ]
      : role === 'resident'
        ? [
            { id: 'issues', label: 'My issues', icon: Home, active: residentTab === 'issues', onClick: () => setResidentTab('issues'), count: residentVerifyCount > 0 ? residentVerifyCount : undefined, alert: residentVerifyCount > 0 },
            { id: 'passes', label: 'Visitor passes', icon: QrCode, active: residentTab === 'passes', onClick: () => setResidentTab('passes') },
          ]
        : [
            { id: 'tasks', label: 'Assigned tasks', icon: Wrench, active: operationsTab === 'tasks', onClick: () => setOperationsTab('tasks') },
            { id: 'gate', label: 'Gate pass check', icon: ShieldCheck, active: operationsTab === 'gate', onClick: () => setOperationsTab('gate') },
          ];

  const sidebarMarkup = (
    <div className="flex flex-col h-full">
      {/* Brand Wordmark */}
      <div className="px-5 py-5 border-b border-[#E2E8E5]">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            setSelectedIssueId(null);
            setShowLanding(true);
            window.scrollTo({ top: 0 });
          }}
          className="text-left group w-full"
          title="Back to landing page"
        >
          <div className="font-display text-xl font-bold tracking-tight text-[#141C19] group-hover:text-[#0F5C4D] transition-colors">
            LoopSociety
          </div>
        </button>
      </div>

      {/* Role Switcher */}
      <div className="px-3 py-3 border-b border-[#E2E8E5] space-y-1.5">
        <div className="px-2 text-[11px] font-medium text-[#6E7B76]">Workspace</div>
        <div className="grid grid-cols-1 gap-0.5">
          {[
            { id: 'committee' as UserRole, label: 'Committee', icon: Users },
            { id: 'resident' as UserRole, label: 'Resident', icon: Home },
            { id: 'operations' as UserRole, label: 'Operations & Security', icon: Wrench },
          ].map((item) => {
            const Icon = item.icon;
            const active = role === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => switchRole(item.id)}
                className={`w-full text-left px-2.5 py-2 rounded-md transition-colors flex items-center gap-2.5 ${
                  active
                    ? 'bg-[#0F5C4D] text-white'
                    : 'text-[#141C19] hover:bg-[#EFF3F1]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 opacity-90" />
                <span className="text-xs font-medium leading-tight truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Role Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                item.onClick();
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                item.active
                  ? 'bg-[#EFF3F1] text-[#141C19]'
                  : 'text-[#4A5752] hover:bg-[#F6F8F7] hover:text-[#141C19]'
              }`}
            >
              <span className="inline-flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${item.active ? 'text-[#0F5C4D]' : 'text-[#6E7B76]'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.count !== undefined && (
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    item.alert ? 'text-[#B91C1C] font-semibold' : 'text-[#6E7B76]'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active Profile & Reset Demo Data */}
      <div className="px-4 py-4 border-t border-[#E2E8E5] space-y-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {currentUser.avatarUrl ? (
            <img
              src={currentUser.avatarUrl}
              alt={currentUser.name}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-[#E2E8E5] shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#E7F1EE] text-[#0F5C4D] text-xs font-semibold flex items-center justify-center shrink-0">
              {currentUser.initials}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#141C19] truncate">{currentUser.name}</div>
            <div className="text-[11px] text-[#6E7B76] truncate">{SOCIETY_INFO.name}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setResetModalOpen(true)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-medium text-[#4A5752] border border-[#E2E8E5] rounded-md hover:bg-[#F6F8F7] hover:text-[#141C19] transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          Reset demo data
        </button>
      </div>
    </div>
  );

  if (showLanding) {
    return (
      <LandingPage
        issues={issues}
        onEnterWorkspace={handleEnterWorkspace}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F6F8F7] text-[#141C19]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-[#E2E8E5] sticky top-0 h-screen">
        {sidebarMarkup}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#141C19]/40"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] bg-white h-full shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute right-3 top-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-md bg-white text-[#141C19]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarMarkup}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 bg-white border-b border-[#E2E8E5]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-1.5 -ml-1.5 rounded-md text-[#141C19] hover:bg-[#EFF3F1]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedIssueId(null);
                setShowLanding(true);
                window.scrollTo({ top: 0 });
              }}
              className="font-display font-bold text-base text-[#141C19] hover:text-[#0F5C4D] transition-colors whitespace-nowrap"
            >
              LoopSociety
            </button>
          </div>
          <span className="text-xs font-medium text-[#0F5C4D] capitalize whitespace-nowrap">
            {role === 'operations' ? 'Ops & Security' : role}
          </span>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1360px] w-full mx-auto">
          {role === 'resident' && (
            <ResidentWorkspace
              activeTab={residentTab}
              onTabChange={setResidentTab}
              resident={DEMO_USERS.resident}
              issues={issues}
              incidents={incidents}
              visitorPasses={visitorPasses}
              onSelectIssue={setSelectedIssueId}
              onOpenReportModal={() => setReportModalOpen(true)}
              onCreatePass={handleCreatePass}
              onRevokePass={handleRevokePass}
            />
          )}

          {role === 'committee' && (
            <CommitteeWorkspace
              activeTab={committeeTab}
              onTabChange={setCommitteeTab}
              issues={issues}
              incidents={incidents}
              incidentSuggestions={incidentSuggestions}
              dismissedSuggestionCount={
                allIncidentSuggestions.length - incidentSuggestions.length
              }
              intakeMessages={intakeMessages}
              onSelectIssue={setSelectedIssueId}
              onQuickEscalate={handleQuickEscalate}
              onQuickAssign={handleQuickAssign}
              onIngestMessages={handleIngestMessages}
              onClearMessages={handleClearIntakeMessages}
              onApproveSuggestion={handleApproveSuggestion}
              onDismissSuggestion={handleDismissSuggestion}
              onRestoreDismissedSuggestions={handleRestoreDismissedSuggestions}
              onUpdateIncident={handleUpdateIncident}
              onPostIncidentUpdate={handlePostIncidentUpdate}
            />
          )}

          {role === 'operations' && (
            <OperationsWorkspace
              activeTab={operationsTab}
              onTabChange={setOperationsTab}
              activeStaffId={activeOpsStaffId}
              onChangeStaff={setActiveOpsStaffId}
              issues={issues}
              incidents={incidents}
              visitorPasses={visitorPasses}
              onSelectIssue={setSelectedIssueId}
              onQuickStart={(id) =>
                handleOpsUpdate(id, 'IN_PROGRESS', 'Started on-site work.')
              }
              onVerifyPass={handleVerifyPass}
              onCheckoutPass={handleCheckoutPass}
            />
          )}
        </main>
      </div>

      {/* Issue Detail Slide-Over Drawer */}
      <IssueDetailDrawer
        key={selectedIssue?.id || 'empty'}
        issue={selectedIssue}
        role={role}
        currentUser={currentUser}
        onClose={() => setSelectedIssueId(null)}
        onAddComment={handleAddComment}
        onAddEvidence={handleAddEvidence}
        onResidentVerify={handleResidentVerify}
        onResidentReopen={handleResidentReopen}
        onCommitteeUpdate={handleCommitteeUpdate}
        onOpsUpdate={handleOpsUpdate}
      />

      {/* Smart Report Issue Modal */}
      <ReportIssueModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        resident={DEMO_USERS.resident}
        existingIssues={issues}
        onSelectExisting={(issueId) => setSelectedIssueId(issueId)}
        onSubmit={handleCreateIssue}
      />

      {/* Reset Demo Data Confirmation Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset demo data?"
        subtitle="This will clear your local edits and restore the original Silver Oak Residency sample dataset."
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs text-[#4A5752]">
          <p>
            All newly reported tickets, status changes, comments, and visitor passes stored in your browser will be replaced with the default 23 sample issues and 5 visitor passes.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8E5]">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="px-3 py-2 text-[#4A5752]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="px-4 py-2 font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-md"
            >
              Reset dataset
            </button>
          </div>
        </div>
      </Modal>

      {/* Non-intrusive Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#141C19] text-white text-xs font-medium shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
