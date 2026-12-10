-- ==============================================
-- Cricket Scorecard & Tournament Management System
-- Initial Database Migration - Phase 1A Foundation
-- ==============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================
-- Custom Enum Types
-- ==============================================
CREATE TYPE user_role AS ENUM ('ADMIN', 'SCORER', 'PLAYER', 'VIEWER');
CREATE TYPE tournament_format AS ENUM ('LEAGUE', 'KNOCKOUT', 'T20');
CREATE TYPE tournament_status AS ENUM ('UPCOMING', 'ONGOING', 'COMPLETED');
CREATE TYPE match_status AS ENUM ('UPCOMING', 'LIVE', 'COMPLETED', 'ABANDONED');
CREATE TYPE toss_decision AS ENUM ('BAT', 'FIELD');
CREATE TYPE innings_status AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');
CREATE TYPE delivery_type AS ENUM ('LEGAL', 'WIDE', 'NO_BALL', 'DEAD_BALL');
CREATE TYPE extra_type AS ENUM ('WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY');
CREATE TYPE dismissal_type AS ENUM (
  'BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED',
  'HIT_WICKET', 'HANDLED_BALL', 'OBSTRUCTING_FIELD', 'TIMED_OUT', 'RETIRED'
);

-- ==============================================
-- 1. Academies Table
-- ==============================================
CREATE TABLE academies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(50),
  address TEXT,
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================
-- 2. Users Table (Linked to Supabase Auth)
-- ==============================================
CREATE TABLE users (
  id UUID PRIMARY KEY, -- Supabase Auth User ID
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE RESTRICT,
  role user_role NOT NULL DEFAULT 'VIEWER',
  full_name VARCHAR(255),
  email VARCHAR(255) UNIQUE,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================
-- 3. Tournaments Table
-- ==============================================
CREATE TABLE tournaments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE RESTRICT,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  format tournament_format NOT NULL DEFAULT 'T20',
  max_teams INT,
  overs_per_innings INT NOT NULL DEFAULT 20,
  status tournament_status NOT NULL DEFAULT 'UPCOMING',
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================
-- 4. Teams Table
-- ==============================================
CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE RESTRICT,
  name VARCHAR(255) NOT NULL,
  short_name VARCHAR(10),
  logo_url TEXT,
  captain_id UUID,
  coach_name VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================
-- 5. Players Table
-- ==============================================
CREATE TABLE players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id UUID NOT NULL REFERENCES academies(id) ON DELETE RESTRICT,
  first_name VARCHAR(128) NOT NULL,
  last_name VARCHAR(128) NOT NULL,
  batting_style VARCHAR(50),
  bowling_style VARCHAR(50),
  jersey_number INT,
  date_of_birth DATE,
  nationality VARCHAR(100),
  profile_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add foreign key reference for team captain after players table is created
ALTER TABLE teams ADD CONSTRAINT fk_teams_captain FOREIGN KEY (captain_id) REFERENCES players(id) ON DELETE SET NULL;

-- ==============================================
-- 6. TournamentTeam Junction Table
-- ==============================================
CREATE TABLE tournament_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tournament_id, team_id)
);

-- ==============================================
-- 7. TeamPlayer Junction Table
-- ==============================================
CREATE TABLE team_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (team_id, player_id)
);

-- ==============================================
-- 8. Matches Table
-- ==============================================
CREATE TABLE matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  team1_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  team2_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  venue VARCHAR(255),
  match_date TIMESTAMPTZ,
  overs_per_innings INT NOT NULL DEFAULT 20,
  status match_status NOT NULL DEFAULT 'UPCOMING',
  toss_winner_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  toss_decision toss_decision,
  winner_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  win_margin VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (team1_id <> team2_id)
);

-- ==============================================
-- 9. MatchPlayingXI Table
-- ==============================================
CREATE TABLE match_playing_xi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  batting_order INT,
  is_captain BOOLEAN NOT NULL DEFAULT FALSE,
  is_wicketkeeper BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, team_id, player_id)
);

-- ==============================================
-- 10. Tosses Table
-- ==============================================
CREATE TABLE tosses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID UNIQUE NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  winner_team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  decision toss_decision NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================
-- 11. Innings Table
-- ==============================================
CREATE TABLE innings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  innings_number INT NOT NULL CHECK (innings_number IN (1, 2)),
  batting_team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  bowling_team_id UUID NOT NULL REFERENCES teams(id) ON DELETE RESTRICT,
  status innings_status NOT NULL DEFAULT 'NOT_STARTED',
  target_runs INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (match_id, innings_number),
  CHECK (batting_team_id <> bowling_team_id)
);

-- ==============================================
-- 12. BallEvents Table (CRITICAL SOURCE OF TRUTH)
-- ==============================================
CREATE TABLE ball_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  innings_id UUID NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
  over_number INT NOT NULL CHECK (over_number >= 0),
  ball_number INT NOT NULL CHECK (ball_number >= 1),
  legal_ball_number INT NOT NULL CHECK (legal_ball_number >= 0),
  striker_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  non_striker_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  bowler_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  runs_batter INT NOT NULL DEFAULT 0 CHECK (runs_batter >= 0),
  runs_extra INT NOT NULL DEFAULT 0 CHECK (runs_extra >= 0),
  delivery_type delivery_type NOT NULL DEFAULT 'LEGAL',
  extra_type extra_type,
  is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
  sequence_number BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (striker_id <> non_striker_id),
  CHECK (striker_id <> bowler_id),
  UNIQUE (innings_id, sequence_number)
);

-- ==============================================
-- 13. Wickets Table
-- ==============================================
CREATE TABLE wickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ball_event_id UUID UNIQUE NOT NULL REFERENCES ball_events(id) ON DELETE CASCADE,
  dismissed_player_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  bowler_id UUID REFERENCES players(id) ON DELETE RESTRICT,
  fielder_id UUID REFERENCES players(id) ON DELETE RESTRICT,
  dismissal_type dismissal_type NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================
-- 14. Partnerships Table
-- ==============================================
CREATE TABLE partnerships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  innings_id UUID NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
  player1_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  player2_id UUID NOT NULL REFERENCES players(id) ON DELETE RESTRICT,
  runs INT NOT NULL DEFAULT 0,
  balls INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (player1_id <> player2_id)
);

-- ==============================================
-- 15. TournamentStandings Table
-- ==============================================
CREATE TABLE tournament_standings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  played INT NOT NULL DEFAULT 0,
  won INT NOT NULL DEFAULT 0,
  lost INT NOT NULL DEFAULT 0,
  tied INT NOT NULL DEFAULT 0,
  no_result INT NOT NULL DEFAULT 0,
  points INT NOT NULL DEFAULT 0,
  net_run_rate NUMERIC(6,3) NOT NULL DEFAULT 0.000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tournament_id, team_id)
);

-- ==============================================
-- 16. AuditLogs Table
-- ==============================================
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(255) NOT NULL,
  entity VARCHAR(100) NOT NULL,
  entity_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================
-- Performance Indexes
-- ==============================================
CREATE INDEX idx_users_academy ON users(academy_id);
CREATE INDEX idx_tournaments_academy ON tournaments(academy_id);
CREATE INDEX idx_teams_academy ON teams(academy_id);
CREATE INDEX idx_players_academy ON players(academy_id);
CREATE INDEX idx_matches_tournament ON matches(tournament_id);
CREATE INDEX idx_matches_status ON matches(status);
CREATE INDEX idx_innings_match ON innings(match_id);
CREATE INDEX idx_ball_events_innings ON ball_events(innings_id);
CREATE INDEX idx_ball_events_seq ON ball_events(innings_id, sequence_number);
CREATE INDEX idx_wickets_ball_event ON wickets(ball_event_id);
CREATE INDEX idx_standings_tournament ON tournament_standings(tournament_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
