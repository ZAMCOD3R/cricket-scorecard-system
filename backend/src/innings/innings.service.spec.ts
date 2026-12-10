import { describe, it, expect, beforeEach } from 'vitest';
import { InningsService } from './innings.service.js';
import { RecordBallDto } from './dto/record-ball.dto.js';
import { SupabaseService } from '../supabase/supabase.service.js';

describe('InningsService', () => {
  let service: InningsService;

  beforeEach(() => {
    const mockSupabaseService = {
      getClient: () => ({}),
      getAdminClient: () => ({}),
    } as unknown as SupabaseService;

    service = new InningsService(mockSupabaseService);
  });

  it('records ball event and returns updated state', async () => {
    const dto: RecordBallDto = {
      runsBatter: 4,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: false,
    };

    const state = await service.recordBall('inn-test-1', dto);

    expect(state.totalRuns).toBe(4);
    expect(state.legalBallsCount).toBe(1);
    expect(state.displayOvers).toBe('0.1');
    expect(state.battingStats['p1'].runs).toBe(4);
  });

  it('undoes last ball event correctly', async () => {
    const dto1: RecordBallDto = { runsBatter: 4, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false };
    const dto2: RecordBallDto = { runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false };

    await service.recordBall('inn-test-2', dto1);
    await service.recordBall('inn-test-2', dto2);

    const stateAfterUndo = await service.undoLastBall('inn-test-2');

    expect(stateAfterUndo.totalRuns).toBe(4);
    expect(stateAfterUndo.legalBallsCount).toBe(1);
    expect(stateAfterUndo.currentStrikerId).toBe('p1');
  });

  it('edits a historical ball and recalculates complete state', async () => {
    const dto1: RecordBallDto = { runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false };
    const dto2: RecordBallDto = { runsBatter: 2, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false };

    await service.recordBall('inn-test-3', dto1);
    await service.recordBall('inn-test-3', dto2);

    // Edit 1st ball from 1 run to 4 runs
    const updatedState = await service.editBall('inn-test-3', '1', { runsBatter: 4 });

    expect(updatedState.totalRuns).toBe(6); // 4 + 2
  });

  it('handles manual changeStrike correctly', async () => {
    const initialState = await service.getInningsState('inn-test-4');
    expect(initialState.currentStrikerId).toBe('p1');
    expect(initialState.currentNonStrikerId).toBe('p2');

    const stateAfterChange = await service.changeStrike('inn-test-4');

    expect(stateAfterChange.currentStrikerId).toBe('p2');
    expect(stateAfterChange.currentNonStrikerId).toBe('p1');
  });

  it('accepts extraType NONE and enriches state with resolved playerNames', async () => {
    const dto: RecordBallDto = {
      runsBatter: 1,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      extraType: 'NONE',
      isWicket: false,
    };

    const state = await service.recordBall('inn-test-5', dto);
    expect(state.totalRuns).toBe(1);
    expect(state.playerNames).toBeDefined();
    expect(state.playerNames?.['p1']).toBe('Rohit Sharma');
    expect(state.playerNames?.['p2']).toBe('Virat Kohli');
    expect(state.playerNames?.['b1']).toBe('Jasprit Bumrah');
  });

  it('correctly tracks legal ball count when wide and no-ball extra deliveries occur in an over', async () => {
    // 1. Legal dot
    await service.recordBall('inn-test-6', { runsBatter: 0, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });
    // 2. Wide (illegal)
    await service.recordBall('inn-test-6', { runsBatter: 0, runsExtra: 1, deliveryType: 'WIDE', extraType: 'WIDE', isWicket: false });
    // 3. No-Ball (illegal)
    await service.recordBall('inn-test-6', { runsBatter: 0, runsExtra: 1, deliveryType: 'NO_BALL', extraType: 'NO_BALL', isWicket: false });
    // 4. Legal 4
    const state = await service.recordBall('inn-test-6', { runsBatter: 4, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false });

    // 2 legal balls completed out of 4 total deliveries
    expect(state.legalBallsCount).toBe(2);
    expect(state.displayOvers).toBe('0.2');
    expect(state.totalRuns).toBe(6); // 0 + 1 + 1 + 4
    expect(state.ballEvents.length).toBe(4);
  });

  it('regression: updates getInningsByMatchId after deliveries without stale 0/0 overwrites', async () => {
    const matchId = 'match-regression-test';
    const inningsId = `${matchId}-inn1`;

    await service.initializeInnings({
      inningsId,
      matchId,
      inningsNumber: 1,
      battingTeamId: 'team-ind',
      bowlingTeamId: 'team-aus',
      maxOvers: 20,
      targetRuns: null,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'b1',
    });

    const initialInnings = service.getInningsByMatchId(matchId);
    expect(initialInnings).toHaveLength(1);
    expect(initialInnings[0].totalRuns).toBe(0);
    expect(initialInnings[0].displayOvers).toBe('0.0');

    // Deliver ball 1: 4 runs
    await service.recordBall(inningsId, {
      runsBatter: 4,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: false,
    });

    // Deliver ball 2: 6 runs
    await service.recordBall(inningsId, {
      runsBatter: 6,
      runsExtra: 0,
      deliveryType: 'LEGAL',
      isWicket: false,
    });

    const updatedInnings = service.getInningsByMatchId(matchId);
    expect(updatedInnings).toHaveLength(1);
    expect(updatedInnings[0].totalRuns).toBe(10);
    expect(updatedInnings[0].legalBallsCount).toBe(2);
    expect(updatedInnings[0].displayOvers).toBe('0.2');
    expect(updatedInnings[0].ballEvents).toHaveLength(2);

    // Verify getAllInningsStates does not contain a duplicate stale 0/0 entry
    const allStates = service.getAllInningsStates().filter((s) => s.matchId === matchId);
    expect(allStates).toHaveLength(1);
    expect(allStates[0].totalRuns).toBe(10);
  });

  describe('selectBowler & selectBatter operations', () => {
    it('prevents previous bowler from bowling consecutive overs and allows eligible replacement', async () => {
      const inningsId = 'inn-bowler-select-test';
      await service.initializeInnings({
        inningsId,
        matchId: 'match-bowler-test',
        inningsNumber: 1,
        battingTeamId: 't1',
        bowlingTeamId: 't2',
        maxOvers: 20,
        targetRuns: null,
        initialStrikerId: 'p1',
        initialNonStrikerId: 'p2',
        initialBowlerId: 'b1',
      });

      // Bowl 6 balls to complete over 1
      for (let i = 0; i < 6; i++) {
        await service.recordBall(inningsId, {
          runsBatter: 1,
          runsExtra: 0,
          deliveryType: 'LEGAL',
          isWicket: false,
        });
      }

      const overEndState = await service.getInningsState(inningsId);
      expect(overEndState.legalBallsCount).toBe(6);
      expect(overEndState.displayOvers).toBe('1.0');
      expect(overEndState.lastCompletedBowlerId).toBe('b1');
      expect(overEndState.pendingNextBowler).toBe(true);

      // Attempting to select b1 again must throw BadRequestException (consecutive overs rule)
      await expect(service.selectBowler(inningsId, 'b1')).rejects.toThrow(
        /consecutive overs/i
      );

      // Selecting an eligible new bowler b2 must succeed
      const updatedState = await service.selectBowler(inningsId, 'b2');
      expect(updatedState.currentBowlerId).toBe('b2');
      expect(updatedState.pendingNextBowler).toBe(false);
      expect(updatedState.bowlingStats['b2']).toBeDefined();
      expect(updatedState.bowlingStats['b2'].overs).toBe('0.0');
    });

    it('selectBatter updates the batting lineup and rejects ineligible players', async () => {
      const inningsId = 'inn-batter-select-test';
      await service.initializeInnings({
        inningsId,
        matchId: 'match-batter-test',
        inningsNumber: 1,
        battingTeamId: 't1',
        bowlingTeamId: 't2',
        maxOvers: 20,
        targetRuns: null,
        initialStrikerId: 'p1',
        initialNonStrikerId: 'p2',
        initialBowlerId: 'b1',
      });

      // Striker p1 gets bowled
      const wicketState = await service.recordBall(inningsId, {
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'BOWLED',
        dismissedPlayerId: 'p1',
      });

      expect(wicketState.wicketsCount).toBe(1);
      expect(wicketState.pendingIncomingBatter).toBe(true);
      expect(wicketState.dismissedBatterPosition).toBe('STRIKER');

      // Reject selecting player already batting at crease (p2)
      await expect(service.selectBatter(inningsId, 'p2')).rejects.toThrow(
        /already batting at the crease/i
      );

      // Reject selecting player already dismissed (p1)
      await expect(service.selectBatter(inningsId, 'p1')).rejects.toThrow(
        /cannot return to bat/i
      );

      // Successfully select incoming batter p3
      const updatedState = await service.selectBatter(inningsId, 'p3');
      expect(updatedState.currentStrikerId).toBe('p3');
      expect(updatedState.currentNonStrikerId).toBe('p2'); // Preserves non-striker
      expect(updatedState.pendingIncomingBatter).toBe(false);
      expect(updatedState.battingStats['p3']).toBeDefined();
      expect(updatedState.battingStats['p3'].runs).toBe(0);
      expect(updatedState.battingStats['p3'].ballsFaced).toBe(0);
      expect(updatedState.currentPartnership?.runs).toBe(0);
      expect(updatedState.currentPartnership?.balls).toBe(0);
    });
  });
});

