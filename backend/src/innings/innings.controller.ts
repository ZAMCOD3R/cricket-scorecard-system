import {
  Controller,
  Post,
  Patch,
  Get,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { InningsService } from './innings.service.js';
import { RecordBallDto, EditBallDto, SelectBowlerDto, SelectBatterDto } from './dto/record-ball.dto.js';
import { JwtAuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { UserRole } from '../auth/auth.constants.js';

@Controller('innings')
export class InningsController {
  constructor(private readonly inningsService: InningsService) {}

  @Get(':inningsId')
  async getInningsState(@Param('inningsId') inningsId: string) {
    return this.inningsService.getInningsState(inningsId);
  }

  @Post(':inningsId/balls')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SCORER)
  @HttpCode(HttpStatus.OK)
  async recordBall(
    @Param('inningsId') inningsId: string,
    @Body() dto: RecordBallDto
  ) {
    return this.inningsService.recordBall(inningsId, dto);
  }

  @Post(':inningsId/undo')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SCORER)
  @HttpCode(HttpStatus.OK)
  async undoLastBall(@Param('inningsId') inningsId: string) {
    return this.inningsService.undoLastBall(inningsId);
  }

  @Patch(':inningsId/balls/:ballId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SCORER)
  async editBall(
    @Param('inningsId') inningsId: string,
    @Param('ballId') ballId: string,
    @Body() dto: EditBallDto
  ) {
    return this.inningsService.editBall(inningsId, ballId, dto);
  }

  @Post(':inningsId/change-strike')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SCORER)
  @HttpCode(HttpStatus.OK)
  async changeStrike(@Param('inningsId') inningsId: string) {
    return this.inningsService.changeStrike(inningsId);
  }

  @Post(':inningsId/select-bowler')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SCORER)
  @HttpCode(HttpStatus.OK)
  async selectBowler(
    @Param('inningsId') inningsId: string,
    @Body() dto: SelectBowlerDto
  ) {
    return this.inningsService.selectBowler(inningsId, dto.bowlerId);
  }

  @Post(':inningsId/select-batter')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SCORER)
  @HttpCode(HttpStatus.OK)
  async selectBatter(
    @Param('inningsId') inningsId: string,
    @Body() dto: SelectBatterDto
  ) {
    return this.inningsService.selectBatter(inningsId, dto.playerId, dto.position);
  }
}

