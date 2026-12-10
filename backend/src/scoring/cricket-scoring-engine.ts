import {
  InningsState,
  InningsInitialConfig,
  BallEventInput,
  BatterStats,
  BowlerStats,
  FallOfWicket,
  DismissalType,
} from './cricket-scoring-engine.types.js';

/**
 * Converts count of legal deliveries into standard cricket over display format (e.g. 11 legal balls -> "1.5")
 */
export function convertLegalBallsToOvers(legalBalls: number): string {
  const fullOvers = Math.floor(legalBalls / 6);
  const remainderBalls = legalBalls % 6;
  return `${fullOvers}.${remainderBalls}`;
}

/**
 * Converts count of legal deliveries into decimal overs for calculations (e.g. 11 legal balls -> 1.8333 overs)
 */
export function convertLegalBallsToDecimalOvers(legalBalls: number): number {
  const fullOvers = Math.floor(legalBalls / 6);
  const remainderBalls = legalBalls % 6;
  return fullOvers + remainderBalls / 6;
}

/**
 * Checks whether a dismissal type credits the bowler with a wicket
 */
export function isBowlerCreditedWicket(dismissalType?: DismissalType | null): boolean {
  if (!dismissalType) return false;
  const creditedTypes: DismissalType[] = ['BOWLED', 'CAUGHT', 'LBW', 'STUMPED', 'HIT_WICKET'];
  return creditedTypes.includes(dismissalType);
}

/**
 * Creates a fresh, empty InningsState from configuration
 */
export function createInitialInningsState(config: InningsInitialConfig): InningsState {
  return {
    inningsId: config.inningsId,
    matchId: config.matchId,
    inningsNumber: config.inningsNumber,
    battingTeamId: config.battingTeamId,
    bowlingTeamId: config.bowlingTeamId,
    maxOvers: config.maxOvers,
    targetRuns: config.targetRuns ?? null,
    totalRuns: 0,
    wicketsCount: 0,
    legalBallsCount: 0,
    displayOvers: '0.0',
    currentOverNumber: 0,
    currentLegalBallNumber: 0,
    currentStrikerId: config.initialStrikerId,
    currentNonStrikerId: config.initialNonStrikerId,
    currentBowlerId: config.initialBowlerId,
    lastCompletedBowlerId: null,
    pendingNextBowler: false,
    pendingIncomingBatter: false,
    dismissedBatterPosition: null,
    status: 'IN_PROGRESS',
    isTargetReached: false,
    extras: {
      wides: 0,
      noBalls: 0,
      byes: 0,
      legByes: 0,
      penalty: 0,
      total: 0,
    },
    battingStats: {
      [config.initialStrikerId]: createInitialBatterStats(config.initialStrikerId),
      [config.initialNonStrikerId]: createInitialBatterStats(config.initialNonStrikerId),
    },
    bowlingStats: {
      [config.initialBowlerId]: createInitialBowlerStats(config.initialBowlerId),
    },
    fallOfWickets: [],
    currentPartnership: {
      player1Id: config.initialStrikerId,
      player2Id: config.initialNonStrikerId,
      runs: 0,
      balls: 0,
      isActive: true,
    },
    completedPartnerships: [],
    ballEvents: [],
  };
}

function createInitialBatterStats(playerId: string): BatterStats {
  return {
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

function createInitialBowlerStats(playerId: string): BowlerStats {
  return {
    playerId,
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

/**
 * Pure, deterministic function to process a single BallEvent onto an existing InningsState
 */
export function processBall(currentState: InningsState, event: BallEventInput): InningsState {
  if (currentState.status === 'COMPLETED') {
    throw new Error('Cannot process ball on a completed innings');
  }

  // Deep clone state to ensure pure immutability
  const state: InningsState = JSON.parse(JSON.stringify(currentState));

  const isWide = event.deliveryType === 'WIDE' || event.extraType === 'WIDE';
  const isNoBall = event.deliveryType === 'NO_BALL' || event.extraType === 'NO_BALL';
  const isLegalDelivery = !isWide && !isNoBall && event.deliveryType !== 'DEAD_BALL';

  const runsBatter = event.runsBatter || 0;
  const runsExtra = event.runsExtra || 0;
  const totalBallRuns = runsBatter + runsExtra;

  // 1. Update Team Total Score
  state.totalRuns += totalBallRuns;

  // 2. Update Extras Breakdown
  if (isWide) {
    state.extras.wides += runsExtra > 0 ? runsExtra : 1;
    state.extras.total += runsExtra > 0 ? runsExtra : 1;
  } else if (isNoBall) {
    const penalty = event.extraType === 'NO_BALL' ? 1 : runsExtra;
    state.extras.noBalls += penalty > 0 ? penalty : 1;
    state.extras.total += penalty > 0 ? penalty : 1;
  } else if (event.extraType === 'BYE') {
    state.extras.byes += runsExtra;
    state.extras.total += runsExtra;
  } else if (event.extraType === 'LEG_BYE') {
    state.extras.legByes += runsExtra;
    state.extras.total += runsExtra;
  } else if (event.extraType === 'PENALTY') {
    state.extras.penalty += runsExtra;
    state.extras.total += runsExtra;
  }

  // 3. Batter Statistics Update
  const strikerId = event.strikerId || state.currentStrikerId;
  if (!state.battingStats[strikerId]) {
    state.battingStats[strikerId] = createInitialBatterStats(strikerId);
  }
  const batter = state.battingStats[strikerId];

  // Batter runs
  if (runsBatter > 0) {
    batter.runs += runsBatter;
    if (runsBatter === 1) batter.ones += 1;
    else if (runsBatter === 2) batter.twos += 1;
    else if (runsBatter === 3) batter.threes += 1;
    else if (runsBatter === 4) batter.fours += 1;
    else if (runsBatter === 6) batter.sixes += 1;
  } else if (isLegalDelivery && totalBallRuns === 0) {
    batter.dots += 1;
  }

  // Balls faced (Neither Wide nor No-Ball counts as batter ball faced per prompt Section 2)
  if (!isWide && !isNoBall) {
    batter.ballsFaced += 1;
  }

  // Strike rate calculation
  batter.strikeRate = batter.ballsFaced > 0 ? Number(((batter.runs / batter.ballsFaced) * 100).toFixed(2)) : 0.0;

  // 4. Bowler Statistics Update
  const bowlerId = event.bowlerId || state.currentBowlerId;
  if (!state.bowlingStats[bowlerId]) {
    state.bowlingStats[bowlerId] = createInitialBowlerStats(bowlerId);
  }
  const bowler = state.bowlingStats[bowlerId];

  if (isLegalDelivery) {
    state.legalBallsCount += 1;
    bowler.legalBalls += 1;
    state.currentLegalBallNumber += 1;
  }

  // Bowler runs conceded: batter runs + wide runs + no-ball penalty (excludes byes and leg-byes)
  let bowlerConcededOnThisBall = runsBatter;
  if (isWide) {
    bowlerConcededOnThisBall += runsExtra > 0 ? runsExtra : 1;
    bowler.wides += 1;
  } else if (isNoBall) {
    bowlerConcededOnThisBall += runsExtra > 0 ? runsExtra : 1;
    bowler.noBalls += 1;
  }
  bowler.runsConceded += bowlerConcededOnThisBall;

  if (isLegalDelivery && totalBallRuns === 0) {
    bowler.dots += 1;
  }

  bowler.overs = convertLegalBallsToOvers(bowler.legalBalls);
  const bowlerDecimalOvers = convertLegalBallsToDecimalOvers(bowler.legalBalls);
  bowler.economy = bowlerDecimalOvers > 0 ? Number((bowler.runsConceded / bowlerDecimalOvers).toFixed(2)) : 0.0;

  // 5. Wicket & Fall of Wicket Update
  if (event.isWicket) {
    state.wicketsCount += 1;

    const dismissedId = event.dismissedPlayerId || strikerId;
    if (!state.battingStats[dismissedId]) {
      state.battingStats[dismissedId] = createInitialBatterStats(dismissedId);
    }
    const dismissedBatter = state.battingStats[dismissedId];
    dismissedBatter.isOut = true;
    dismissedBatter.dismissalType = event.dismissalType || 'BOWLED';
    dismissedBatter.bowlerId = isBowlerCreditedWicket(event.dismissalType) ? bowlerId : null;
    dismissedBatter.fielderId = event.fielderId || null;

    if (isBowlerCreditedWicket(event.dismissalType)) {
      bowler.wickets += 1;
    }

    bowler.bowlingAverage = bowler.wickets > 0 ? Number((bowler.runsConceded / bowler.wickets).toFixed(2)) : null;
    bowler.bowlingStrikeRate = bowler.wickets > 0 ? Number((bowler.legalBalls / bowler.wickets).toFixed(2)) : null;

    // Record Fall of Wicket
    const fow: FallOfWicket = {
      wicketNumber: state.wicketsCount,
      dismissedPlayerId: dismissedId,
      runs: state.totalRuns,
      overs: convertLegalBallsToOvers(state.legalBallsCount),
      overNumber: state.currentOverNumber,
      ballNumber: state.currentLegalBallNumber,
    };
    state.fallOfWickets.push(fow);

    // Close partnership
    state.currentPartnership.runs += totalBallRuns;
    if (!isWide) state.currentPartnership.balls += 1;
    state.currentPartnership.isActive = false;
    state.completedPartnerships.push({ ...state.currentPartnership });

    // Handle Incoming Batter
    if (event.incomingBatterId) {
      if (dismissedId === state.currentNonStrikerId) {
        state.currentNonStrikerId = event.incomingBatterId;
      } else {
        state.currentStrikerId = event.incomingBatterId;
      }
      if (!state.battingStats[event.incomingBatterId]) {
        state.battingStats[event.incomingBatterId] = createInitialBatterStats(event.incomingBatterId);
      }
      state.currentPartnership = {
        player1Id: state.currentStrikerId,
        player2Id: state.currentNonStrikerId,
        runs: 0,
        balls: 0,
        isActive: true,
      };
      state.pendingIncomingBatter = false;
      state.dismissedBatterPosition = null;
    } else {
      state.pendingIncomingBatter = true;
      state.dismissedBatterPosition = dismissedId === state.currentNonStrikerId ? 'NON_STRIKER' : 'STRIKER';
    }
  } else {
    // Update active partnership
    state.currentPartnership.runs += totalBallRuns;
    if (!isWide) state.currentPartnership.balls += 1;
  }

  // 6. Update Display Overs & Over Transition
  state.displayOvers = convertLegalBallsToOvers(state.legalBallsCount);

  // 7. Strike Rotation Logic
  // Physical runs taken on the field determines mid-over rotation
  // For normal runs, odd runs rotate strike.
  // For byes/leg-byes/wides, if odd runs were physically run, strike rotates.
  const physicalRunsTaken = runsBatter + (event.extraType === 'BYE' || event.extraType === 'LEG_BYE' ? runsExtra : 0);
  const shouldRotateForRuns = physicalRunsTaken % 2 !== 0;

  if (shouldRotateForRuns) {
    const temp = state.currentStrikerId;
    state.currentStrikerId = state.currentNonStrikerId;
    state.currentNonStrikerId = temp;
  }

  // Check end of over (6 legal balls completed)
  const isOverCompleted = isLegalDelivery && state.currentLegalBallNumber === 6;
  if (isOverCompleted) {
    // End of over strike rotation
    const temp = state.currentStrikerId;
    state.currentStrikerId = state.currentNonStrikerId;
    state.currentNonStrikerId = temp;

    // Reset current over legal ball count
    state.currentOverNumber += 1;
    state.currentLegalBallNumber = 0;

    // Record last completed bowler
    state.lastCompletedBowlerId = bowlerId;

    if (event.nextBowlerId && event.nextBowlerId !== bowlerId) {
      state.currentBowlerId = event.nextBowlerId;
      if (!state.bowlingStats[event.nextBowlerId]) {
        state.bowlingStats[event.nextBowlerId] = createInitialBowlerStats(event.nextBowlerId);
      }
      state.pendingNextBowler = false;
    } else {
      state.pendingNextBowler = true;
    }
  }

  // 8. Innings Completion Conditions
  // Condition 1: All out (10 wickets in standard 11-player cricket)
  const isAllOut = state.wicketsCount >= 10;
  // Condition 2: Max allotted overs reached
  const isMaxOversReached = state.legalBallsCount >= state.maxOvers * 6;
  // Condition 3: Target reached in 2nd innings
  if (state.targetRuns && state.totalRuns >= state.targetRuns) {
    state.isTargetReached = true;
  }

  if (isAllOut || isMaxOversReached || state.isTargetReached) {
    state.status = 'COMPLETED';
    state.pendingNextBowler = false;
    state.pendingIncomingBatter = false;
  }

  // Save event to history
  state.ballEvents.push(event);

  return state;
}

/**
 * Replays a full sequence of ball events from initial config to generate state
 */
export function replayInnings(config: InningsInitialConfig, events: BallEventInput[]): InningsState {
  let state = createInitialInningsState(config);

  // Sort events by sequence number to ensure deterministic order
  const sortedEvents = [...events].sort((a, b) => a.sequenceNumber - b.sequenceNumber);

  for (const event of sortedEvents) {
    state = processBall(state, event);
  }

  return state;
}
