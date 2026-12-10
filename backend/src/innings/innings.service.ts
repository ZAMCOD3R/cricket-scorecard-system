import { Injectable, NotFoundException, BadRequestException, Inject, forwardRef, Optional } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service.js';
import { PlayersService } from '../players/players.service.js';
import { RecordBallDto, EditBallDto } from './dto/record-ball.dto.js';
import {
  createInitialInningsState,
  processBall,
  replayInnings,
} from '../scoring/cricket-scoring-engine.js';
import {
  InningsState,
  InningsInitialConfig,
  BallEventInput,
  DeliveryType,
  ExtraType,
  DismissalType,
} from '../scoring/cricket-scoring-engine.types.js';

const DEFAULT_PLAYER_MAP = new Map<string, string>([
  ['player-1', 'Rohit Sharma'],
  ['player-2', 'Virat Kohli'],
  ['player-3', 'Jasprit Bumrah'],
  ['player-4', 'Ravindra Jadeja'],
  ['player-5', 'KL Rahul'],
  ['p1', 'Rohit Sharma'],
  ['p2', 'Virat Kohli'],
  ['b1', 'Jasprit Bumrah'],
]);

@Injectable()
export class InningsService {
  private inningsStore = new Map<string, InningsState>();
  private initialConfigs = new Map<string, InningsInitialConfig>();
  private updateListeners: Array<(state: InningsState) => void> = [];

  constructor(
    private readonly supabaseService: SupabaseService,
    @Optional()
    @Inject(forwardRef(() => PlayersService))
    private readonly playersService?: any
  ) {}

  onUpdate(listener: (state: InningsState) => void) {
    this.updateListeners.push(listener);
  }

  private notifyUpdate(state: InningsState) {
    const enriched = this.enrichInningsState(state);
    for (const listener of this.updateListeners) {
      try {
        listener(enriched);
      } catch {
        // Safe execution: listener failures must not crash scoring engine
      }
    }
  }

  enrichInningsState(state: InningsState): InningsState {
    const playerIds = new Set<string>();
    if (state.currentStrikerId) playerIds.add(state.currentStrikerId);
    if (state.currentNonStrikerId) playerIds.add(state.currentNonStrikerId);
    if (state.currentBowlerId) playerIds.add(state.currentBowlerId);

    if (state.battingStats) {
      Object.keys(state.battingStats).forEach((id) => playerIds.add(id));
    }
    if (state.bowlingStats) {
      Object.keys(state.bowlingStats).forEach((id) => playerIds.add(id));
    }
    if (state.fallOfWickets) {
      state.fallOfWickets.forEach((f) => {
        if (f.dismissedPlayerId) playerIds.add(f.dismissedPlayerId);
      });
    }

    const playerNames: Record<string, string> = { ...state.playerNames };
    for (const id of playerIds) {
      // Only resolve if not present or currently placeholder
      if (
        !playerNames[id] ||
        playerNames[id] === 'Player unavailable' ||
        playerNames[id].startsWith('Player player-')
      ) {
        if (this.playersService) {
          const resolved = this.playersService.resolvePlayerName(id);
          if (resolved && resolved !== 'Player unavailable') {
            playerNames[id] = resolved;
          } else {
            playerNames[id] = DEFAULT_PLAYER_MAP.get(id) || `Player ${id.replace(/^player-/, '')}`;
          }
        } else {
          playerNames[id] = DEFAULT_PLAYER_MAP.get(id) || `Player ${id.replace(/^player-/, '')}`;
        }
      }
    }

    return {
      ...state,
      playerNames,
    };
  }

  /**
   * Explicitly initialize InningsState with custom match and player setup
   */
  initializeInnings(config: InningsInitialConfig): InningsState {
    this.initialConfigs.set(config.inningsId, config);
    const state = this.enrichInningsState(createInitialInningsState(config));
    this.inningsStore.set(config.inningsId, state);
    if (config.matchId && config.matchId !== config.inningsId) {
      this.inningsStore.delete(config.matchId);
    }
    this.notifyUpdate(state);
    return state;
  }

  /**
   * Initializes or returns existing InningsState
   */
  async getOrCreateInningsState(inningsId: string): Promise<InningsState> {
    if (this.inningsStore.has(inningsId)) {
      return this.enrichInningsState(this.inningsStore.get(inningsId)!);
    }

    // Direct match by state.inningsId property
    for (const state of this.inningsStore.values()) {
      if (state.inningsId === inningsId) {
        return this.enrichInningsState(state);
      }
    }

    // Check if inningsId is a matchId: prefer IN_PROGRESS innings, then latest innings
    const matchInnings: InningsState[] = [];
    for (const state of this.inningsStore.values()) {
      if (
        state.matchId === inningsId ||
        state.inningsId === `${inningsId}-inn1` ||
        state.inningsId === `${inningsId}-inn2`
      ) {
        matchInnings.push(state);
      }
    }
    if (matchInnings.length > 0) {
      matchInnings.sort((a, b) => (a.inningsNumber || 1) - (b.inningsNumber || 1));
      const active = matchInnings.find((i) => i.status === 'IN_PROGRESS') || matchInnings[matchInnings.length - 1];
      return this.enrichInningsState(active);
    }

    const resolvedMatchId = inningsId.includes('-inn') ? inningsId.split('-inn')[0] : inningsId;
    const config: InningsInitialConfig = this.initialConfigs.get(inningsId) || {
      inningsId: inningsId.includes('-inn') ? inningsId : `${inningsId}-inn1`,
      matchId: resolvedMatchId,
      inningsNumber: inningsId.endsWith('2') ? 2 : 1,
      battingTeamId: 't1',
      bowlingTeamId: 't2',
      maxOvers: 20,
      targetRuns: null,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'b1',
    };

    this.initialConfigs.set(config.inningsId, config);
    const state = this.enrichInningsState(createInitialInningsState(config));
    this.inningsStore.set(config.inningsId, state);
    return state;
  }

  /**
   * Record a new ball event
   */
  async recordBall(inningsId: string, dto: RecordBallDto): Promise<InningsState> {
    const currentState = await this.getOrCreateInningsState(inningsId);

    if (currentState.status === 'COMPLETED') {
      throw new BadRequestException('Innings is already completed');
    }

    const deliveryType = dto.deliveryType as DeliveryType;
    const extraType = dto.extraType && dto.extraType !== 'NONE' ? (dto.extraType as ExtraType) : undefined;
    const dismissalType = dto.dismissalType ? (dto.dismissalType as DismissalType) : undefined;

    const event: BallEventInput = {
      id: `ball-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      inningsId,
      overNumber: currentState.currentOverNumber,
      ballNumber: currentState.ballEvents.length + 1,
      legalBallNumber: currentState.currentLegalBallNumber + (deliveryType === 'LEGAL' ? 1 : 0),
      strikerId: dto.strikerId || currentState.currentStrikerId,
      nonStrikerId: dto.nonStrikerId || currentState.currentNonStrikerId,
      bowlerId: dto.bowlerId || currentState.currentBowlerId,
      runsBatter: dto.runsBatter,
      runsExtra: dto.runsExtra,
      deliveryType,
      extraType,
      isWicket: dto.isWicket,
      dismissalType,
      dismissedPlayerId: dto.dismissedPlayerId,
      fielderId: dto.fielderId,
      incomingBatterId: dto.incomingBatterId,
      nextBowlerId: dto.nextBowlerId,
      sequenceNumber: currentState.ballEvents.length + 1,
      createdAt: new Date().toISOString(),
    };

    const nextState = this.enrichInningsState(processBall(currentState, event));
    this.inningsStore.set(currentState.inningsId, nextState);
    if (currentState.matchId && currentState.matchId !== currentState.inningsId) {
      this.inningsStore.delete(currentState.matchId);
    }
    this.notifyUpdate(nextState);
    return nextState;
  }

  /**
   * Undo last recorded ball event
   */
  async undoLastBall(inningsId: string): Promise<InningsState> {
    const currentState = await this.getOrCreateInningsState(inningsId);

    if (currentState.ballEvents.length === 0) {
      throw new BadRequestException('No ball events to undo');
    }

    const config = this.initialConfigs.get(currentState.inningsId) || this.initialConfigs.get(inningsId)!;
    const remainingEvents = currentState.ballEvents.slice(0, -1);

    const restoredState = this.enrichInningsState(replayInnings(config, remainingEvents));
    this.inningsStore.set(currentState.inningsId, restoredState);
    if (currentState.matchId && currentState.matchId !== currentState.inningsId) {
      this.inningsStore.delete(currentState.matchId);
    }
    this.notifyUpdate(restoredState);
    return restoredState;
  }

  /**
   * Edit historical ball event and trigger full replay
   */
  async editBall(inningsId: string, ballId: string, patch: EditBallDto): Promise<InningsState> {
    const currentState = await this.getOrCreateInningsState(inningsId);
    const eventIndex = currentState.ballEvents.findIndex((b) => b.id === ballId || b.sequenceNumber === Number(ballId));

    if (eventIndex === -1) {
      throw new NotFoundException(`Ball event '${ballId}' not found in innings '${inningsId}'`);
    }

    const config = this.initialConfigs.get(currentState.inningsId) || this.initialConfigs.get(inningsId)!;
    const updatedEvents = [...currentState.ballEvents];

    const patchTyped: Partial<BallEventInput> = {};
    if (patch.runsBatter !== undefined) patchTyped.runsBatter = patch.runsBatter;
    if (patch.runsExtra !== undefined) patchTyped.runsExtra = patch.runsExtra;
    if (patch.deliveryType) patchTyped.deliveryType = patch.deliveryType as DeliveryType;
    if (patch.extraType !== undefined) {
      patchTyped.extraType = patch.extraType && patch.extraType !== 'NONE' ? (patch.extraType as ExtraType) : null;
    }
    if (patch.isWicket !== undefined) patchTyped.isWicket = patch.isWicket;
    if (patch.dismissalType !== undefined) patchTyped.dismissalType = patch.dismissalType ? (patch.dismissalType as DismissalType) : null;

    updatedEvents[eventIndex] = {
      ...updatedEvents[eventIndex],
      ...patchTyped,
    };

    const recalculatedState = this.enrichInningsState(replayInnings(config, updatedEvents));
    this.inningsStore.set(currentState.inningsId, recalculatedState);
    if (currentState.matchId && currentState.matchId !== currentState.inningsId) {
      this.inningsStore.delete(currentState.matchId);
    }
    this.notifyUpdate(recalculatedState);
    return recalculatedState;
  }

  /**
   * Manual strike swap correction
   */
  async changeStrike(inningsId: string): Promise<InningsState> {
    const currentState = await this.getOrCreateInningsState(inningsId);
    const updatedState: InningsState = JSON.parse(JSON.stringify(currentState));

    const temp = updatedState.currentStrikerId;
    updatedState.currentStrikerId = updatedState.currentNonStrikerId;
    updatedState.currentNonStrikerId = temp;

    const enrichedState = this.enrichInningsState(updatedState);
    this.inningsStore.set(currentState.inningsId, enrichedState);
    if (currentState.matchId && currentState.matchId !== currentState.inningsId) {
      this.inningsStore.delete(currentState.matchId);
    }
    this.notifyUpdate(enrichedState);
    return enrichedState;
  }

  /**
   * Set or change the current bowler (e.g. over completion selection)
   */
  async selectBowler(inningsId: string, bowlerId: string): Promise<InningsState> {
    const currentState = await this.getOrCreateInningsState(inningsId);
    if (currentState.status === 'COMPLETED') {
      throw new BadRequestException('Innings is already completed');
    }
    if (!bowlerId || !bowlerId.trim()) {
      throw new BadRequestException('A valid bowler ID must be provided');
    }

    // Cricket Rule: A bowler cannot bowl two consecutive overs from the ends
    if (
      currentState.lastCompletedBowlerId &&
      currentState.lastCompletedBowlerId === bowlerId &&
      currentState.legalBallsCount > 0 &&
      currentState.currentLegalBallNumber === 0
    ) {
      throw new BadRequestException(
        'Consecutive overs by the same bowler are not permitted under official cricket rules'
      );
    }

    const updatedState: InningsState = JSON.parse(JSON.stringify(currentState));
    updatedState.currentBowlerId = bowlerId;
    if (!updatedState.bowlingStats[bowlerId]) {
      updatedState.bowlingStats[bowlerId] = {
        playerId: bowlerId,
        overs: '0.0',
        legalBalls: 0,
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        dots: 0,
        wides: 0,
        noBalls: 0,
        economy: 0.0,
        bowlingAverage: null,
        bowlingStrikeRate: null,
      };
    }
    updatedState.pendingNextBowler = false;

    const enriched = this.enrichInningsState(updatedState);
    this.inningsStore.set(currentState.inningsId, enriched);
    if (currentState.matchId && currentState.matchId !== currentState.inningsId) {
      this.inningsStore.delete(currentState.matchId);
    }
    this.notifyUpdate(enriched);
    return enriched;
  }

  /**
   * Select incoming batter to replace dismissed batter
   */
  async selectBatter(
    inningsId: string,
    playerId: string,
    position?: 'STRIKER' | 'NON_STRIKER'
  ): Promise<InningsState> {
    const currentState = await this.getOrCreateInningsState(inningsId);
    if (currentState.status === 'COMPLETED') {
      throw new BadRequestException('Innings is already completed');
    }
    if (!playerId || !playerId.trim()) {
      throw new BadRequestException('A valid player ID must be provided');
    }
    if (currentState.battingStats[playerId]?.isOut) {
      throw new BadRequestException('A dismissed batter cannot return to bat in the same innings');
    }
    if (
      (playerId === currentState.currentStrikerId && !currentState.battingStats[playerId]?.isOut) ||
      (playerId === currentState.currentNonStrikerId && !currentState.battingStats[playerId]?.isOut)
    ) {
      throw new BadRequestException('Player is already batting at the crease');
    }

    const updatedState: InningsState = JSON.parse(JSON.stringify(currentState));
    const targetPos = position || updatedState.dismissedBatterPosition || 'STRIKER';

    if (targetPos === 'NON_STRIKER') {
      updatedState.currentNonStrikerId = playerId;
    } else {
      updatedState.currentStrikerId = playerId;
    }

    if (!updatedState.battingStats[playerId]) {
      updatedState.battingStats[playerId] = {
        playerId,
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        dots: 0,
        ones: 0,
        twos: 0,
        threes: 0,
        isOut: false,
        dismissalType: null,
        bowlerId: null,
        fielderId: null,
        strikeRate: 0.0,
      };
    }

    // Open new active partnership
    updatedState.currentPartnership = {
      player1Id: updatedState.currentStrikerId,
      player2Id: updatedState.currentNonStrikerId,
      runs: 0,
      balls: 0,
      isActive: true,
    };
    updatedState.pendingIncomingBatter = false;
    updatedState.dismissedBatterPosition = null;

    const enriched = this.enrichInningsState(updatedState);
    this.inningsStore.set(currentState.inningsId, enriched);
    if (currentState.matchId && currentState.matchId !== currentState.inningsId) {
      this.inningsStore.delete(currentState.matchId);
    }
    this.notifyUpdate(enriched);
    return enriched;
  }


  /**
   * Get full state & scorecards for an innings
   */
  async getInningsState(inningsId: string): Promise<InningsState> {
    return this.getOrCreateInningsState(inningsId);
  }

  getAllInningsStates(): InningsState[] {
    return Array.from(this.inningsStore.values()).map((s) => this.enrichInningsState(s));
  }

  getInningsByMatchId(matchId: string): InningsState[] {
    const map = new Map<string, InningsState>();
    for (const state of this.inningsStore.values()) {
      if (state.matchId === matchId || state.inningsId.startsWith(`${matchId}-inn`)) {
        // Filter out phantom uninitialized 2nd innings with 0 balls that were never configured
        if (
          state.inningsNumber === 2 &&
          state.ballEvents.length === 0 &&
          state.legalBallsCount === 0 &&
          !this.initialConfigs.has(state.inningsId)
        ) {
          continue;
        }
        const existing = map.get(state.inningsId);
        if (!existing || state.ballEvents.length >= existing.ballEvents.length) {
          map.set(state.inningsId, this.enrichInningsState(state));
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.inningsNumber - b.inningsNumber);
  }

  setInningsState(inningsId: string, state: InningsState): void {
    const enriched = this.enrichInningsState(state);
    this.inningsStore.set(enriched.inningsId, enriched);
    if (enriched.matchId && enriched.matchId !== enriched.inningsId) {
      this.inningsStore.delete(enriched.matchId);
    }
  }

  setInningsConfig(inningsId: string, config: InningsInitialConfig): void {
    this.initialConfigs.set(inningsId, config);
  }
}
