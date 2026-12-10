# Project Specification

## Project Name

Cricket Scorecard System

## Project Purpose

A web-based cricket score and tournament management system designed for local cricket academies. The system provides digital scoring, tournament management, player statistics, historical records, and post-match analysis through a desktop/laptop-first online interface.

## Target Audience

- Local cricket academies
- Academy administrators
- Scorers
- Coaches
- Players (view-only in Phase 1)
- Spectators (public live scoreboard)

## Core Capabilities

### 1. Digital Cricket Scoring

- Ball-by-ball scoring with a digital scorer interface
- Support for all standard delivery types (legal, wide, no-ball, bye, leg-bye)
- Wicket recording with dismissal types
- Undo and edit capabilities with full recalculation
- Innings management

### 2. Tournament Management

- Tournament creation and configuration
- Team registration and management
- Match scheduling
- Points table with Net Run Rate (NRR)
- Tournament standings

### 3. Player Statistics

- Batting statistics (runs, average, strike rate, boundaries, etc.)
- Bowling statistics (wickets, economy, average, best figures, etc.)
- Fielding statistics
- Career and tournament-level aggregation

### 4. Historical Records

- Complete match history
- Scorecard archives
- Statistical leaderboards
- Performance trends

### 5. Public Live Scoreboard

- QR-code-accessible live match score
- Real-time updates via Supabase Realtime
- No authentication required for spectators
- Mobile-friendly public view

### 6. Post-Match Analysis

- Detailed scorecards
- Partnership analysis
- Phase-wise breakdown
- Fall of wickets

### 7. AI Cricket Match Analyst (Phase 1 Enhancement)

- Performance insights
- Match turning points
- Momentum and phase analysis
- "Ask Your Scorecard" conversational interface
- AI operates on verified statistics only — never as the official scoring engine

## Platform

- **Primary:** Desktop / Laptop web browsers
- **Secondary:** Mobile browsers (public scoreboard, view-only)
- **Type:** Online web application

## Key Architectural Principle

Ball-by-ball event data is the **single source of truth** for all cricket statistics.

Derived statistics (scorecards, averages, strike rates, NRR, etc.) are calculated from ball events and must not become an independent, manually maintained source of truth.

## Out of Scope for Phase 1

- Native mobile applications
- Offline mode
- Player self-registration / login
- Multi-academy federation
- Super Over scoring
- Video analysis
- Predictive analytics
- Heatmaps

These are categorized as Phase 2+ future scope.
