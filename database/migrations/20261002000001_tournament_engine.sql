-- ==============================================
-- Cricket Scorecard & Tournament Management System
-- Phase 1C Migration - Tournament Management Engine
-- ==============================================

-- Add stage enum if needed
DO $$ BEGIN
    CREATE TYPE tournament_stage AS ENUM ('LEAGUE', 'KNOCKOUT', 'COMPLETED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE match_stage AS ENUM ('LEAGUE', 'SEMI_FINAL', 'FINAL');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE match_result_type AS ENUM ('WIN_RUNS', 'WIN_WICKETS', 'TIE', 'NO_RESULT');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. Extend Tournaments table
ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS venue VARCHAR(255),
  ADD COLUMN IF NOT EXISTS win_points INT NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS loss_points INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tie_points INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS no_result_points INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS qualification_count INT NOT NULL DEFAULT 4,
  ADD COLUMN IF NOT EXISTS stage tournament_stage NOT NULL DEFAULT 'LEAGUE',
  ADD COLUMN IF NOT EXISTS champion_team_id UUID REFERENCES teams(id) ON DELETE SET NULL;

-- 2. Extend Matches table
ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS match_number INT,
  ADD COLUMN IF NOT EXISTS stage match_stage NOT NULL DEFAULT 'LEAGUE',
  ADD COLUMN IF NOT EXISTS scorer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS result_type match_result_type,
  ADD COLUMN IF NOT EXISTS team1_runs INT,
  ADD COLUMN IF NOT EXISTS team1_overs_legal_balls INT,
  ADD COLUMN IF NOT EXISTS team1_wickets INT,
  ADD COLUMN IF NOT EXISTS team1_is_all_out BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS team2_runs INT,
  ADD COLUMN IF NOT EXISTS team2_overs_legal_balls INT,
  ADD COLUMN IF NOT EXISTS team2_wickets INT,
  ADD COLUMN IF NOT EXISTS team2_is_all_out BOOLEAN DEFAULT FALSE;

-- 3. Extend TournamentStandings table
ALTER TABLE tournament_standings
  ADD COLUMN IF NOT EXISTS runs_for INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS runs_against INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS legal_balls_faced INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS legal_balls_bowled INT NOT NULL DEFAULT 0;
