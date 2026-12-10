-- ==============================================
-- Cricket Scorecard & Tournament Management System
-- Phase 1E Migration - Public Match Token & Live Spectator RLS
-- ==============================================

-- 1. Extend Matches table with secure unique public token
ALTER TABLE matches
  ADD COLUMN IF NOT EXISTS public_token VARCHAR(64) UNIQUE;

-- 2. Populate existing matches with unique random public tokens if null
UPDATE matches
SET public_token = 'pub_' || encode(gen_random_bytes(16), 'hex')
WHERE public_token IS NULL;

-- 3. Set default generator for future matches
ALTER TABLE matches
  ALTER COLUMN public_token SET DEFAULT ('pub_' || encode(gen_random_bytes(16), 'hex'));

-- 4. Index for fast public live match lookups
CREATE INDEX IF NOT EXISTS idx_matches_public_token ON matches(public_token);

-- ==============================================
-- 5. Safe Read-Only RLS Policies for Public Match View
-- ==============================================

-- Ensure Row Level Security is active
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE innings ENABLE ROW LEVEL SECURITY;
ALTER TABLE ball_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;

-- Allow public read access on matches that have a valid public token
DO $$ BEGIN
  CREATE POLICY "Public read matches with public token"
    ON matches FOR SELECT
    USING (public_token IS NOT NULL);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Allow public read on tournaments for public matches
DO $$ BEGIN
  CREATE POLICY "Public read tournaments"
    ON tournaments FOR SELECT
    USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Allow public read on teams
DO $$ BEGIN
  CREATE POLICY "Public read teams"
    ON teams FOR SELECT
    USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Allow public read on players
DO $$ BEGIN
  CREATE POLICY "Public read players"
    ON players FOR SELECT
    USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Allow public read on innings of public matches
DO $$ BEGIN
  CREATE POLICY "Public read innings of public matches"
    ON innings FOR SELECT
    USING (
      EXISTS (
        SELECT 1 FROM matches
        WHERE matches.id = innings.match_id
        AND matches.public_token IS NOT NULL
      )
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Allow public read on ball events of public matches
DO $$ BEGIN
  CREATE POLICY "Public read ball events of public matches"
    ON ball_events FOR SELECT
    USING (
      EXISTS (
        SELECT 1 FROM innings
        JOIN matches ON matches.id = innings.match_id
        WHERE innings.id = ball_events.innings_id
        AND matches.public_token IS NOT NULL
      )
    );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Notice: Mutation policies (INSERT, UPDATE, DELETE) remain STRICTLY restricted to authenticated scorers and admins.
-- Public anon users CANNOT perform any mutations on matches, innings, or ball_events.
