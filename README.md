# LoopSociety

**From reporting an issue to getting it resolved.**

LoopSociety is a focused housing-society operations and issue-resolution platform built for Indian residential housing societies. Instead of bundling generic ERP modules (accounting, classifieds, social feeds), LoopSociety centres on a single differentiated workflow: the **Verified Resolution Loop**.

> An issue is never considered resolved simply because an administrator closes a ticket. Administrative completion is tracked separately from **resident-verified closure**.

---

## Key Features

### 1. Verified Resolution Loop
Every complaint follows an auditable lifecycle:

`REPORTED → TRIAGED → ASSIGNED → IN PROGRESS → AWAITING RESIDENT VERIFICATION → VERIFIED CLOSED`

Exception states preserve full accountability:
- `REOPENED` (when a resident rejects a premature or incomplete closure)
- `ESCALATED` (SLA breaches or unresolved recurring faults)
- `ON HOLD` (pending AGM approval, spare parts, or vendor quote)

Every transition, comment, and photo attachment records the actor, role, previous/new status, and timestamp.

### 2. Three Distinct Role-Based Interfaces
Use the **Demo workspace** switcher in the sidebar (no login required):
- **Committee Member (`Rajesh Deshmukh · Hon. Secretary`)**: Society-wide KPIs, Admin-vs-Resident closure breakdown, Recurring Issue Detection alerts, searchable issues ledger, dedicated Escalation Queue, Recharts operational insights, INR budget tracking, staff accountability table, and consolidated activity timeline.
- **Resident (`Ananya Kulkarni · Wing B-702`)**: Personalised dashboard with pending verification banner, Smart Report Issue modal (with offline rule-based auto-categorisation), photo evidence upload, Confirm Resolution (rating + feedback) or Reopen Issue workflow, and secondary QR Visitor Pass generator.
- **Security / Operations (`Mahesh Pawar`, `Suresh Nair`, `Vikram Singh`, `Dinesh Yadav`, `Rekha Devi`)**: Simplified mobile-first task queue with `≥ 44px` touch actions, proof-of-completion photo upload, submit-for-verification flow, and Gate Visitor Pass QR verification simulator.

### 3. Intelligence Without Mandatory AI Keys
- **Rule-based Triage Suggestion (`src/services/triageEngine.ts`)**: Parses informal resident descriptions (e.g. *"Water is leaking from the ceiling near my kitchen"*) and suggests Category, Priority, Department, Assignee, Target SLA, and INR cost estimate with zero API keys required.
- **Recurring Issue Detection (`src/services/intelligence.ts`)**: Automatically clusters complaints sharing the same Wing and Category (e.g. multiple Wing B plumbing riser leaks) so the committee fixes root causes rather than symptoms.
- **Follow-up & SLA Tracking**: Flags approaching deadlines (≤ 48 hrs) and overdue issues directly into the Escalation Queue.

### 4. Secondary Visitor Pass Demo
Residents can generate temporary visitor passes with a unique code and scannable SVG QR code (`qrcode.react`). Security staff can verify codes, simulate scans, check visitors in, and mark exits.

---

## Project Structure

```text
src/
├── assets/images/                 # Bundled documentary photos & portraits
├── components/
│   ├── committee/
│   │   ├── CommitteeWorkspace.tsx # Overview, ledger, escalations, Recharts insights, activity log
│   │   └── IncidentsPanel.tsx     # SocietySignal approval queue, grouped incidents & operational summary
│   ├── intake/
│   │   └── WhatsAppIntakeWorkspace.tsx # WhatsApp Integration — Simulation Mode UI
│   ├── operations/
│   │   └── OperationsWorkspace.tsx# Mobile-first task cards, assigned incidents & gate QR pass verifier
│   ├── resident/
│   │   └── ResidentWorkspace.tsx  # Resident portal, verify banner & QR pass generator
│   ├── shared/
│   │   ├── IssueDetailDrawer.tsx  # Role-aware detail view, timeline, comments & handover slip
│   │   └── ReportIssueModal.tsx   # Complaint form with rule-based triage & duplicate detection
│   └── ui/
│       ├── Modal.tsx              # Accessible dialog & slide-over drawer
│       ├── StatusDisplay.tsx      # Status, priority, SLA indicators & resilient image wrapper
│       └── VerifiedLoopStepper.tsx# Core resolution loop stepper visual
├── data/
│   └── seedData.ts                # 23 sample Indian society issues, 5 staff, 5 visitor passes
├── services/
│   ├── imageUtils.ts              # Client-side image compression & unique ID helper
│   ├── incidentIntelligence.ts    # Related-report grouping suggestions & operational summary generator
│   ├── ingestionAdapter.ts        # Decoupled MessageIngestionAdapter & SimulatedWhatsAppAdapter
│   ├── intelligence.ts            # SLA state, recurring clusters, duplicate detection, handover slips, insights
│   ├── repository.ts              # Swappable storage interface backed by localStorage
│   └── triageEngine.ts            # Offline rule-based complaint categorisation engine
├── types/
│   └── domain.ts                  # TypeScript domain interfaces & constants
├── App.tsx                        # Main shell, role switcher & workflow state mutations
├── index.css                      # Tailwind v4 theme tokens & typography
└── main.tsx                       # React entry point
```

---

## Running Locally After Export

This application is completely portable and requires **no backend, database, API keys, or cloud platform** to run.

### Prerequisites
- Node.js 18+ and npm

### Setup & Run
```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. All changes persist in `localStorage` across refreshes. Use **Reset demo data** in the sidebar footer at any time to restore the original sample dataset.

### Production Build
```bash
npm run build
npm run preview
```

---

## Replacing `localStorage` with a Backend

All persistence passes through the `LoopSocietyRepository` interface in `src/services/repository.ts`. To connect Supabase, Firebase, or a REST API, implement that interface and export your adapter from `src/services/repository.ts` without rewriting the UI components.

---

## Optional Dependencies & Environment Configuration

No environment variables are required for standard local operation. The project template includes `@google/genai`, `express`, `dotenv`, `tsx`, and `@types/express` in `package.json`, which are not imported by the current client-only app and can safely remain installed or be removed after export. If you later add an optional server-side Gemini endpoint to enhance `suggestTriage()`, place `GEMINI_API_KEY` in a server-side `.env` file and never expose API keys in client-side code.
