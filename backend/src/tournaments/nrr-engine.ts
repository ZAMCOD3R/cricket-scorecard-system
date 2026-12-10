/**
 * Net Run Rate (NRR) Calculation Engine
 * 
 * Rules:
 * 1. NRR = (Total Runs Scored / Total Overs Faced) - (Total Runs Conceded / Total Overs Bowled)
 * 2. Overs are calculated strictly via legal ball counts (6 legal balls = 1 over).
 *    e.g., 19.5 overs = 19 overs + 5 legal balls = 119 legal balls.
 * 3. All-Out Rule: If a team is dismissed ALL OUT before using its allotted max overs,
 *    for NRR calculations its effective overs faced equals the full allotted max overs (e.g., 20 overs = 120 legal balls).
 * 4. No-Result matches do not contribute to NRR calculations.
 */

/**
 * Converts overs display notation (e.g., "19.5" or "20.0" or "19.3") to legal ball count.
 * "19.5" means 19 overs and 5 legal balls = 19*6 + 5 = 119 legal balls.
 */
export function oversDisplayToLegalBalls(oversDisplay: string | number): number {
  if (typeof oversDisplay === 'number') {
    const fullOvers = Math.floor(oversDisplay);
    const fractionPart = Math.round((oversDisplay - fullOvers) * 10);
    return fullOvers * 6 + fractionPart;
  }

  const str = String(oversDisplay).trim();
  if (!str.includes('.')) {
    return (parseInt(str, 10) || 0) * 6;
  }

  const [oversStr, ballsStr] = str.split('.');
  const overs = parseInt(oversStr, 10) || 0;
  const balls = parseInt(ballsStr, 10) || 0;
  return overs * 6 + balls;
}

/**
 * Converts legal ball count to overs display string (e.g. 119 -> "19.5", 120 -> "20.0")
 */
export function legalBallsToOversDisplay(legalBalls: number): string {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${overs}.${balls}`;
}

/**
 * Calculates effective legal balls faced for NRR, taking into account the All-Out rule.
 */
export function calculateEffectiveBallsFaced(
  actualLegalBallsFaced: number,
  wickets: number,
  isAllOut: boolean,
  maxOversPerInnings: number
): number {
  const maxLegalBalls = maxOversPerInnings * 6;
  if (isAllOut || wickets >= 10) {
    return maxLegalBalls;
  }
  return Math.min(actualLegalBallsFaced, maxLegalBalls);
}

/**
 * Calculates Net Run Rate (NRR) from runs and effective legal ball totals.
 * Returns NRR rounded to 3 decimal places.
 */
export function calculateNRR(
  runsFor: number,
  effectiveLegalBallsFaced: number,
  runsAgainst: number,
  effectiveLegalBallsBowled: number
): number {
  const oversFacedDecimal = effectiveLegalBallsFaced / 6;
  const oversBowledDecimal = effectiveLegalBallsBowled / 6;

  const runRateFor = oversFacedDecimal > 0 ? runsFor / oversFacedDecimal : 0;
  const runRateAgainst = oversBowledDecimal > 0 ? runsAgainst / oversBowledDecimal : 0;

  const nrr = runRateFor - runRateAgainst;

  // Round to 3 decimal places accurately
  return Math.round(nrr * 1000) / 1000;
}
