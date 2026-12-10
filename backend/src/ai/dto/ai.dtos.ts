import { IsString, IsNotEmpty, MaxLength, MinLength, IsOptional, IsNumber } from 'class-validator';

export class AskQuestionDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(500)
  question!: string;
}

export class PlayerInsightQueryDto {
  @IsString()
  @IsNotEmpty()
  playerId!: string;

  @IsOptional()
  @IsNumber()
  inningsNumber?: number;
}
