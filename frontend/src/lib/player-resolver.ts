/**
 * Player Name Resolver
 * Resolves player IDs to full human-readable registered names.
 * Falls back to 'Player unavailable' and logs a diagnostic if unresolvable.
 */

const KNOWN_DEFAULT_PLAYERS: Record<string, string> = {
  'player-1': 'Rohit Sharma',
  'player-2': 'Virat Kohli',
  'player-3': 'Jasprit Bumrah',
  'player-4': 'Ravindra Jadeja',
  'player-5': 'KL Rahul',
  'player-6': 'Shubman Gill',
  'player-7': 'Shreyas Iyer',
  'player-8': 'Suryakumar Yadav',
  'player-9': 'Hardik Pandya',
  'player-10': 'Rishabh Pant',
  'player-11': 'Ravindra Jadeja',
  'player-12': 'Kuldeep Yadav',
  'player-13': 'Mohammed Shami',
  'player-14': 'Mohammed Siraj',
  'player-15': 'Jos Buttler',
  'player-16': 'Phil Salt',
  'player-17': 'Jonny Bairstow',
  'player-18': 'Harry Brook',
  'player-19': 'Liam Livingstone',
  'player-20': 'Moeen Ali',
  'player-21': 'Sam Curran',
  'player-22': 'Chris Woakes',
  'player-23': 'Adil Rashid',
  'player-24': 'Mark Wood',
  'player-25': 'Jofra Archer',
  'player-26': 'David Warner',
  'player-27': 'Mitchell Marsh',
  'player-28': 'Glenn Maxwell',
  'player-29': 'Marcus Stoinis',
  'player-30': 'Tim David',
  'player-31': 'Pat Cummins',
  'player-32': 'Mitchell Starc',
  'player-33': 'Josh Hazlewood',
  'player-34': 'Adam Zampa',
  'player-35': 'Travis Head',
  'player-36': 'Quinton de Kock',
  'player-37': 'Aiden Markram',
  'player-38': 'Heinrich Klaasen',
  'player-39': 'David Miller',
  'player-40': 'Tristan Stubbs',
  'player-41': 'Marco Jansen',
  'player-42': 'Kagiso Rabada',
  'player-43': 'Anrich Nortje',
  'player-44': 'Keshav Maharaj',
  'player-45': 'Lungi Ngidi',
  'player-46': 'Tabraiz Shamsi',
  'p1': 'Rohit Sharma',
  'p2': 'Virat Kohli',
  'p3': 'Jasprit Bumrah',
  'b1': 'Jasprit Bumrah',
};

export function resolvePlayerName(
  playerId: string | null | undefined,
  playerNamesMap?: Record<string, string>,
  playerProfilesMap?: Map<string, { firstName: string; lastName: string }>
): string {
  if (!playerId) return 'Player';

  // 1. Direct match in API response playerNames map (ignore 'Player unavailable')
  if (
    playerNamesMap &&
    playerNamesMap[playerId] &&
    playerNamesMap[playerId] !== 'Player unavailable' &&
    !playerNamesMap[playerId].startsWith('Player player-')
  ) {
    return playerNamesMap[playerId];
  }

  // 2. Direct match in playerProfiles map
  if (playerProfilesMap && playerProfilesMap.has(playerId)) {
    const profile = playerProfilesMap.get(playerId)!;
    return `${profile.firstName} ${profile.lastName}`.trim();
  }

  // 3. Known default profiles
  if (KNOWN_DEFAULT_PLAYERS[playerId]) {
    return KNOWN_DEFAULT_PLAYERS[playerId];
  }

  // 4. Fallback check if string is already a clean name
  if (
    playerId.includes(' ') &&
    !playerId.startsWith('player-') &&
    !playerId.startsWith('p') &&
    !playerId.startsWith('Batter player-') &&
    !playerId.startsWith('Bowler player-')
  ) {
    return playerId;
  }

  // 5. Clean format for auto-generated or prefixed IDs
  if (playerId.startsWith('Batter player-') || playerId.startsWith('Bowler player-')) {
    const parts = playerId.split(' ');
    const prefix = parts[0];
    const rawId = parts[1] || '';
    return `${prefix} ${rawId.replace(/^player-/, 'P-')}`;
  }

  // Diagnostic warning for development
  if (typeof window !== 'undefined') {
    console.warn(`[PlayerResolver] Formatting fallback for player ID '${playerId}'`);
  }

  const cleanId = playerId.replace(/^player-/, '');
  return `Player ${cleanId}`;
}
