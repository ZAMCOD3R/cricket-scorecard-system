# System Architecture

## Overview

The Cricket Scorecard System follows a layered architecture with clear separation of concerns between the frontend presentation layer, the backend business-logic layer, and the database persistence layer.

## High-Level Architecture

```
┌─────────────────────────────────────────┐
│           Next.js Frontend              │
│     (React, TypeScript, Tailwind)       │
└──────────────────┬──────────────────────┘
                   │ REST API
                   ▼
┌─────────────────────────────────────────┐
│           NestJS REST API               │
│         (Node.js, TypeScript)           │
│              /api/v1                    │
└──────────────────┬──────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────┐
│          Business Services              │
│    (Validation, Authorization, Logic)   │
└──────────────────┬──────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────┐
│        Cricket Scoring Engine           │
│   (Deterministic, Testable, Domain)     │
└──────────────────┬──────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────┐
│       PostgreSQL / Supabase             │
│   (Auth, Realtime, Storage, Database)   │
└─────────────────────────────────────────┘
```

## Data Flow — Scoring Pipeline

```
Ball Events (Source of Truth)
        │
        ▼
Scoring Engine (Deterministic Calculation)
        │
        ▼
Verified Statistics
        │
        ├──▶ Scorecards
        ├──▶ Analytics
        ├──▶ Tournament Data (Standings, NRR)
        ├──▶ Live Score (Supabase Realtime)
        └──▶ AI Analyst Context
```

## Architectural Principles

### 1. Ball Events as Source of Truth

Ball-by-ball event data is the authoritative source for all cricket statistics. Derived statistics (scorecards, averages, strike rates, NRR, tournament standings) are calculated from ball events.

Derived statistics must **never** become an independent, manually maintained source of truth.

### 2. Backend as Business Logic Authority

The NestJS backend is the authoritative layer for all business logic, including:

- Cricket scoring calculations
- Tournament management
- Authorization enforcement
- Data validation
- Statistical derivation

The frontend must not become the source of truth for cricket calculations.

### 3. Separation of Concerns

| Layer | Responsibility |
|---|---|
| Frontend | UI rendering, user interaction, display formatting |
| API | Request routing, input validation, response formatting |
| Business Services | Authorization, orchestration, business rules |
| Scoring Engine | Cricket-specific calculations, deterministic logic |
| Database | Persistence, referential integrity, audit trail |

### 4. Security by Design

- Authentication via Supabase Auth
- Authorization enforced at the backend service layer
- Role-based access control (RBAC)
- Server-side permission checks on every mutating operation
- Input validation at both API and service layers
- No reliance on frontend-only security

### 5. Testability

- The Scoring Engine is a pure, deterministic module — fully unit-testable
- Business services are testable with mocked dependencies
- API endpoints are integration-testable
- E2E tests validate complete user workflows

### 6. Realtime Architecture

- Supabase Realtime provides live score updates to public scoreboard clients
- No polling — WebSocket-based push
- Public scoreboard requires no authentication

## Component Overview

### Frontend (Next.js)

- Scorer dashboard and interface
- Tournament management views
- Match scorecards and statistics
- Admin panel
- Public live scoreboard (QR-accessible)

### Backend (NestJS)

- RESTful API (`/api/v1`)
- Authentication middleware
- Authorization guards
- Cricket Scoring Engine
- Tournament Engine
- Statistics derivation
- AI Analyst integration point

### Database (PostgreSQL / Supabase)

- Relational data model
- Referential integrity via constraints and foreign keys
- Ball event storage (source of truth)
- Audit logging
- Supabase-managed auth tables

### Supabase Platform Services

| Service | Purpose |
|---|---|
| Supabase Auth | User authentication and session management |
| Supabase Realtime | Live score push to public scoreboard |
| Supabase Storage | Optional file storage (logos, images) |
| Supabase Database | Hosted PostgreSQL |

## Analytics & Historical Records Architecture (Phase 1D)

Phase 1D builds an analytical aggregation and historical records layer directly on top of verified Phase 1B (Scoring Engine) and Phase 1C (Tournament Engine) data without duplicating scoring logic or creating separate sources of truth.

```
Ball Events (Authoritative Source of Truth)
        │
        ▼
Scoring Engine (Phase 1B Deterministic State)
        │
        ▼
Verified Innings & Match Results
        │
        ▼
Analytics Engine (Pure Domain Layer — Invariant Checked)
        │
        ├──▶ Career Batting Analytics (Runs / Dismissals, Strike Rate, Boundaries)
        ├──▶ Career Bowling Analytics (Credited Wickets, Bowler Runs, Economy, Best Bowling)
        ├──▶ Match Performance & Multi-Criteria Filtered History
        ├──▶ Tournament Analytics & 10 Deterministic Leaderboards
        └──▶ Lightweight Native SVG Visualizations
```

### Invariants & Mathematical Rules

1. **Batting Average**: `Runs / Dismissals`. If dismissals is 0, average is `null` (not infinity or runs/innings).
2. **Strike Rate**: `(Runs / Balls Faced) * 100`.
3. **Credited Wickets**: Only credited wickets (Bowled, Caught, LBW, Stumped, Hit Wicket) count toward bowler wickets. Run outs, obstructing field, timed out, and retired out are not bowler wickets.
4. **Bowler Runs Conceded**: Byes and leg-byes are excluded from bowler runs conceded (they count as team extras).
5. **Leaderboard Tie-Breaks**: Explicit, deterministic tie-breakers (e.g., lower balls faced for runs, higher wickets then lower runs for best bowling).
6. **Deterministic Rebuild**: Full recalculation available on-demand via `POST /api/v1/players/rebuild`.

## Live QR Scoreboard & Realtime Spectator Architecture (Phase 1E)

Phase 1E introduces a public spectator layer for live scoreboards and match-specific QR access while strictly preserving backend scoring authority.

```
       SCORER CONSOLE
             │
             ▼
  Phase 1B Scoring API (Protected)
             │
             ▼
Deterministic Cricket Scoring Engine (Authoritative State)
             │
             ▼
  Innings & Match Persistence (PostgreSQL)
             │
             ▼
Backend Broadcast (`match_${publicToken}`)
             │
             ├──▶ Supabase Realtime WebSocket Push
             │            │
             │            ▼
             │   Public Spectator Web App (/live/[publicToken])
             │            │
             └──▶ Controlled Polling Fallback (Zero data loss / Reconciliation)
```

### Key Principles & Invariants:
1. **Zero Scoring Computation in Client**: The client/realtime layer never computes cricket scores. All runs, wickets, overs, targets, RRRs, extras, and results originate strictly from the backend scoring engine.
2. **Cryptographic Public Tokens**: Every match is assigned an unpredictable, secure token (`m_live_...`). Public spectators access matches solely via `/live/[publicToken]`.
3. **Strict Multi-Match Isolation**: Realtime channels are scoped to `match_${publicToken}`. Viewers of Match A never receive events or state from Match B.
4. **Persistent Stable URL & QR**: The same public URL and QR code resolve throughout the entire match lifecycle: Scheduled (`Match Scheduled`) -> Live (`Live Scoreboard`) -> Completed (`Authoritative Final Scorecard & Result`).
5. **Connection UX & Fallback**: Three-tier status (`LIVE`, `RECONNECTING`, `STALE`). On connection drop or reconnection, client fetches the latest verified state from `GET /api/v1/public/matches/:publicToken` without fabricating numbers.
6. **Security & RLS**: Public viewers are strictly read-only. Mutation endpoints (POST ball, undo, strike change, finalize) reject unauthenticated requests. Database RLS restricts public queries to non-sensitive fields.

## Deployment Architecture

To be defined during Phase 1H (Deployment).

## Future Considerations

- Offline-first architecture (Phase 2+)
- Mobile-native clients (Phase 2+)
- Multi-academy federation (Phase 2+)
- Advanced AI pipelines (Phase 3+)

These are out of scope for Phase 1 and documented here only for architectural awareness.
