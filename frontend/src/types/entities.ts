import type { UserRole } from './auth';

// Academy
export interface Academy {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  created_at: string;
  updated_at: string;
}

// User (system entity - managed via Supabase Auth)
export interface User {
  id: string;
  academy_id: string;
  role: UserRole;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

// Team
export interface Team {
  id: string;
  academy_id: string;
  name: string;
  short_name: string | null;
  logo_url: string | null;
  captain_id: string | null;
  coach_name: string | null;
  created_at: string;
  updated_at: string;
}

// Player
export interface Player {
  id: string;
  team_id: string;
  academy_id: string;
  first_name: string;
  last_name: string;
  batting_style: string | null;
  bowling_style: string | null;
  jersey_number: number | null;
  date_of_birth: string | null;
  nationality: string | null;
  profile_image_url: string | null;
  created_at: string;
  updated_at: string;
}

// Tournament status
export type TournamentStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED';

// Tournament format
export type TournamentFormat = 'LEAGUE' | 'KNOCKOUT' | 'T20';

// Tournament
export interface Tournament {
  id: string;
  academy_id: string;
  name: string;
  description: string | null;
  format: TournamentFormat;
  max_teams: number | null;
  status: TournamentStatus;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
}

// TournamentTeam (junction)
export interface TournamentTeam {
  id: string;
  tournament_id: string;
  team_id: string;
  created_at: string;
  updated_at: string;
}

// Match status
export type MatchStatus = 'UPCOMING' | 'LIVE' | 'COMPLETED' | 'ABANDONED';

// Match
export interface Match {
  id: string;
  tournament_id: string | null;
  team1_id: string;
  team2_id: string;
  venue: string | null;
  match_date: string | null;
  status: MatchStatus;
  toss_winner_id: string | null;
  toss_decision: 'BAT' | 'BOWL' | null;
  winner_id: string | null;
  created_at: string;
  updated_at: string;
}

// Audit log
export interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}