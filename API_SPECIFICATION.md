# API Specification

## Overview

The Cricket Scorecard System exposes a RESTful API served by the NestJS backend. All API endpoints follow consistent conventions for routing, authentication, authorization, request/response formatting, and error handling.

## Base URL

```
/api/v1
```

All API routes are prefixed with `/api/v1`.

## API Conventions

### HTTP Methods

| Method | Usage |
|---|---|
| GET | Retrieve resources |
| POST | Create resources |
| PUT | Full update of a resource |
| PATCH | Partial update of a resource |
| DELETE | Delete a resource |

### Content Type

- Request body: `application/json`
- Response body: `application/json`

### Authentication

- Authentication is handled via Supabase Auth.
- Authenticated requests must include a valid JWT token in the `Authorization` header:

```
Authorization: Bearer <token>
```

- The backend validates the token on every request to protected endpoints.

### Authorization

- Role-based access control (RBAC) is enforced at the backend.
- Roles: Admin, Scorer, Viewer.
- Authorization is enforced at the service layer — not merely at the UI level.
- A hidden button is NOT authorization.

### Public Endpoints

- Certain endpoints (e.g., live scoreboard data) are publicly accessible without authentication.
- Public endpoints are explicitly marked and provide read-only access.

## Response Format

### Success Response

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2024-01-01T00:00:00.000Z"
  }
}
```

For paginated responses:

```json
{
  "success": true,
  "data": [ ... ],
  "meta": {
    "timestamp": "2024-01-01T00:00:00.000Z",
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "totalItems": 100,
      "totalPages": 5
    }
  }
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error message",
    "details": [ ... ]
  },
  "meta": {
    "timestamp": "2024-01-01T00:00:00.000Z"
  }
}
```

### HTTP Status Codes

| Code | Meaning |
|---|---|
| 200 | OK — Successful request |
| 201 | Created — Resource created successfully |
| 400 | Bad Request — Invalid input |
| 401 | Unauthorized — Authentication required or invalid |
| 403 | Forbidden — Insufficient permissions |
| 404 | Not Found — Resource does not exist |
| 409 | Conflict — Resource conflict (e.g., duplicate) |
| 422 | Unprocessable Entity — Validation failed |
| 500 | Internal Server Error — Unexpected server failure |

## Core Endpoint Concept — Ball Event

The central scoring endpoint records ball-by-ball events:

```
POST /api/v1/matches/:matchId/innings/:inningsId/ball-events
```

This endpoint:

- Accepts a single ball event payload.
- Validates the event against cricket rules.
- Persists the ball event.
- Triggers recalculation of derived statistics.
- Returns updated match state.

Supporting operations:

```
DELETE /api/v1/matches/:matchId/innings/:inningsId/ball-events/:ballEventId   (Undo)
PUT    /api/v1/matches/:matchId/innings/:inningsId/ball-events/:ballEventId   (Edit + Recalculate)
```

## Planned API Resource Groups

Detailed endpoint specifications will be defined during the relevant implementation phases.

| Resource Group | Description | Phase |
|---|---|---|
| Auth | Login, logout, session | Phase 1A |
| Academy | Academy management | Phase 1A |
| Users | User management | Phase 1A |
| Teams | Team CRUD | Phase 1A |
| Players | Player CRUD | Phase 1A |
| Tournaments | Tournament management | Phase 1C |
| Matches | Match management | Phase 1B |
| Innings | Innings management | Phase 1B |
| Ball Events | Ball-by-ball scoring | Phase 1B |
| Scorecards | Derived scorecards | Phase 1B |
| Statistics | Player/team statistics | Phase 1D |
| Live Score | Public live scoreboard | Phase 1E |
| AI Analyst | AI analysis endpoints | Phase 1F |

## Tournament Management Endpoints (Phase 1C)

| Method | Endpoint | Description | Auth Required | Min Role |
|---|---|---|---|---|
| POST | `/api/v1/tournaments` | Create a new tournament | Yes | Admin |
| GET | `/api/v1/tournaments` | List all tournaments | No | Public |
| GET | `/api/v1/tournaments/:id` | Get tournament details | No | Public |
| PATCH | `/api/v1/tournaments/:id` | Update tournament configuration | Yes | Admin |
| POST | `/api/v1/tournaments/:id/teams` | Register team into tournament | Yes | Admin |
| GET | `/api/v1/tournaments/:id/teams` | List participating teams | No | Public |
| POST | `/api/v1/tournaments/:id/fixtures` | Generate round-robin league fixtures | Yes | Admin |
| GET | `/api/v1/tournaments/:id/fixtures` | Get tournament fixtures | No | Public |
| PATCH | `/api/v1/tournaments/:id/fixtures/:matchId` | Assign venue/scorer to fixture | Yes | Admin |
| POST | `/api/v1/tournaments/:id/process-match-result/:matchId` | Consume verified match result & update standings | Yes | Admin/Scorer |
| GET | `/api/v1/tournaments/:id/standings` | Get official points table & NRR | No | Public |
| POST | `/api/v1/tournaments/:id/standings/rebuild` | Deterministically rebuild standings | Yes | Admin |
| GET | `/api/v1/tournaments/:id/qualification` | Get qualified seeds (Top 4) | No | Public |
| POST | `/api/v1/tournaments/:id/knockout` | Generate knockout bracket (Semis & Final) | Yes | Admin |
| GET | `/api/v1/tournaments/:id/knockout` | Get knockout bracket status & champion | No | Public |

## Player Analytics & Historical Records Endpoints (Phase 1D)

| Method | Endpoint | Description | Auth Required | Min Role |
|---|---|---|---|---|
| GET | `/api/v1/players` | List players with search, role, status filters | No | Public |
| GET | `/api/v1/players/:id` | Get player profile & basic details | No | Public |
| GET | `/api/v1/players/:id/stats` | Get verified career batting & bowling analytics | No | Public |
| GET | `/api/v1/players/:id/history` | Get match-by-match player performance history | No | Public |
| GET | `/api/v1/players/:id/tournaments` | Get tournament-by-tournament breakdown | No | Public |
| POST | `/api/v1/players/rebuild` | Deterministically recalculate player statistics | Yes | Admin |
| GET | `/api/v1/tournaments/:id/player-stats` | Get player statistics isolated to tournament | No | Public |
| GET | `/api/v1/tournaments/:id/leaderboards` | Get official 10 tournament leaderboards with tie-breaks | No | Public |
| GET | `/api/v1/tournaments/:id/history` | Get completed tournament archive & champion | No | Public |
| GET | `/api/v1/matches` | Search historical matches with multi-criteria filters | No | Public |
| GET | `/api/v1/matches/:id` | Get match summary and details | No | Public |
| GET | `/api/v1/matches/:id/scorecard` | Get authoritative derived Phase 1B scorecard | No | Public |
| POST | `/api/v1/matches` | Schedule/create new match | Yes | Scorer/Admin |

## Live QR Scoreboard & Public Spectator View Endpoints (Phase 1E)

| Method | Endpoint | Description | Auth Required | Min Role |
|---|---|---|---|---|
| GET | `/api/v1/public/matches/:publicToken` | Get public live scoreboard and match state (spectator safe DTO) | No | Public |

### Public Scoreboard Response Schema (`GET /api/v1/public/matches/:publicToken`)
- **Metadata**: `publicToken`, `matchId`, `tournamentId`, `stage`, `venue`, `date`, `matchStatus`, `oversLimit`, `winnerId`, `winMargin`, `teams` ({ id, name, shortName, logoUrl })
- **Current Innings (when LIVE)**:
  - `inningsNumber`, `battingTeamId`, `bowlingTeamId`, `totalRuns`, `wickets`, `oversDisplay` (cricket legal overs, e.g. `14.2`), `currentRunRate`
  - `target`, `runsRequired`, `ballsRemaining`, `requiredRunRate` (when chasing)
  - `batters`: Striker and non-striker names, runs, balls, 4s, 6s, strike rate, `onStrike` flag
  - `bowler`: Current bowler name, overs, maidens, runs conceded, wickets, economy
  - `recentDeliveries`: Array of authoritative deliveries formatted with cricket notation (`0`, `1`, `4`, `6`, `W`, `Wd`, `Nb`, `B`, `Lb`)
  - `lastOver`: Structured over breakdown
  - `extras`: Detailed breakdown (`wides`, `noBalls`, `byes`, `legByes`, `total`)
- **Completed Scorecard (when COMPLETED)**: Authoritative Phase 1D match scorecard with batting, bowling, fall of wickets, and innings totals.
- **Security Constraints**: Zero admin IDs, zero scorer credentials, no mutation access, strictly read-only.


## Input Validation

- All inputs are validated at the API layer before reaching business logic.
- Validation errors return 400 or 422 with descriptive error details.
- The backend never trusts client-side validation alone.

## Rate Limiting

To be defined during Phase 1H (Deployment).

## Versioning

- API versioning is handled via URL path (`/api/v1`).
- Breaking changes require a new version (`/api/v2`).
