import { describe, it, expect } from 'vitest';
import {
  calculateOverMetrics,
  detectMomentumPhases,
  calculatePlayerInsights,
  formatDeliveryLabel,
} from './cricket-momentum-engine.js';
import {
  InningsState,
  BallEventInput,
} from '../../scoring/cricket-scoring-engine.types.js';

function createMockInningsState(ballEvents: BallEventInput[]): InningsState {
  const totalRuns = ballEvents.reduce((acc, b) => acc + b.runsBatter + b.runsExtra, 0);
  const wicketsCount = ballEvents.filter((b) => b.isWicket).length;
  const legalBallsCount = ballEvents.filter((b) => b.deliveryType === 'LEGAL').length;
  const fullOvers = Math.floor(legalBallsCount / 6);
  const remBalls = legalBallsCount % 6;

  return {
    inningsId: 'inn-test-1',
    matchId: 'match-test-1',
    inningsNumber: 1,
    battingTeamId: 't1',
    bowlingTeamId: 't2',
    maxOvers: 20,
    totalRuns,
    wicketsCount,
    legalBallsCount,
    displayOvers: `${fullOvers}.${remBalls}`,
    currentOverNumber: fullOvers,
    currentLegalBallNumber: remBalls,
    currentStrikerId: 'p1',
    currentNonStrikerId: 'p2',
    currentBowlerId: 'b1',
    status: 'IN_PROGRESS',
    isTargetReached: false,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 },
    battingStats: {
      p1: {
        playerId: 'p1',
        runs: 45,
        ballsFaced: 30,
        fours: 5,
        sixes: 1,
        dots: 10,
        ones: 12,
        twos: 2,
        threes: 0,
        isOut: false,
        strikeRate: 150.0,
      },
    },
    bowlingStats: {
      b1: {
        playerId: 'b1',
        overs: '2.0',
        legalBalls: 12,
        maidens: 0,
        runsConceded: 18,
        wickets: 1,
        dots: 4,
        wides: 0,
        noBalls: 0,
        economy: 9.0,
        bowlingAverage: 18.0,
        bowlingStrikeRate: 12.0,
      },
    },
    fallOfWickets: [],
    currentPartnership: {
      player1Id: 'p1',
      player2Id: 'p2',
      runs: 45,
      balls: 30,
      isActive: true,
    },
    completedPartnerships: [],
    ballEvents,
    playerNames: {
      p1: 'Rohit Sharma',
      p2: 'Virat Kohli',
      b1: 'Jasprit Bumrah',
    },
  };
}

describe('Cricket Momentum Engine', () => {
  it('should correctly format delivery labels for all cricket events', () => {
    expect(
      formatDeliveryLabel({
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 4,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 1,
        inningsId: 'inn-1',
      })
    ).toBe('4');

    expect(
      formatDeliveryLabel({
        overNumber: 0,
        ballNumber: 2,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 1,
        deliveryType: 'WIDE',
        isWicket: false,
        sequenceNumber: 2,
        inningsId: 'inn-1',
      })
    ).toBe('wd');

    expect(
      formatDeliveryLabel({
        overNumber: 0,
        ballNumber: 3,
        legalBallNumber: 2,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'BOWLED',
        sequenceNumber: 3,
        inningsId: 'inn-1',
      })
    ).toBe('W');
  });

  it('should calculate accurate over-by-over metrics with extras and wickets', () => {
    const balls: BallEventInput[] = [
      // Over 1 (overNumber = 0): 0, 4, 1, 6, 1wd, 0, 1 = 13 runs, 6 legal balls
      {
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
        isWicket: false,
        sequenceNumber: 1,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 2,
        legalBallNumber: 2,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 4,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 2,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 3,
        legalBallNumber: 3,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 1,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 3,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 4,
        legalBallNumber: 4,
        strikerId: 'p2',
        nonStrikerId: 'p1',
        bowlerId: 'b1',
        runsBatter: 6,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 4,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 5,
        legalBallNumber: 4,
        strikerId: 'p2',
        nonStrikerId: 'p1',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 1,
        deliveryType: 'WIDE',
        isWicket: false,
        sequenceNumber: 5,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 6,
        legalBallNumber: 5,
        strikerId: 'p2',
        nonStrikerId: 'p1',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 6,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 7,
        legalBallNumber: 6,
        strikerId: 'p2',
        nonStrikerId: 'p1',
        bowlerId: 'b1',
        runsBatter: 1,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 7,
      },
    ];

    const state = createMockInningsState(balls);
    const overs = calculateOverMetrics(state);

    expect(overs.length).toBe(1);
    const over1 = overs[0];
    expect(over1.overNumber).toBe(1);
    expect(over1.legalBalls).toBe(6);
    expect(over1.runsScored).toBe(13);
    expect(over1.extras).toBe(1);
    expect(over1.fours).toBe(1);
    expect(over1.sixes).toBe(1);
    expect(over1.wickets).toBe(0);
    expect(over1.isCompleted).toBe(true);
    expect(over1.cumulativeRuns).toBe(13);
  });

  it('should detect a Batting Advantage phase when scoring rapidly with 0 wickets', () => {
    // Generate 3 overs with 12, 14, 16 runs without wickets
    const balls: BallEventInput[] = [];
    let seq = 1;

    for (let ov = 0; ov < 3; ov++) {
      for (let b = 1; b <= 6; b++) {
        balls.push({
          inningsId: 'inn-1',
          overNumber: ov,
          ballNumber: b,
          legalBallNumber: b,
          strikerId: 'p1',
          nonStrikerId: 'p2',
          bowlerId: 'b1',
          runsBatter: ov === 0 ? 2 : ov === 1 ? (b % 2 === 0 ? 4 : 1) : 3,
          runsExtra: 0,
          deliveryType: 'LEGAL',
          isWicket: false,
          sequenceNumber: seq++,
        });
      }
    }

    const state = createMockInningsState(balls);
    const overs = calculateOverMetrics(state);
    const phases = detectMomentumPhases(overs, state);

    expect(phases.length).toBeGreaterThanOrEqual(1);
    const battingPhase = phases.find((p) => p.phaseType === 'BATTING_ADVANTAGE');
    expect(battingPhase).toBeDefined();
    expect(battingPhase?.wickets).toBe(0);
    expect(battingPhase?.runs).toBeGreaterThanOrEqual(30);
    expect(battingPhase?.prePhaseScore.runs).toBe(0);
    expect(battingPhase?.postPhaseScore.runs).toBe(overs[overs.length - 1].cumulativeRuns);
  });

  it('should detect a Bowling Recovery phase when multiple wickets fall in a cluster', () => {
    // Generate 2 overs with 2 wickets and low runs
    const balls: BallEventInput[] = [
      // Over 1: wicket on ball 2 and ball 5
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 1,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 1,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 2,
        legalBallNumber: 2,
        strikerId: 'p2',
        nonStrikerId: 'p1',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'BOWLED',
        sequenceNumber: 2,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 3,
        legalBallNumber: 3,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 3,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 4,
        legalBallNumber: 4,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 1,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 4,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 5,
        legalBallNumber: 5,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'CAUGHT',
        sequenceNumber: 5,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 6,
        legalBallNumber: 6,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 6,
      },
    ];

    const state = createMockInningsState(balls);
    const overs = calculateOverMetrics(state);
    const phases = detectMomentumPhases(overs, state);

    expect(phases.length).toBeGreaterThanOrEqual(1);
    const bowlingPhase = phases.find((p) => p.phaseType === 'BOWLING_RECOVERY');
    expect(bowlingPhase).toBeDefined();
    expect(bowlingPhase?.wickets).toBe(2);
  });

  it('should calculate accurate player insights including dot ball % and boundary %', () => {
    const balls: BallEventInput[] = [
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 1,
        legalBallNumber: 1,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 4,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 1,
      },
      {
        inningsId: 'inn-1',
        overNumber: 0,
        ballNumber: 2,
        legalBallNumber: 2,
        strikerId: 'p1',
        nonStrikerId: 'p2',
        bowlerId: 'b1',
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        sequenceNumber: 2,
      },
    ];

    const state = createMockInningsState(balls);
    const insight = calculatePlayerInsights(state, 'p1', 'Rohit Sharma', 'Team Alpha');

    expect(insight.playerName).toBe('Rohit Sharma');
    expect(insight.batting).toBeDefined();
    expect(insight.batting?.runs).toBe(45);
    expect(insight.batting?.boundaryPercentage).toBeGreaterThan(0);
    expect(insight.batting?.dotBallPercentage).toBeGreaterThan(0);
  });
});
