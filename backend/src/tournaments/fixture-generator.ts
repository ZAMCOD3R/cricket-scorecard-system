import { GeneratedFixture, MatchStage } from './tournament.types.js';

export interface FixtureGeneratorOptions {
  oversPerInnings: number;
  grounds?: string[];
  startDate?: string;
}

/**
 * Generates single round-robin fixtures for a list of team IDs.
 * Deterministic generation ensures reproducible match scheduling given identical team lists.
 */
export function generateLeagueFixtures(
  teamIds: string[],
  options: FixtureGeneratorOptions = { oversPerInnings: 20 }
): GeneratedFixture[] {
  if (!teamIds || teamIds.length < 2) {
    throw new Error('At least 2 teams are required to generate fixtures');
  }

  // Sort team IDs deterministically
  const teams = [...teamIds].sort();
  const numTeams = teams.length;
  const isOdd = numTeams % 2 !== 0;

  // Add dummy team "BYE" if odd number of teams
  const list = isOdd ? [...teams, 'BYE'] : [...teams];
  const totalRounds = list.length - 1;
  const matchesPerRound = list.length / 2;

  const fixtures: GeneratedFixture[] = [];
  let matchNumber = 1;

  const grounds = options.grounds && options.grounds.length > 0 ? options.grounds : [];

  for (let round = 0; round < totalRounds; round++) {
    for (let match = 0; match < matchesPerRound; match++) {
      const homeIndex = (round + match) % (list.length - 1);
      let awayIndex = (list.length - 1 - match + round) % (list.length - 1);

      if (match === 0) {
        awayIndex = list.length - 1;
      }

      const team1 = list[homeIndex];
      const team2 = list[awayIndex];

      // Exclude BYE matches
      if (team1 !== 'BYE' && team2 !== 'BYE') {
        const ground = grounds.length > 0 ? grounds[(matchNumber - 1) % grounds.length] : undefined;

        // Alternate home/away based on round for fairness
        const [home, away] = round % 2 === 0 ? [team1, team2] : [team2, team1];

        fixtures.push({
          matchNumber,
          team1Id: home,
          team2Id: away,
          stage: 'LEAGUE' as MatchStage,
          venue: ground,
        });

        matchNumber++;
      }
    }
  }

  return fixtures;
}
