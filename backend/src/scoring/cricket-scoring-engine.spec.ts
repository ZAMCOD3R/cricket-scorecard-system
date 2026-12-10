import { describe, it, expect } from 'vitest';
import {
  createInitialInningsState,
  processBall,
  replayInnings,
} from './cricket-scoring-engine.js';
import {
  InningsInitialConfig,
  BallEventInput,
  DismissalType,
} from './cricket-scoring-engine.types.js';

describe('Cricket Scoring Engine — Phase 1B Hardening Audit', () => {
  const initialConfig: InningsInitialConfig = {
    inningsId: 'inn-audit-1',
    matchId: 'match-1',
    inningsNumber: 1,
    battingTeamId: 'team-a',
    bowlingTeamId: 'team-b',
    maxOvers: 20,
    targetRuns: null,
    initialStrikerId: 'p1',
    initialNonStrikerId: 'p2',
    initialBowlerId: 'b1',
  };

  describe('2. No-Ball Explicit Verification', () => {
    it('No-ball only: Team +1, Bowler +1, Legal balls +0, Batter balls faced +0, Batter runs +0', () => {
      let state = createInitialInningsState(initialConfig);
      const ball: BallEventInput = {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 0,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 1,
        deliveryType: 'NO_BALL',
        extraType: 'NO_BALL',
        isWicket: false,
        sequenceNumber: 1,
      };

      state = processBall(state, ball);

      expect(state.totalRuns).toBe(1);
      expect(state.extras.noBalls).toBe(1);
      expect(state.legalBallsCount).toBe(0);
      expect(state.battingStats['p1'].ballsFaced).toBe(0);
      expect(state.battingStats['p1'].runs).toBe(0);
      expect(state.bowlingStats['b1'].runsConceded).toBe(1);
    });

    it('No-ball + batter 4: Team +5, Bowler +5, Batter +4, Legal balls +0, Batter balls faced +0', () => {
      let state = createInitialInningsState(initialConfig);
      const ball: BallEventInput = {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 0,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 4,
        runsExtra: 1,
        deliveryType: 'NO_BALL',
        extraType: 'NO_BALL',
        isWicket: false,
        sequenceNumber: 1,
      };

      state = processBall(state, ball);

      expect(state.totalRuns).toBe(5);
      expect(state.extras.noBalls).toBe(1);
      expect(state.battingStats['p1'].runs).toBe(4);
      expect(state.battingStats['p1'].ballsFaced).toBe(0);
      expect(state.bowlingStats['b1'].runsConceded).toBe(5);
      expect(state.legalBallsCount).toBe(0);
    });

    it('No-ball + batter 1: Team +2, Bowler +2, Batter +1, Legal balls +0, Batter balls faced +0', () => {
      let state = createInitialInningsState(initialConfig);
      const ball: BallEventInput = {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 0,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 1,
        runsExtra: 1,
        deliveryType: 'NO_BALL',
        extraType: 'NO_BALL',
        isWicket: false,
        sequenceNumber: 1,
      };

      state = processBall(state, ball);

      expect(state.totalRuns).toBe(2);
      expect(state.extras.noBalls).toBe(1);
      expect(state.battingStats['p1'].runs).toBe(1);
      expect(state.battingStats['p1'].ballsFaced).toBe(0);
      expect(state.bowlingStats['b1'].runsConceded).toBe(2);
      expect(state.legalBallsCount).toBe(0);
    });
  });

  describe('3. Bye & Leg-Bye Explicit Verification', () => {
    it('Bye 1: Team +1, Batter +0, Batter balls faced +1, Bowler conceded +0, Legal +1', () => {
      let state = createInitialInningsState(initialConfig);
      const ball: BallEventInput = {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 1,
        deliveryType: 'LEGAL',
        extraType: 'BYE',
        isWicket: false,
        sequenceNumber: 1,
      };

      state = processBall(state, ball);

      expect(state.totalRuns).toBe(1);
      expect(state.extras.byes).toBe(1);
      expect(state.battingStats['p1'].runs).toBe(0);
      expect(state.battingStats['p1'].ballsFaced).toBe(1);
      expect(state.bowlingStats['b1'].runsConceded).toBe(0);
      expect(state.legalBallsCount).toBe(1);
    });

    it('Leg Bye 1: Team +1, Batter +0, Batter balls faced +1, Bowler conceded +0, Legal +1', () => {
      let state = createInitialInningsState(initialConfig);
      const ball: BallEventInput = {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 1,
        deliveryType: 'LEGAL',
        extraType: 'LEG_BYE',
        isWicket: false,
        sequenceNumber: 1,
      };

      state = processBall(state, ball);

      expect(state.totalRuns).toBe(1);
      expect(state.extras.legByes).toBe(1);
      expect(state.battingStats['p1'].runs).toBe(0);
      expect(state.battingStats['p1'].ballsFaced).toBe(1);
      expect(state.bowlingStats['b1'].runsConceded).toBe(0);
      expect(state.legalBallsCount).toBe(1);
    });

    it('Multi-run Byes (Bye 4) and Leg-Byes (Leg-Bye 2)', () => {
      let state = createInitialInningsState(initialConfig);
      const bye4: BallEventInput = {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 4,
        deliveryType: 'LEGAL',
        extraType: 'BYE',
        isWicket: false,
        sequenceNumber: 1,
      };

      state = processBall(state, bye4);
      expect(state.totalRuns).toBe(4);
      expect(state.extras.byes).toBe(4);
      expect(state.bowlingStats['b1'].runsConceded).toBe(0);

      const legBye2: BallEventInput = {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 2,
        legalBallNumber: 2,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 2,
        deliveryType: 'LEGAL',
        extraType: 'LEG_BYE',
        isWicket: false,
        sequenceNumber: 2,
      };

      state = processBall(state, legBye2);
      expect(state.totalRuns).toBe(6);
      expect(state.extras.legByes).toBe(2);
      expect(state.bowlingStats['b1'].runsConceded).toBe(0);
    });
  });

  describe('4. Wicket Credit Audit (All Dismissal Types)', () => {
    const credited: DismissalType[] = ['BOWLED', 'CAUGHT', 'LBW', 'STUMPED', 'HIT_WICKET'];
    const nonCredited: DismissalType[] = ['RUN_OUT', 'RETIRED_OUT', 'TIMED_OUT', 'OBSTRUCTING_FIELD', 'HIT_THE_BALL_TWICE'];

    credited.forEach((type) => {
      it(`credits bowler for ${type}`, () => {
        let state = createInitialInningsState(initialConfig);
        const ball: BallEventInput = {
          inningsId: 'inn-1',
          overNumber: 0,
          ballNumber: 1,
          legalBallNumber: 1,
          strikerId: 'p1',
          nonStrikerId: 'p2',
          bowlerId: 'b1',
          runsBatter: 0,
          runsExtra: 0,
          deliveryType: 'LEGAL',
          isWicket: true,
          dismissalType: type,
          dismissedPlayerId: 'p1',
          sequenceNumber: 1,
        };

        state = processBall(state, ball);
        expect(state.bowlingStats['b1'].wickets).toBe(1);
        expect(state.battingStats['p1'].isOut).toBe(true);
      });
    });

    nonCredited.forEach((type) => {
      it(`does NOT credit bowler for ${type}`, () => {
        let state = createInitialInningsState(initialConfig);
        const ball: BallEventInput = {
          inningsId: 'inn-1',
          overNumber: 0,
          ballNumber: 1,
          legalBallNumber: 1,
          strikerId: 'p1',
          nonStrikerId: 'p2',
          bowlerId: 'b1',
          runsBatter: 0,
          runsExtra: 0,
          deliveryType: 'LEGAL',
          isWicket: true,
          dismissalType: type,
          dismissedPlayerId: 'p1',
          sequenceNumber: 1,
        };

        state = processBall(state, ball);
        expect(state.bowlingStats['b1'].wickets).toBe(0);
        expect(state.battingStats['p1'].isOut).toBe(true);
      });
    });
  });

  describe('5. Strike Rotation Audit', () => {
    it('verifies strike after odd runs, even runs, end of over, and odd run on final ball of over', () => {
      let state = createInitialInningsState(initialConfig);

      // Ball 1: 1 run -> strike rotates to p2
      state = processBall(state, {
        inningsId: 'inn-1', overNumber: 0, ballNumber: 1, legalBallNumber: 1,
        strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'b1',
        runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false, sequenceNumber: 1
      });
      expect(state.currentStrikerId).toBe('p2');

      // Ball 2: 2 runs -> strike remains p2
      state = processBall(state, {
        inningsId: 'inn-1', overNumber: 0, ballNumber: 2, legalBallNumber: 2,
        strikerId: 'p2', nonStrikerId: 'p1', bowlerId: 'b1',
        runsBatter: 2, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false, sequenceNumber: 2
      });
      expect(state.currentStrikerId).toBe('p2');

      // Ball 3..5: dot balls
      for (let i = 3; i <= 5; i++) {
        state = processBall(state, {
          inningsId: 'inn-1', overNumber: 0, ballNumber: i, legalBallNumber: i,
          strikerId: state.currentStrikerId, nonStrikerId: state.currentNonStrikerId, bowlerId: 'b1',
          runsBatter: 0, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false, sequenceNumber: i
        });
      }
      expect(state.currentStrikerId).toBe('p2');

      // Ball 6 (final ball of over): 1 run scored by p2
      // 1 run rotates strike to p1; end of over rotates strike BACK to p2 for start of next over!
      state = processBall(state, {
        inningsId: 'inn-1', overNumber: 0, ballNumber: 6, legalBallNumber: 6,
        strikerId: 'p2', nonStrikerId: 'p1', bowlerId: 'b1',
        runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false, sequenceNumber: 6
      });
      expect(state.displayOvers).toBe('1.0');
      expect(state.currentStrikerId).toBe('p2');
    });
  });

  describe('6. Over / Legal Ball Audit', () => {
    it('correctly tracks complex over sequence: legal, wide, legal, no-ball, bye, legal, leg-bye, legal, legal -> 1.0 overs', () => {
      let state = createInitialInningsState(initialConfig);

      // Over sequence with 6 legal balls and 2 illegal deliveries (1 wide, 1 no-ball)
      // Legal deliveries: 1 (legal), 3 (legal), 5 (bye), 6 (leg-bye), 7 (legal), 8 (legal) = 6 legal balls = 1.0 overs
      const sequence: Partial<BallEventInput>[] = [
        { deliveryType: 'LEGAL', runsBatter: 1, runsExtra: 0 },
        { deliveryType: 'WIDE', extraType: 'WIDE', runsBatter: 0, runsExtra: 1 },
        { deliveryType: 'LEGAL', runsBatter: 0, runsExtra: 0 },
        { deliveryType: 'NO_BALL', extraType: 'NO_BALL', runsBatter: 0, runsExtra: 1 },
        { deliveryType: 'LEGAL', extraType: 'BYE', runsBatter: 0, runsExtra: 1 },
        { deliveryType: 'LEGAL', extraType: 'LEG_BYE', runsBatter: 0, runsExtra: 1 },
        { deliveryType: 'LEGAL', runsBatter: 0, runsExtra: 0 },
        { deliveryType: 'LEGAL', runsBatter: 0, runsExtra: 0 },
      ];

      sequence.forEach((item, idx) => {
        state = processBall(state, {
          inningsId: 'inn-1',
          overNumber: 0,
          ballNumber: idx + 1,
          legalBallNumber: state.currentLegalBallNumber + (item.deliveryType === 'LEGAL' ? 1 : 0),
          strikerId: state.currentStrikerId,
          nonStrikerId: state.currentNonStrikerId,
          bowlerId: 'b1',
          runsBatter: item.runsBatter || 0,
          runsExtra: item.runsExtra || 0,
          deliveryType: item.deliveryType as any,
          extraType: item.extraType as any,
          isWicket: false,
          sequenceNumber: idx + 1,
        });
      });

      expect(state.legalBallsCount).toBe(6);
      expect(state.displayOvers).toBe('1.0');
      expect(state.ballEvents.length).toBe(8);
    });
  });

  describe('8 & 9. Undo & Edit Transaction Audit', () => {
    it('verifies editing normal -> wide and replaying full deterministic state', () => {
      let state = createInitialInningsState(initialConfig);

      const e1: BallEventInput = { inningsId: 'inn-1', overNumber: 0, ballNumber: 1, legalBallNumber: 1, strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'b1', runsBatter: 4, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false, sequenceNumber: 1 };
      const e2: BallEventInput = { inningsId: 'inn-1', overNumber: 0, ballNumber: 2, legalBallNumber: 2, strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'b1', runsBatter: 1, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false, sequenceNumber: 2 };

      state = processBall(state, e1);
      state = processBall(state, e2);
      expect(state.totalRuns).toBe(5);

      // Edit e1 from LEGAL (4 runs) to WIDE (1 extra run)
      const editedE1: BallEventInput = { ...e1, deliveryType: 'WIDE', extraType: 'WIDE', runsBatter: 0, runsExtra: 1 };
      const replayedState = replayInnings(initialConfig, [editedE1, e2]);

      expect(replayedState.totalRuns).toBe(2);
      expect(replayedState.extras.wides).toBe(1);
      expect(replayedState.legalBallsCount).toBe(1);
    });
  });

  describe('11. Invariant Tests', () => {
    it('verifies team total, legal balls, non-negative scores, and maximum wickets constraints', () => {
      let state = createInitialInningsState(initialConfig);

      const events: BallEventInput[] = [
        { inningsId: 'inn-1', overNumber: 0, ballNumber: 1, legalBallNumber: 1, strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'b1', runsBatter: 6, runsExtra: 0, deliveryType: 'LEGAL', isWicket: false, sequenceNumber: 1 },
        { inningsId: 'inn-1', overNumber: 0, ballNumber: 2, legalBallNumber: 1, strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'b1', runsBatter: 0, runsExtra: 1, deliveryType: 'WIDE', extraType: 'WIDE', isWicket: false, sequenceNumber: 2 },
        { inningsId: 'inn-1', overNumber: 0, ballNumber: 3, legalBallNumber: 2, strikerId: 'p1', nonStrikerId: 'p2', bowlerId: 'b1', runsBatter: 0, runsExtra: 0, deliveryType: 'LEGAL', isWicket: true, dismissalType: 'BOWLED', dismissedPlayerId: 'p1', sequenceNumber: 3 },
      ];

      for (const e of events) state = processBall(state, e);

      // Total runs invariant
      const batterTotal = Object.values(state.battingStats).reduce((sum, b) => sum + b.runs, 0);
      expect(state.totalRuns).toBe(batterTotal + state.extras.total);

      // Non-negative score invariant
      expect(state.totalRuns).toBeGreaterThanOrEqual(0);
      expect(state.wicketsCount).toBeGreaterThanOrEqual(0);
      expect(state.wicketsCount).toBeLessThanOrEqual(10);
    });
  });

  describe('12. Automatic Bowler & Batsman Selection (Cricket Rules)', () => {
    it('end of over sets lastCompletedBowlerId, pendingNextBowler=true, and rotates strike', () => {
      let state = createInitialInningsState(initialConfig);

      // Bowl 6 legal dot balls by b1
      for (let i = 1; i <= 6; i++) {
        state = processBall(state, {
          inningsId: 'inn-1',
          overNumber: 0,
          ballNumber: i,
          legalBallNumber: i,
          strikerId: state.currentStrikerId,
          nonStrikerId: state.currentNonStrikerId,
          bowlerId: 'b1',
          runsBatter: 0,
          runsExtra: 0,
          deliveryType: 'LEGAL',
          isWicket: false,
          sequenceNumber: i,
        });
      }

      expect(state.legalBallsCount).toBe(6);
      expect(state.displayOvers).toBe('1.0');
      expect(state.currentOverNumber).toBe(1);
      expect(state.currentLegalBallNumber).toBe(0);
      expect(state.lastCompletedBowlerId).toBe('b1');
      expect(state.pendingNextBowler).toBe(true);
      // End-of-over strike rotation: striker was p1, now should be p2
      expect(state.currentStrikerId).toBe('p2');
      expect(state.currentNonStrikerId).toBe('p1');
    });

    it('wicket without incomingBatterId marks dismissed batter out and flags pendingIncomingBatter', () => {
      let state = createInitialInningsState(initialConfig);

      state = processBall(state, {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'BOWLED',
        dismissedPlayerId: 'p1',
        sequenceNumber: 1,
      });

      expect(state.wicketsCount).toBe(1);
      expect(state.battingStats['p1'].isOut).toBe(true);
      expect(state.battingStats['p1'].dismissalType).toBe('BOWLED');
      expect(state.pendingIncomingBatter).toBe(true);
      expect(state.dismissedBatterPosition).toBe('STRIKER');
    });

    it('wicket with incomingBatterId immediately replaces striker and starts fresh partnership', () => {
      let state = createInitialInningsState(initialConfig);

      state = processBall(state, {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'CAUGHT',
        dismissedPlayerId: 'p1',
        fielderId: 'b2',
        incomingBatterId: 'p3',
        sequenceNumber: 1,
      });

      expect(state.wicketsCount).toBe(1);
      expect(state.currentStrikerId).toBe('p3');
      expect(state.currentNonStrikerId).toBe('p2');
      expect(state.battingStats['p3']).toBeDefined();
      expect(state.battingStats['p3'].runs).toBe(0);
      expect(state.battingStats['p3'].ballsFaced).toBe(0);
      expect(state.pendingIncomingBatter).toBe(false);
      expect(state.currentPartnership.runs).toBe(0);
      expect(state.currentPartnership.balls).toBe(0);
    });

    it('non-striker run out replaces only non-striker and preserves striker', () => {
      let state = createInitialInningsState(initialConfig);

      state = processBall(state, {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'RUN_OUT',
        dismissedPlayerId: 'p2',
        incomingBatterId: 'p3',
        sequenceNumber: 1,
      });

      expect(state.wicketsCount).toBe(1);
      expect(state.battingStats['p2'].isOut).toBe(true);
      expect(state.currentStrikerId).toBe('p1'); // Striker preserved
      expect(state.currentNonStrikerId).toBe('p3'); // Non-striker replaced
      expect(state.pendingIncomingBatter).toBe(false);
    });
  });
});
