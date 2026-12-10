# Product Requirements

## Overview

This document captures the approved product requirements for the Cricket Scorecard System. Requirements are organized by feature area and mapped to development phases.

## Target Users

| Role | Description | Access Level |
|---|---|---|
| Academy Admin | Manages academy, tournaments, teams, users | Full administrative access |
| Scorer | Records ball-by-ball scoring during matches | Scoring and match management |
| Viewer | Views scorecards, statistics, and history | Read-only access |
| Spectator | Views live scoreboard via QR code | Public, unauthenticated |

## Functional Requirements

### FR-1: Academy Management

- FR-1.1: Academy profile and configuration
- FR-1.2: User management with role-based access (Admin, Scorer, Viewer)

**Phase:** 1A

### FR-2: Team Management

- FR-2.1: Create, read, update, delete teams
- FR-2.2: Assign players to teams
- FR-2.3: View team rosters

**Phase:** 1A

### FR-3: Player Management

- FR-3.1: Create, read, update, delete player profiles
- FR-3.2: Player metadata (name, role, batting/bowling style)

**Phase:** 1A

### FR-4: Match Management

- FR-4.1: Create matches with configuration (overs, teams, venue, date)
- FR-4.2: Record toss details
- FR-4.3: Set playing XI for each team
- FR-4.4: Manage match status (upcoming, live, completed)

**Phase:** 1B

### FR-5: Ball-by-Ball Scoring

- FR-5.1: Record each delivery as a ball event
- FR-5.2: Support all delivery types (legal, wide, no-ball, bye, leg-bye)
- FR-5.3: Record wickets with dismissal type and fielder details
- FR-5.4: Automatic strike rotation
- FR-5.5: Automatic over tracking
- FR-5.6: Undo last ball event
- FR-5.7: Edit previous ball event with full recalculation
- FR-5.8: Innings completion handling

**Phase:** 1B

### FR-6: Scorecard Display

- FR-6.1: Batting scorecard derived from ball events
- FR-6.2: Bowling scorecard derived from ball events
- FR-6.3: Extras breakdown
- FR-6.4: Fall of wickets
- FR-6.5: Partnership details

**Phase:** 1B

### FR-7: Tournament Management

- FR-7.1: Create and configure tournaments
- FR-7.2: Register teams for tournaments
- FR-7.3: Schedule matches within tournaments
- FR-7.4: Points table with NRR
- FR-7.5: Tournament standings and results

**Phase:** 1C

### FR-8: Statistics & Analytics

- FR-8.1: Player batting statistics (career and tournament)
- FR-8.2: Player bowling statistics (career and tournament)
- FR-8.3: Match history and scorecard archives
- FR-8.4: Leaderboards
- FR-8.5: Performance trends

**Phase:** 1D

### FR-9: Live QR Scoreboard

- FR-9.1: Generate QR code linking to live match scoreboard
- FR-9.2: Real-time score updates via WebSocket (Supabase Realtime)
- FR-9.3: No authentication required for spectators
- FR-9.4: Mobile-responsive public view

**Phase:** 1E

### FR-10: AI Cricket Match Analyst

- FR-10.1: Performance insights (batting, bowling, partnerships)
- FR-10.2: Match turning points identification
- FR-10.3: Momentum and phase analysis
- FR-10.4: "Ask Your Scorecard" conversational interface
- FR-10.5: AI operates on verified statistics only

**Phase:** 1F

## Non-Functional Requirements

### NFR-1: Security

- Authentication via Supabase Auth
- Role-based authorization enforced at the backend
- Server-side validation on all mutating operations
- No credentials in source code
- Environment variable-based configuration

### NFR-2: Performance

- Scorer interface must be responsive for real-time scoring
- Live scoreboard must update within acceptable latency
- Database queries must be optimized for common access patterns

### NFR-3: Data Integrity

- Ball event data is the source of truth
- Referential integrity enforced via database constraints
- Audit trail for significant operations

### NFR-4: Usability

- Desktop/laptop-first design
- Intuitive scorer interface for non-technical users
- Clear scorecard and statistics display

### NFR-5: Testability

- All scoring logic must be deterministic and unit-testable
- Critical paths must have integration and E2E test coverage

## Requirements Not Yet Approved

The following are identified as potential future requirements but are **not approved** for Phase 1:

- Mobile-native applications
- Offline mode
- Player self-registration
- Multi-academy federation
- Super Over scoring
- Video analysis
- Predictive analytics

These will be evaluated for Phase 2+.
