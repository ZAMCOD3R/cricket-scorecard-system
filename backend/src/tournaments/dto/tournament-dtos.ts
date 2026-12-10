import { IsString, IsNotEmpty, IsOptional, IsNumber, IsEnum, Min, Max } from 'class-validator';

export class CreateTournamentDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsEnum(['LEAGUE', 'KNOCKOUT', 'T20'])
  @IsOptional()
  format?: 'LEAGUE' | 'KNOCKOUT' | 'T20';

  @IsNumber()
  @Min(4)
  @Max(16)
  @IsOptional()
  maxTeams?: number;

  @IsNumber()
  @Min(1)
  @Max(50)
  @IsOptional()
  oversPerInnings?: number;

  @IsString()
  @IsOptional()
  startDate?: string;

  @IsString()
  @IsOptional()
  endDate?: string;

  @IsString()
  @IsOptional()
  venue?: string;

  @IsNumber()
  @IsOptional()
  winPoints?: number;

  @IsNumber()
  @IsOptional()
  lossPoints?: number;

  @IsNumber()
  @IsOptional()
  tiePoints?: number;

  @IsNumber()
  @IsOptional()
  noResultPoints?: number;

  @IsNumber()
  @IsOptional()
  qualificationCount?: number;
}

export class UpdateTournamentDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @IsOptional()
  oversPerInnings?: number;

  @IsString()
  @IsOptional()
  venue?: string;

  @IsNumber()
  @IsOptional()
  qualificationCount?: number;
}

export class RegisterTeamDto {
  @IsString()
  @IsNotEmpty()
  teamId!: string;
}

export class AssignMatchMetadataDto {
  @IsString()
  @IsOptional()
  venue?: string;

  @IsString()
  @IsOptional()
  matchDate?: string;

  @IsString()
  @IsOptional()
  scorerId?: string;
}

export class ProcessMatchResultDto {
  @IsString()
  @IsOptional()
  winnerId?: string | null;

  @IsEnum(['WIN_RUNS', 'WIN_WICKETS', 'TIE', 'NO_RESULT'])
  @IsNotEmpty()
  resultType!: 'WIN_RUNS' | 'WIN_WICKETS' | 'TIE' | 'NO_RESULT';

  @IsString()
  @IsOptional()
  winMargin?: string | null;

  @IsOptional()
  team1Innings?: any;

  @IsOptional()
  team2Innings?: any;
}
