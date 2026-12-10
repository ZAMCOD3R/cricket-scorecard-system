# Database Schema

## Overview

The Cricket Scorecard System uses PostgreSQL (hosted via Supabase) as its primary data store. The schema is designed around the principle that **ball-by-ball event data is the source of truth** for all derived cricket statistics.

## Entity Relationship Overview

```
Academy
  └── Users (academy staff, scorers, admins)
  └── Tournament
        └── TournamentTeam
        └── TournamentStanding
        └── Match
              └── Toss
              └── Innings
                    └── BallEvent (Source of Truth)
                          └── Wicket
              └── Partnership
              └── MatchPlayingXI
  └── Team
        └── TeamPlayer
  └── Player
  └── AuditLog
```

## Conceptual Entities

The following entities have been identified for the system. Detailed column-level schema will be designed during the relevant implementation phase.

### 1. Academy

Represents a cricket academy — the top-level organizational unit.

- Academy identity and configuration
- Multi-academy support is Phase 2+ scope

### 2. Users

Users within an academy with role-based access.

- Managed via Supabase Auth for authentication
- Application-level roles: Admin, Scorer, Viewer
- Authorization enforced at the backend

### 3. Tournament

A cricket tournament organized by the academy.

- Tournament configuration (format, overs, teams, etc.)
- Status tracking (upcoming, in-progress, completed)

### 4. Team

A cricket team registered with the academy.

- Team identity and metadata
- Linked to players via TeamPlayer

### 5. Player

An individual cricket player registered with the academy.

- Player profile and metadata (name, jersey number, role, batting/bowling style, status)
- Statistics are derived from ball events, not stored independently
- Indexed for efficient analytics aggregation

### 6. TournamentTeam

Junction entity linking teams to tournaments.

- Tracks which teams participate in which tournaments

### 7. TeamPlayer

Junction entity linking players to teams.

- Tracks team roster membership

### 8. Match

A cricket match within a tournament.

- Match configuration (overs, teams, venue, date)
- Match status tracking
- `public_token` (VARCHAR(64) UNIQUE NOT NULL): Unpredictable, cryptographic token for public live spectator access and QR code routing
- Linked to innings, toss, playing XI


### 9. MatchPlayingXI

The playing eleven for each team in a match.

- Links players to a specific match
- Batting order, roles (captain, keeper, etc.)

### 10. Toss

Toss details for a match.

- Winner
- Decision (bat/field)

### 11. Innings

An innings within a match.

- Batting team, bowling team
- Innings number and status
- Target (for second innings)

### 12. BallEvent

**The critical source-of-truth entity.**

Every delivery bowled is recorded as a ball event. All derived statistics (scorecards, averages, strike rates, economy rates, NRR, partnerships, fall of wickets) are calculated from ball events.

- Over and ball number
- Batter, bowler, non-striker
- Runs scored (batter runs, extras breakdown)
- Delivery type (legal, wide, no-ball)
- Extra type and runs
- Wicket reference (if applicable)
- Timestamp and sequence

### 13. Wicket

Details of a wicket taken.

- Dismissal type (bowled, caught, LBW, run out, stumped, etc.)
- Dismissed batter
- Bowler (if credited)
- Fielder(s) involved
- Linked to the ball event

### 14. Partnership

Batting partnership records.

- Partnership participants
- Runs and balls
- Can be derived from ball events

### 15. TournamentStanding

Tournament points table.

- Matches played, won, lost, drawn, tied, no-result
- Points
- Net Run Rate
- Derived from match results

### 16. AuditLog

Audit trail for significant operations.

- User, action, entity, timestamp
- Before/after state for critical changes
- Essential for scoring corrections and accountability

## Schema Design Principles

1. **Ball events are the source of truth** — derived statistics must be calculable from ball events.
2. **Referential integrity** — foreign keys and constraints enforce data relationships.
3. **No duplicated sources of truth** — statistics are derived, not independently maintained.
4. **Audit trail** — significant operations are logged for accountability.
5. **Migration-friendly** — schema supports incremental, non-destructive migrations.
6. **Indexed for query patterns** — indexes will be designed based on actual query needs.

## Detailed Schema

To be completed during Phase 1A (Foundation) and refined through subsequent phases.

Column-level definitions, constraints, indexes, and migration scripts will be documented as they are implemented.
