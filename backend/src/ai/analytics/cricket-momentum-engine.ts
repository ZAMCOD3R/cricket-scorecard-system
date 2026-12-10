import {
  InningsState,
  BallEventInput,
} from '../../scoring/cricket-scoring-engine.types.js';
import {
  OverMetrics,
  DeliveryDetail,
  MomentumPhase,
  MomentumMapData,
  PlayerInsightData,
} from './cricket-analytics.types.js';

/**
 * Format ball delivery label for display
 */
export function formatDeliveryLabel(ball: BallEventInput): string {
  if (ball.isWicket) {
    if (ball.runsBatter > 0) {
      return `W+${ball.runsBatter}`;
    }
    return 'W';
  }
  if (ball.deliveryType === 'WIDE') {
    const extra = ball.runsExtra > 1 ? `${ball.runsExtra}wd` : 'wd';
    return extra;
  }
  if (ball.deliveryType === 'NO_BALL') {
    const total = ball.runsBatter + ball.runsExtra;
    return total > 1 ? `${total}nb` : 'nb';
  }
  if (ball.extraType === 'BYE') {
    return `${ball.runsExtra}b`;
  }
  if (ball.extraType === 'LEG_BYE') {
    return `${ball.runsExtra}lb`;
  }
  if (ball.extraType === 'PENALTY') {
    return `${ball.runsExtra}pen`;
  }
  return ball.runsBatter.toString();
}

/**
 * Generates deterministic cache key for an innings
 */
export function generateInningsCacheKey(inningsState: InningsState): string {
  return [
    inningsState.matchId,
    inningsState.inningsNumber,
    inningsState.ballEvents.length,
    inningsState.totalRuns,
    inningsState.wicketsCount,
    inningsState.status,
  ].join(':');
}

/**
 * Computes deterministic over-by-over metrics from authoritative BallEvent stream
 */
export function calculateOverMetrics(inningsState: InningsState): OverMetrics[] {
  const events = [...inningsState.ballEvents].sort(
    (a, b) => a.sequenceNumber - b.sequenceNumber
  );

  const playerNames = inningsState.playerNames || {};
  const getName = (id?: string | null) => (id ? playerNames[id] || `Player ${id}` : 'Unknown');

  // Group events by overNumber (0-based or 1-based, let's normalize to over 1, 2, 3...)
  // In the scoring engine, overNumber is typically 0 for 1st over, 1 for 2nd over, etc.
  const overMap = new Map<number, BallEventInput[]>();

  for (const event of events) {
    // Normalise to 1-indexed over number
    const overIdx = event.overNumber + 1;
    if (!overMap.has(overIdx)) {
      overMap.set(overIdx, []);
    }
    overMap.get(overIdx)!.push(event);
  }

  const maxRecordedOver = Math.max(
    ...Array.from(overMap.keys()),
    inningsState.currentOverNumber ? inningsState.currentOverNumber + 1 : 1
  );

  const result: OverMetrics[] = [];
  let cumulativeRuns = 0;
  let cumulativeWickets = 0;
  let cumulativeLegalBalls = 0;

  for (let overNum = 1; overNum <= maxRecordedOver; overNum++) {
    const balls = overMap.get(overNum) || [];
    if (balls.length === 0 && overNum > overMap.size) {
      continue;
    }

    let runsScored = 0;
    let wickets = 0;
    let fours = 0;
    let sixes = 0;
    let extras = 0;
    let legalBalls = 0;
    let bowlerId = '';

    const deliveries: DeliveryDetail[] = [];

    for (const b of balls) {
      bowlerId = b.bowlerId || bowlerId;
      const ballRuns = b.runsBatter + b.runsExtra;
      runsScored += ballRuns;
      extras += b.runsExtra;

      if (b.deliveryType === 'LEGAL') {
        legalBalls++;
      }

      if (b.runsBatter === 4) fours++;
      if (b.runsBatter === 6) sixes++;

      if (b.isWicket) {
        wickets++;
      }

      deliveries.push({
        sequenceNumber: b.sequenceNumber,
        label: formatDeliveryLabel(b),
        runsBatter: b.runsBatter,
        runsExtra: b.runsExtra,
        deliveryType: b.deliveryType,
        extraType: b.extraType,
        isWicket: b.isWicket,
        dismissalType: b.dismissalType,
        strikerId: b.strikerId,
        strikerName: getName(b.strikerId),
        nonStrikerId: b.nonStrikerId,
        bowlerId: b.bowlerId,
        bowlerName: getName(b.bowlerId),
      });
    }

    cumulativeRuns += runsScored;
    cumulativeWickets += wickets;
    cumulativeLegalBalls += legalBalls;

    const overFraction = legalBalls / 6;
    const runRate = overFraction > 0 ? Number((runsScored / overFraction).toFixed(2)) : 0;
    const totalOversFraction = cumulativeLegalBalls / 6;
    const cumulativeRunRate =
      totalOversFraction > 0 ? Number((cumulativeRuns / totalOversFraction).toFixed(2)) : 0;

    // Chasing targets
    let targetRuns = inningsState.targetRuns ?? null;
    let runsRequired: number | null = null;
    let ballsRemaining: number | null = null;
    let requiredRunRate: number | null = null;

    if (targetRuns && targetRuns > 0) {
      runsRequired = Math.max(0, targetRuns - cumulativeRuns);
      const totalMatchBalls = (inningsState.maxOvers || 20) * 6;
      ballsRemaining = Math.max(0, totalMatchBalls - cumulativeLegalBalls);
      const remOvers = ballsRemaining / 6;
      requiredRunRate =
        remOvers > 0 ? Number((runsRequired / remOvers).toFixed(2)) : runsRequired === 0 ? 0 : 99.99;
    }

    // Cricket Momentum Score for the over (-100 to +100)
    // 0 is par (7.0 RPO in T20, or required run rate benchmark)
    const benchmarkRPO = targetRuns && requiredRunRate ? requiredRunRate : 7.5;
    const rpoDiff = runRate - benchmarkRPO;
    let momentum = rpoDiff * 5; // e.g. 12 RPO - 7.5 = +4.5 * 5 = +22.5
    momentum += fours * 4;
    momentum += sixes * 8;
    momentum -= wickets * 30; // each wicket is a massive momentum swing for bowling team

    // Dot ball pressure (if legalBalls >= 4 and dots >= 4)
    const dotBalls = deliveries.filter((d) => d.runsBatter === 0 && d.runsExtra === 0).length;
    if (dotBalls >= 4 && wickets === 0 && runsScored <= 3) {
      momentum -= 15; // bowling containment pressure
    }

    // Clamp between -100 and +100
    const clampedMomentum = Math.max(-100, Math.min(100, Math.round(momentum)));

    result.push({
      overNumber: overNum,
      legalBalls,
      runsScored,
      wickets,
      fours,
      sixes,
      extras,
      runRate,
      cumulativeRuns,
      cumulativeWickets,
      cumulativeRunRate,
      bowlerId: bowlerId || inningsState.currentBowlerId,
      bowlerName: getName(bowlerId || inningsState.currentBowlerId),
      deliveries,
      targetRuns,
      runsRequired,
      ballsRemaining,
      requiredRunRate,
      momentumScore: clampedMomentum,
      isCompleted: legalBalls >= 6,
    });
  }

  return result;
}

/**
 * Deterministically detects significant momentum phases & turning points
 */
export function detectMomentumPhases(
  overs: OverMetrics[],
  inningsState: InningsState
): MomentumPhase[] {
  if (overs.length === 0) return [];

  const phases: MomentumPhase[] = [];
  const playerNames = inningsState.playerNames || {};
  const getName = (id?: string | null) => (id ? playerNames[id] || `Player ${id}` : 'Unknown');

  // Search window of 2 to 4 consecutive overs for high-impact phases
  let i = 0;
  while (i < overs.length) {
    let windowSize = 3;
    if (i + windowSize > overs.length) {
      windowSize = overs.length - i;
    }
    if (windowSize < 2) {
      // Single over can only be a phase if it had 2+ wickets or 20+ runs
      const single = overs[i];
      if (single.wickets >= 2 || single.runsScored >= 20) {
        const preOver = i > 0 ? overs[i - 1] : null;
        phases.push(
          createPhaseFromSlice(
            [single],
            preOver,
            single.overNumber,
            single.overNumber,
            inningsState,
            getName
          )
        );
      }
      i++;
      continue;
    }

    const slice = overs.slice(i, i + windowSize);
    const totalRuns = slice.reduce((acc, o) => acc + o.runsScored, 0);
    const totalWickets = slice.reduce((acc, o) => acc + o.wickets, 0);
    const totalLegalBalls = slice.reduce((acc, o) => acc + o.legalBalls, 0);
    const avgRunRate = totalLegalBalls > 0 ? (totalRuns / (totalLegalBalls / 6)) : 0;

    // Condition A: Batting Acceleration / Advantage (e.g. 30+ runs in 3 overs with 0 wickets, or 9.5+ RPO)
    const isBattingAdvantage = totalRuns >= 28 && totalWickets === 0 && avgRunRate >= 8.5;

    // Condition B: Bowling Recovery (e.g. 2+ wickets in window, or conceded <= 10 runs in 3 overs with a wicket)
    const isBowlingRecovery = totalWickets >= 2 || (totalWickets >= 1 && totalRuns <= 12 && windowSize >= 2);

    if (isBattingAdvantage || isBowlingRecovery) {
      const startOver = slice[0].overNumber;
      const endOver = slice[slice.length - 1].overNumber;
      const preOver = i > 0 ? overs[i - 1] : null;

      phases.push(
        createPhaseFromSlice(
          slice,
          preOver,
          startOver,
          endOver,
          inningsState,
          getName
        )
      );

      // Advance by window
      i += windowSize;
    } else {
      i++;
    }
  }

  // If no turning points met the strict criteria, synthesize at least the Powerplay or key middle phase
  if (phases.length === 0 && overs.length >= 3) {
    const powerplaySlice = overs.slice(0, Math.min(6, overs.length));
    phases.push(
      createPhaseFromSlice(
        powerplaySlice,
        null,
        1,
        powerplaySlice.length,
        inningsState,
        getName
      )
    );
  }

  return phases;
}

function createPhaseFromSlice(
  slice: OverMetrics[],
  preOver: OverMetrics | null,
  startOver: number,
  endOver: number,
  inningsState: InningsState,
  getName: (id?: string | null) => string
): MomentumPhase {
  const runs = slice.reduce((acc, o) => acc + o.runsScored, 0);
  const wickets = slice.reduce((acc, o) => acc + o.wickets, 0);
  const fours = slice.reduce((acc, o) => acc + o.fours, 0);
  const sixes = slice.reduce((acc, o) => acc + o.sixes, 0);
  const extras = slice.reduce((acc, o) => acc + o.extras, 0);
  const legalBalls = slice.reduce((acc, o) => acc + o.legalBalls, 0);
  const runRate = legalBalls > 0 ? Number((runs / (legalBalls / 6)).toFixed(2)) : 0;

  let phaseType: 'BATTING_ADVANTAGE' | 'BOWLING_RECOVERY' | 'BALANCED_STABILITY' =
    'BALANCED_STABILITY';

  if (wickets >= 2 || (wickets >= 1 && runRate < 6.0)) {
    phaseType = 'BOWLING_RECOVERY';
  } else if (runs >= 25 && wickets === 0 && runRate >= 8.0) {
    phaseType = 'BATTING_ADVANTAGE';
  } else if (runRate >= 9.0) {
    phaseType = 'BATTING_ADVANTAGE';
  }

  const preRuns = preOver ? preOver.cumulativeRuns : 0;
  const preWickets = preOver ? preOver.cumulativeWickets : 0;
  const preOvers = preOver ? `${preOver.overNumber}.0` : '0.0';

  const lastOver = slice[slice.length - 1];
  const postRuns = lastOver.cumulativeRuns;
  const postWickets = lastOver.cumulativeWickets;
  const postOvers = `${lastOver.overNumber}.${lastOver.legalBalls % 6}`;

  // Tally batters and bowlers in this slice
  const batterMap = new Map<string, { runs: number; balls: number }>();
  const bowlerMap = new Map<string, { balls: number; runs: number; wickets: number }>();

  for (const o of slice) {
    for (const d of o.deliveries) {
      if (!batterMap.has(d.strikerId)) {
        batterMap.set(d.strikerId, { runs: 0, balls: 0 });
      }
      const bEntry = batterMap.get(d.strikerId)!;
      bEntry.runs += d.runsBatter;
      if (d.deliveryType === 'LEGAL') {
        bEntry.balls++;
      }

      if (!bowlerMap.has(d.bowlerId)) {
        bowlerMap.set(d.bowlerId, { balls: 0, runs: 0, wickets: 0 });
      }
      const bowlEntry = bowlerMap.get(d.bowlerId)!;
      bowlEntry.runs += d.runsBatter + d.runsExtra;
      if (d.deliveryType === 'LEGAL') {
        bowlEntry.balls++;
      }
      if (d.isWicket) {
        bowlEntry.wickets++;
      }
    }
  }

  const keyBatters = Array.from(batterMap.entries())
    .map(([id, stats]) => ({
      playerId: id,
      name: getName(id),
      runs: stats.runs,
      balls: stats.balls,
    }))
    .sort((a, b) => b.runs - a.runs);

  const keyBowlers = Array.from(bowlerMap.entries())
    .map(([id, stats]) => {
      const full = Math.floor(stats.balls / 6);
      const rem = stats.balls % 6;
      return {
        playerId: id,
        name: getName(id),
        overs: `${full}.${rem}`,
        runs: stats.runs,
        wickets: stats.wickets,
      };
    })
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs);

  const title =
    phaseType === 'BATTING_ADVANTAGE'
      ? `Overs ${startOver}–${endOver}: Batting Surge (${runs}/${wickets})`
      : phaseType === 'BOWLING_RECOVERY'
      ? `Overs ${startOver}–${endOver}: Bowling Fightback (${wickets} wkts for ${runs})`
      : `Overs ${startOver}–${endOver}: Consolidation Phase (${runs}/${wickets})`;

  const description =
    phaseType === 'BATTING_ADVANTAGE'
      ? `The batting side gained significant control during overs ${startOver}–${endOver}, accumulating ${runs} runs (${fours}x4, ${sixes}x6) at ${runRate} RPO with ${
          wickets === 0 ? 'zero wickets conceded' : `only ${wickets} wicket lost`
        }.`
      : phaseType === 'BOWLING_RECOVERY'
      ? `The bowling side applied immense pressure across overs ${startOver}–${endOver}, claiming ${wickets} critical wicket${
          wickets > 1 ? 's' : ''
        } while restricting scoring to ${runs} runs (${runRate} RPO).`
      : `Overs ${startOver}–${endOver} remained evenly contested, yielding ${runs} runs for the loss of ${wickets} wicket${
          wickets === 1 ? '' : 's'
        } at ${runRate} RPO.`;

  return {
    phaseId: `phase-inn${inningsState.inningsNumber}-ov${startOver}-${endOver}`,
    inningsNumber: inningsState.inningsNumber,
    startOver,
    endOver,
    runs,
    wickets,
    fours,
    sixes,
    extras,
    legalBalls,
    runRate,
    phaseType,
    title,
    description,
    prePhaseScore: {
      runs: preRuns,
      wickets: preWickets,
      displayOvers: preOvers,
    },
    postPhaseScore: {
      runs: postRuns,
      wickets: postWickets,
      displayOvers: postOvers,
    },
    keyBatters,
    keyBowlers,
    confidence: 'HIGH',
  };
}

/**
 * Builds the complete MomentumMapData for an innings
 */
export function buildMomentumMapData(
  matchId: string,
  inningsState: InningsState,
  battingTeamName: string,
  bowlingTeamName: string,
  matchSituation: string
): MomentumMapData {
  const overs = calculateOverMetrics(inningsState);
  const phases = detectMomentumPhases(overs, inningsState);
  const cacheKey = generateInningsCacheKey(inningsState);

  return {
    matchId,
    inningsNumber: inningsState.inningsNumber,
    battingTeamId: inningsState.battingTeamId,
    battingTeamName,
    bowlingTeamId: inningsState.bowlingTeamId,
    bowlingTeamName,
    totalRuns: inningsState.totalRuns,
    totalWickets: inningsState.wicketsCount,
    displayOvers: inningsState.displayOvers,
    overs,
    phases,
    matchSituation,
    isLive: inningsState.status === 'IN_PROGRESS',
    targetRuns: inningsState.targetRuns,
    cacheKey,
  };
}

/**
 * Computes detailed player performance figures
 */
export function calculatePlayerInsights(
  inningsState: InningsState,
  playerId: string,
  playerName?: string,
  teamName?: string
): PlayerInsightData {
  const name = playerName || inningsState.playerNames?.[playerId] || `Player ${playerId}`;
  const battingStat = inningsState.battingStats[playerId];
  const bowlingStat = inningsState.bowlingStats[playerId];

  let role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' = 'BATTER';
  if (battingStat && bowlingStat && (bowlingStat.legalBalls > 0 || bowlingStat.wickets > 0)) {
    role = 'ALL_ROUNDER';
  } else if (bowlingStat && (!battingStat || battingStat.ballsFaced === 0)) {
    role = 'BOWLER';
  }

  // Calculate Batting details
  let battingDetails = null;
  if (battingStat) {
    const totalRuns = battingStat.runs;
    const boundaryRuns = battingStat.fours * 4 + battingStat.sixes * 6;
    const boundaryPercentage =
      totalRuns > 0 ? Number(((boundaryRuns / totalRuns) * 100).toFixed(1)) : 0;
    const dotBallPercentage =
      battingStat.ballsFaced > 0
        ? Number(((battingStat.dots / battingStat.ballsFaced) * 100).toFixed(1))
        : 0;

    // Phase breakdown from ball events
    const phaseScores = {
      powerplay: { runs: 0, balls: 0 },
      middle: { runs: 0, balls: 0 },
      death: { runs: 0, balls: 0 },
    };

    for (const b of inningsState.ballEvents) {
      if (b.strikerId === playerId) {
        const ov = b.overNumber + 1;
        const targetPhase =
          ov <= 6 ? phaseScores.powerplay : ov <= 15 ? phaseScores.middle : phaseScores.death;

        targetPhase.runs += b.runsBatter;
        if (b.deliveryType === 'LEGAL') {
          targetPhase.balls++;
        }
      }
    }

    battingDetails = {
      runs: battingStat.runs,
      ballsFaced: battingStat.ballsFaced,
      strikeRate: battingStat.strikeRate,
      fours: battingStat.fours,
      sixes: battingStat.sixes,
      dots: battingStat.dots,
      dotBallPercentage,
      boundaryPercentage,
      isOut: battingStat.isOut,
      dismissalType: battingStat.dismissalType,
      phaseScores,
    };
  }

  // Calculate Bowling details
  let bowlingDetails = null;
  if (bowlingStat) {
    const dotBallPercentage =
      bowlingStat.legalBalls > 0
        ? Number(((bowlingStat.dots / bowlingStat.legalBalls) * 100).toFixed(1))
        : 0;

    const phaseFigures = {
      powerplay: { balls: 0, runs: 0, wickets: 0 },
      middle: { balls: 0, runs: 0, wickets: 0 },
      death: { balls: 0, runs: 0, wickets: 0 },
    };

    let boundaryRuns = 0;

    for (const b of inningsState.ballEvents) {
      if (b.bowlerId === playerId) {
        const ov = b.overNumber + 1;
        const targetPhase =
          ov <= 6 ? phaseFigures.powerplay : ov <= 15 ? phaseFigures.middle : phaseFigures.death;

        const ballRuns = b.runsBatter + b.runsExtra;
        targetPhase.runs += ballRuns;
        if (b.deliveryType === 'LEGAL') {
          targetPhase.balls++;
        }
        if (b.isWicket) {
          targetPhase.wickets++;
        }
        if (b.runsBatter === 4 || b.runsBatter === 6) {
          boundaryRuns += b.runsBatter;
        }
      }
    }

    const fmtOvers = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

    bowlingDetails = {
      overs: bowlingStat.overs,
      legalBalls: bowlingStat.legalBalls,
      maidens: bowlingStat.maidens,
      runsConceded: bowlingStat.runsConceded,
      wickets: bowlingStat.wickets,
      economy: bowlingStat.economy,
      dots: bowlingStat.dots,
      dotBallPercentage,
      boundaryRuns,
      phaseFigures: {
        powerplay: {
          overs: fmtOvers(phaseFigures.powerplay.balls),
          runs: phaseFigures.powerplay.runs,
          wickets: phaseFigures.powerplay.wickets,
        },
        middle: {
          overs: fmtOvers(phaseFigures.middle.balls),
          runs: phaseFigures.middle.runs,
          wickets: phaseFigures.middle.wickets,
        },
        death: {
          overs: fmtOvers(phaseFigures.death.balls),
          runs: phaseFigures.death.runs,
          wickets: phaseFigures.death.wickets,
        },
      },
    };
  }

  return {
    playerId,
    playerName: name,
    teamName,
    role,
    batting: battingDetails,
    bowling: bowlingDetails,
  };
}
