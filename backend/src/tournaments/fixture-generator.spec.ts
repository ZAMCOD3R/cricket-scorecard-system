import { describe, it, expect } from 'vitest';
import { generateLeagueFixtures } from './fixture-generator.js';

describe('Fixture Generator Engine', () => {
  it('generates correct round-robin fixtures for 4 teams without self-matches', () => {
    const teams = ['team-1', 'team-2', 'team-3', 'team-4'];
    const fixtures = generateLeagueFixtures(teams);

    // For 4 teams, single round robin total matches = 4 * 3 / 2 = 6 matches
    expect(fixtures).toHaveLength(6);

    // Verify no self-matches
    for (const fixture of fixtures) {
      expect(fixture.team1Id).not.toBe(fixture.team2Id);
      expect(fixture.stage).toBe('LEAGUE');
    }

    // Verify match numbers are 1..6
    expect(fixtures.map((f) => f.matchNumber)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('is completely deterministic for identical input team list', () => {
    const teams = ['team-c', 'team-a', 'team-d', 'team-b'];
    const fixtures1 = generateLeagueFixtures(teams);
    const fixtures2 = generateLeagueFixtures(teams);

    expect(fixtures1).toEqual(fixtures2);
  });

  it('assigns multiple grounds in round-robin sequence', () => {
    const teams = ['t1', 't2', 't3', 't4'];
    const grounds = ['Ground A', 'Ground B'];

    const fixtures = generateLeagueFixtures(teams, { oversPerInnings: 20, grounds });

    expect(fixtures[0].venue).toBe('Ground A');
    expect(fixtures[1].venue).toBe('Ground B');
    expect(fixtures[2].venue).toBe('Ground A');
    expect(fixtures[3].venue).toBe('Ground B');
  });

  it('generates correct fixture count for 8 teams (28 matches)', () => {
    const teams = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];
    const fixtures = generateLeagueFixtures(teams);
    // 8 * 7 / 2 = 28
    expect(fixtures).toHaveLength(28);
  });
});
