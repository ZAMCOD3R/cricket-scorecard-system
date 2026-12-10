# Cricket Scorecard System

A desktop/laptop-first web application for local cricket academies, providing digital cricket scoring, tournament management, player statistics, historical records, and post-match analysis.

## Current Development Phase

**Phase 0 — Foundation (Complete)**

The foundational environment has been established:

- Next.js 16 frontend with React 19, TypeScript, and Tailwind CSS v4
- NestJS 12 backend with TypeScript and `GET /api/v1/health` endpoint
- Testing infrastructure (Vitest for backend)
- Linting (ESLint for frontend, oxlint for backend)
- Supabase CLI available for local development tooling

Application business features (scoring, tournaments, analytics) have not yet been implemented.

## Development Commands

```bash
# Install all dependencies
npm run install:all

# Run frontend development server (http://localhost:3000)
npm run dev:frontend

# Run backend development server (http://localhost:3001)
npm run dev:backend

# Build
npm run build:frontend
npm run build:backend

# TypeScript checks
npm run typecheck:frontend

# Lint
npm run lint:frontend
npm run lint:backend

# Tests
npm run test:backend
npm run test:backend:e2e
```


## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS |
| Backend | NestJS, Node.js, TypeScript |
| Database | PostgreSQL (Supabase) |
| Authentication | Supabase Auth |
| Realtime | Supabase Realtime |
| Storage | Supabase Storage |
| API | REST API (`/api/v1`) |
| Testing | Unit, Integration, E2E |
| Development | Google Antigravity |

## Repository Structure

```
Cricket-Scorecard-System/
├── frontend/                # Next.js frontend application
├── backend/                 # NestJS backend application
├── database/                # Database migrations and seeds
│   ├── migrations/
│   └── seeds/
├── tests/                   # Test suites
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/                    # Project documentation
│   ├── decisions/           # Architectural Decision Records
│   ├── testing/             # Testing strategies and plans
│   └── workflows/           # Development workflows
├── PROJECT_SPEC.md          # High-level project specification
├── PRODUCT_REQUIREMENTS.md  # Detailed product requirements
├── ARCHITECTURE.md          # System architecture
├── DATABASE_SCHEMA.md       # Database schema design
├── CRICKET_SCORING_RULES.md # Authoritative cricket scoring rulebook
├── API_SPECIFICATION.md     # REST API specification
├── AI_ANALYST_SPEC.md       # AI Cricket Match Analyst specification
├── DEVELOPMENT_ROADMAP.md   # Development phases and roadmap
└── ANTIGRAVITY_AGENT_RULES.md # Agent development rules
```

## Development Workflow

1. All development follows the phased roadmap defined in [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).
2. Each phase and task requires explicit approval before proceeding.
3. No scope expansion without approval.
4. Agent development rules are defined in [ANTIGRAVITY_AGENT_RULES.md](ANTIGRAVITY_AGENT_RULES.md).

## Key Documentation

- [PROJECT_SPEC.md](PROJECT_SPEC.md) — High-level project concept and goals
- [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md) — Detailed product requirements
- [ARCHITECTURE.md](ARCHITECTURE.md) — System architecture and design decisions
- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) — Database schema and entity relationships
- [CRICKET_SCORING_RULES.md](CRICKET_SCORING_RULES.md) — Authoritative cricket scoring rules
- [API_SPECIFICATION.md](API_SPECIFICATION.md) — REST API specification
- [AI_ANALYST_SPEC.md](AI_ANALYST_SPEC.md) — AI Match Analyst specification
- [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) — Development phases
- [ANTIGRAVITY_AGENT_RULES.md](ANTIGRAVITY_AGENT_RULES.md) — Agent rules and constraints

## Environment Setup

Copy `.env.example` to `.env.local` and fill in the required values:

```bash
cp .env.example .env.local
```

See `.env.example` for required environment variables.

## License

Private — All rights reserved.
