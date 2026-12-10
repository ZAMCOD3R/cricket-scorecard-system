-- Migration: 20261008000001_fix_contracts.sql
-- Description: Allow standalone matches (nullable tournament_id) and align toss enum to canonical BAT | BOWL

-- 1. Allow standalone matches (nullable tournament_id)
ALTER TABLE matches ALTER COLUMN tournament_id DROP NOT NULL;

-- 2. Update foreign key to SET NULL on delete instead of CASCADE
ALTER TABLE matches DROP CONSTRAINT IF EXISTS matches_tournament_id_fkey;
ALTER TABLE matches ADD CONSTRAINT matches_tournament_id_fkey 
  FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE SET NULL;

-- 3. Canonical toss enum: BAT and BOWL (safely migrate FIELD to BOWL)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum 
    WHERE enumlabel = 'FIELD' 
    AND enumtypid = 'toss_decision'::regtype
  ) THEN
    ALTER TYPE toss_decision RENAME VALUE 'FIELD' TO 'BOWL';
  END IF;
END $$;
