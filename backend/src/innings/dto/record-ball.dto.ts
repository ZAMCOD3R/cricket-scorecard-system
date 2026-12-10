import {
  IsString,
  IsNumber,
  IsBoolean,
  IsOptional,
  IsIn,
  Min,
} from 'class-validator';

export class RecordBallDto {
  @IsNumber()
  @Min(0)
  runsBatter!: number;

  @IsNumber()
  @Min(0)
  runsExtra!: number;

  @IsIn(['LEGAL', 'WIDE', 'NO_BALL', 'DEAD_BALL'])
  deliveryType!: string;

  @IsOptional()
  @IsIn(['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY'])
  extraType?: string | null;

  @IsBoolean()
  isWicket!: boolean;

  @IsOptional()
  @IsIn([
    'BOWLED',
    'CAUGHT',
    'LBW',
    'STUMPED',
    'RUN_OUT',
    'HIT_WICKET',
    'RETIRED_OUT',
    'OBSTRUCTING_FIELD',
    'HIT_THE_BALL_TWICE',
    'TIMED_OUT',
  ])
  dismissalType?: string | null;

  @IsOptional()
  @IsString()
  dismissedPlayerId?: string | null;

  @IsOptional()
  @IsString()
  fielderId?: string | null;

  @IsOptional()
  @IsString()
  strikerId?: string;

  @IsOptional()
  @IsString()
  nonStrikerId?: string;

  @IsOptional()
  @IsString()
  bowlerId?: string;

  @IsOptional()
  @IsString()
  incomingBatterId?: string | null;

  @IsOptional()
  @IsString()
  nextBowlerId?: string | null;
}

export class SelectBowlerDto {
  @IsString()
  bowlerId!: string;
}

export class SelectBatterDto {
  @IsString()
  playerId!: string;

  @IsOptional()
  @IsIn(['STRIKER', 'NON_STRIKER'])
  position?: 'STRIKER' | 'NON_STRIKER';
}


export class EditBallDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  runsBatter?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  runsExtra?: number;

  @IsOptional()
  @IsIn(['LEGAL', 'WIDE', 'NO_BALL', 'DEAD_BALL'])
  deliveryType?: string;

  @IsOptional()
  @IsIn(['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY'])
  extraType?: string | null;

  @IsOptional()
  @IsBoolean()
  isWicket?: boolean;

  @IsOptional()
  @IsIn([
    'BOWLED',
    'CAUGHT',
    'LBW',
    'STUMPED',
    'RUN_OUT',
    'HIT_WICKET',
    'RETIRED_OUT',
    'OBSTRUCTING_FIELD',
    'HIT_THE_BALL_TWICE',
    'TIMED_OUT',
  ])
  dismissalType?: string | null;
}
