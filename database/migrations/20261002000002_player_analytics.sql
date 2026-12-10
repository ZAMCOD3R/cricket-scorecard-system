-- ==============================================
-- Cricket Scorecard & Tournament Management System
-- Phase 1D Migration - Player Analytics & Match History
-- ==============================================

-- 1. Extend Players table with role and status if not present
ALTER TABLE players
  ADD COLUMN IF NOT EXISTS role VARCHAR(50) NOT NULL DEFAULT 'ALL_ROUNDER',
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE';

-- 2. Add Performance Indexes for Analytics Queries
CREATE INDEX IF NOT EXISTS idx_ball_events_striker ON ball_events(striker_id);
CREATE INDEX IF NOT EXISTS idx_ball_events_bowler ON ball_events(bowler_id);
CREATE INDEX IF NOT EXISTS idx_ball_events_non_striker ON ball_events(non_striker_id);
CREATE INDEX IF NOT EXISTS idx_wickets_dismissed ON wickets(dismissed_player_id);
CREATE INDEX IF NOT EXISTS idx_wickets_bowler ON wickets(bowler_id);
CREATE INDEX IF NOT EXISTS idx_wickets_fielder ON wickets(fielder_id);
CREATE INDEX IF NOT EXISTS idx_match_playing_xi_player ON match_playing_xi(player_id);
CREATE INDEX IF NOT EXISTS idx_matches_date ON matches(match_date);
CREATE INDEX IF NOT EXISTS idx_matches_venue ON matches(venue);
CREATE INDEX IF NOT EXISTS idx_matches_number ON matches(match_number);
