import { describe, it, expect } from 'vitest';
import {
  oversDisplayToLegalBalls,
  legalBallsToOversDisplay,
  calculateEffectiveBallsFaced,
  calculateNRR,
} from './nrr-engine.js';

describe('NRR Engine', () => {
  describe('oversDisplayToLegalBalls', () => {
    it('converts 19.5 overs to 119 legal balls (NOT decimal 19.5)', () => {
      expect(oversDisplayToLegalBalls('19.5')).toBe(119); // 19*6 + 5
      expect(oversDisplayToLegalBalls(19.5)).toBe(119);
    });

    it('converts 20.0 overs to 120 legal balls', () => {
      expect(oversDisplayToLegalBalls('20.0')).toBe(120);
      expect(oversDisplayToLegalBalls('20')).toBe(120);
    });

    it('converts 0.1 over to 1 legal ball', () => {
      expect(oversDisplayToLegalBalls('0.1')).toBe(1);
    });
  });

  describe('legalBallsToOversDisplay', () => {
    it('converts 119 legal balls to "19.5"', () => {
      expect(legalBallsToOversDisplay(119)).toBe('19.5');
    });

    it('converts 120 legal balls to "20.0"', () => {
      expect(legalBallsToOversDisplay(120)).toBe('20.0');
    });
  });

  describe('calculateEffectiveBallsFaced (All-Out Rule)', () => {
    it('uses full max overs (120 balls for 20 overs) if team is ALL OUT in 17.3 overs', () => {
      const actualBalls = oversDisplayToLegalBalls('17.3'); // 17*6 + 3 = 105
      const effectiveBalls = calculateEffectiveBallsFaced(actualBalls, 10, true, 20);
      expect(effectiveBalls).toBe(120); // Full 20 overs = 120 balls
    });

    it('uses actual balls faced if team is NOT all out', () => {
      const actualBalls = oversDisplayToLegalBalls('18.4'); // 18*6 + 4 = 112
      const effectiveBalls = calculateEffectiveBallsFaced(actualBalls, 6, false, 20);
      expect(effectiveBalls).toBe(112);
    });
  });

  describe('calculateNRR', () => {
    it('calculates positive NRR accurately', () => {
      // Team A: Scored 180 in 20 overs (120 balls). Conceded 140 in 20 overs (120 balls).
      // RR For = 180 / 20 = 9.00
      // RR Against = 140 / 20 = 7.00
      // NRR = +2.000
      const nrr = calculateNRR(180, 120, 140, 120);
      expect(nrr).toBe(2.000);
    });

    it('calculates negative NRR accurately', () => {
      // Team B: Scored 120 in 20 overs (120 balls). Conceded 180 in 20 overs (120 balls).
      // NRR = -3.000
      const nrr = calculateNRR(120, 120, 180, 120);
      expect(nrr).toBe(-3.000);
    });

    it('handles zero balls safely', () => {
      const nrr = calculateNRR(0, 0, 0, 0);
      expect(nrr).toBe(0.000);
    });
  });
});
