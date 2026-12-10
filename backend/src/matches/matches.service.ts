import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { SupabaseService } from '../supabase/supabase.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { InningsService } from '../innings/innings.service.js';
import { PlayersService } from '../players/players.service.js';
import { TeamsService } from '../teams/teams.service.js';
import { CompletedMatchResult } from '../tournaments/tournament.types.js';
import { BallEventInput, InningsState } from '../scoring/cricket-scoring-engine.types.js';

export interface MatchFilterDto {
  matchId?: string;
  matchNumber?: number;
  tournamentId?: string;
  teamId?: string;
  playerId?: string;
  venue?: string;
  dateFrom?: string;
  dateTo?: string;
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface MatchListItem {
  matchId: string;
  publicToken: string;
  matchNumber?: number;
  tournamentId?: string | null;
  tournamentName: string;
  stage: string;
  team1: { id: string; name: string };
  team2: { id: string; name: string };
  team1Score?: { runs: number; overs: string; wickets: number } | null;
  team2Score?: { runs: number; overs: string; wickets: number } | null;
  venue?: string;
  date?: string;
  status: string;
  result?: string | null;
  winnerId?: string | null;
  winMargin?: string | null;
}

export interface PublicScoreboardDto {
  match: {
    matchId: string;
    publicToken: string;
    tournamentId?: string | null;
    tournamentName: string;
    matchNumber?: number;
    stage: string;
    venue?: string;
    matchDate?: string;
    status: string;
    oversPerInnings: number;
    team1: { id: string; name: string; shortName?: string; logoUrl?: string };
    team2: { id: string; name: string; shortName?: string; logoUrl?: string };
    result?: string | null;
    winnerId?: string | null;
    winnerName?: string | null;
    winMargin?: string | null;
    tossWinnerId?: string | null;
    tossDecision?: string | null;
    playerOfTheMatch?: {
      id: string;
      name: string;
      teamName: string;
      summary: string;
    } | null;
    pomPlayerId?: string | null;
  };
  currentInnings?: {
    inningsId: string;
    inningsNumber: number;
    battingTeam: { id: string; name: string };
    bowlingTeam: { id: string; name: string };
    totalRuns: number;
    wicketsCount: number;
    legalBallsCount: number;
    displayOvers: string;
    currentRunRate: string;
    status: string;
    targetRuns: number | null;
    runsRequired: number | null;
    ballsRemaining: number | null;
    requiredRunRate: string | null;
    striker: {
      playerId: string;
      name: string;
      runs: number;
      ballsFaced: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      isOnStrike: boolean;
    } | null;
    nonStriker: {
      playerId: string;
      name: string;
      runs: number;
      ballsFaced: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      isOnStrike: boolean;
    } | null;
    currentBowler: {
      playerId: string;
      name: string;
      overs: string;
      runsConceded: number;
      wickets: number;
      economy: number;
      maidens: number;
    } | null;
    recentBalls: Array<{
      sequenceNumber: number;
      label: string;
      runsBatter: number;
      runsExtra: number;
      deliveryType: string;
      isWicket: boolean;
    }>;
    lastOverDeliveries: Array<{
      sequenceNumber: number;
      label: string;
      runsBatter: number;
      runsExtra: number;
      deliveryType: string;
      isWicket: boolean;
    }>;
    extras: {
      total: number;
      wides: number;
      noBalls: number;
      byes: number;
      legByes: number;
    };
    currentPartnership?: {
      runs: number;
      balls: number;
    } | null;
    ballEvents?: any[];
    playerNames?: Record<string, string>;
    pendingNextBowler?: boolean;
    pendingIncomingBatter?: boolean;
  } | null;
  inningsSummary: Array<{
    inningsNumber: number;
    battingTeamName: string;
    totalRuns: number;
    wicketsCount: number;
    displayOvers: string;
    status: string;
  }>;
  scorecard?: Record<string, unknown> | null;
}

@Injectable()
export class MatchesService {
  private publicTokenToMatchId = new Map<string, string>();
  private matchIdToPublicToken = new Map<string, string>();

  constructor(
    private readonly supabaseService: SupabaseService,
    private readonly tournamentsService: TournamentsService,
    private readonly inningsService: InningsService,
    private readonly playersService: PlayersService,
    private readonly teamsService: TeamsService
  ) {
    this.seedDefaultMatches();
    this.inningsService.onUpdate((state) => this.handleInningsUpdate(state));
  }

  async getTeamName(teamId: string | null | undefined): Promise<string> {
    if (!teamId) return 'Unknown Team';
    const team = await this.teamsService.findOne(teamId);
    if (team?.name) return team.name;
    const fallback = this.tournamentsService.getTeamName(teamId);
    if (fallback && !fallback.startsWith('Team ')) return fallback;
    return `Team ${teamId.slice(0, 8)}`;
  }

  getOrCreatePublicToken(matchId: string, preferredToken?: string): string {
    if (preferredToken) {
      this.publicTokenToMatchId.set(preferredToken, matchId);
      this.matchIdToPublicToken.set(matchId, preferredToken);
      return preferredToken;
    }
    if (this.matchIdToPublicToken.has(matchId)) {
      return this.matchIdToPublicToken.get(matchId)!;
    }
    const token = `pub_${randomBytes(12).toString('hex')}`;
    this.publicTokenToMatchId.set(token, matchId);
    this.matchIdToPublicToken.set(matchId, token);
    return token;
  }

  seedDefaultMatches() {
    const existing = this.tournamentsService.getAllMatches();
    if (existing.length === 0) {
      const defaultTournamentId = 'tourn-default-2026';
      this.tournamentsService.addTournament({
        id: defaultTournamentId,
        name: 'National Premier League 2026',
        format: 'LEAGUE',
        maxTeams: 4,
        oversPerInnings: 20,
        status: 'ONGOING',
        stage: 'LEAGUE',
        pointsConfig: { winPoints: 2, lossPoints: 0, tiePoints: 1, noResultPoints: 1 },
        qualificationCount: 2,
      });
      this.tournamentsService.registerTeamName('t1', 'Alpha Strikers');
      this.tournamentsService.registerTeamName('t2', 'Beta Warriors');
      this.tournamentsService.registerTeamName('t3', 'Gamma Lions');
      this.tournamentsService.registerTeamName('t4', 'Delta Chargers');

      const matches: CompletedMatchResult[] = [
        {
          matchId: 'match-101',
          publicToken: 'pub-alpha-beta-2026-m101',
          tournamentId: defaultTournamentId,
          matchNumber: 1,
          stage: 'LEAGUE',
          team1Id: 't1',
          team2Id: 't2',
          venue: 'National Cricket Arena, Ground 1',
          matchDate: '2026-03-01T10:00:00.000Z',
          status: 'COMPLETED',
          winnerId: 't1',
          resultType: 'WIN_RUNS',
          winMargin: '24 runs',
          oversPerInnings: 20,
          team1Innings: {
            teamId: 't1',
            runs: 164,
            legalBallsFaced: 120,
            wickets: 5,
            isAllOut: false,
          },
          team2Innings: {
            teamId: 't2',
            runs: 140,
            legalBallsFaced: 120,
            wickets: 8,
            isAllOut: false,
          },
        },
        {
          matchId: 'match-102',
          publicToken: 'pub-gamma-delta-2026-m102',
          tournamentId: defaultTournamentId,
          matchNumber: 2,
          stage: 'LEAGUE',
          team1Id: 't3',
          team2Id: 't4',
          venue: 'National Cricket Arena, Ground 2',
          matchDate: '2026-03-02T14:00:00.000Z',
          status: 'COMPLETED',
          winnerId: 't3',
          resultType: 'WIN_WICKETS',
          winMargin: '5 wickets',
          oversPerInnings: 20,
          team1Innings: {
            teamId: 't3',
            runs: 145,
            legalBallsFaced: 120,
            wickets: 9,
            isAllOut: false,
          },
          team2Innings: {
            teamId: 't4',
            runs: 148,
            legalBallsFaced: 112,
            wickets: 5,
            isAllOut: false,
          },
        },
        {
          matchId: 'match-103',
          publicToken: 'pub-alpha-gamma-2026-m103',
          tournamentId: defaultTournamentId,
          matchNumber: 3,
          stage: 'LEAGUE',
          team1Id: 't1',
          team2Id: 't3',
          venue: 'City Sports Complex',
          matchDate: '2026-03-05T10:00:00.000Z',
          status: 'UPCOMING',
          oversPerInnings: 20,
        },
        {
          matchId: 'match-demo',
          publicToken: 'pub-demo-live-score-2026',
          tournamentId: defaultTournamentId,
          matchNumber: 4,
          stage: 'LEAGUE',
          team1Id: 't1',
          team2Id: 't2',
          venue: 'National Cricket Arena, Center Pitch',
          matchDate: '2026-03-10T14:00:00.000Z',
          status: 'LIVE',
          oversPerInnings: 20,
        },
        {
          matchId: 'match-1792223318346-c3rr',
          publicToken: 'pub-match-1792223318346-c3rr',
          tournamentId: defaultTournamentId,
          matchNumber: 5,
          stage: 'LEAGUE',
          team1Id: 't1',
          team2Id: 't2',
          venue: 'Academy Cricket Ground',
          matchDate: '2026-03-10T14:00:00.000Z',
          status: 'LIVE',
          oversPerInnings: 20,
        },
      ];

      for (const m of matches) {
        if (m.publicToken) {
          this.getOrCreatePublicToken(m.matchId, m.publicToken);
        }
        this.tournamentsService.addMatch(defaultTournamentId, m);
      }

      // Initialize live demo innings for match-demo
      const demoInningsId = 'match-demo-inn1';
      this.inningsService.initializeInnings({
        inningsId: demoInningsId,
        matchId: 'match-demo',
        inningsNumber: 1,
        battingTeamId: 't1',
        bowlingTeamId: 't2',
        maxOvers: 20,
        targetRuns: null,
        initialStrikerId: 'player-1',
        initialNonStrikerId: 'player-2',
        initialBowlerId: 'player-3',
      });

      // Initialize innings and seed balls for match-1792223318346-c3rr
      const userInningsId = 'match-1792223318346-c3rr-inn1';
      this.inningsService.initializeInnings({
        inningsId: userInningsId,
        matchId: 'match-1792223318346-c3rr',
        inningsNumber: 1,
        battingTeamId: 't1',
        bowlingTeamId: 't2',
        maxOvers: 20,
        targetRuns: null,
        initialStrikerId: 'player-1',
        initialNonStrikerId: 'player-2',
        initialBowlerId: 'player-3',
      });

      void this.inningsService.recordBall(userInningsId, {
        runsBatter: 4,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        strikerId: 'player-1',
        nonStrikerId: 'player-2',
        bowlerId: 'player-3',
      });
      void this.inningsService.recordBall(userInningsId, {
        runsBatter: 1,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        strikerId: 'player-1',
        nonStrikerId: 'player-2',
        bowlerId: 'player-3',
      });
      void this.inningsService.recordBall(userInningsId, {
        runsBatter: 6,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        strikerId: 'player-2',
        nonStrikerId: 'player-1',
        bowlerId: 'player-3',
      });
      void this.inningsService.recordBall(userInningsId, {
        runsBatter: 0,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: true,
        dismissalType: 'BOWLED',
        strikerId: 'player-2',
        nonStrikerId: 'player-1',
        bowlerId: 'player-3',
      });
      void this.inningsService.recordBall(userInningsId, {
        runsBatter: 2,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        strikerId: 'player-4',
        nonStrikerId: 'player-1',
        bowlerId: 'player-3',
      });
      void this.inningsService.recordBall(userInningsId, {
        runsBatter: 1,
        runsExtra: 0,
        deliveryType: 'LEGAL',
        isWicket: false,
        strikerId: 'player-4',
        nonStrikerId: 'player-1',
        bowlerId: 'player-3',
      });
    } else {
      // Ensure all existing matches in tournamentsService have tokens
      for (const m of existing) {
        const token = m.publicToken || this.getOrCreatePublicToken(m.matchId);
        m.publicToken = token;
      }
    }
  }

  formatCricketBall(ball: BallEventInput): string {
    if (ball.isWicket) {
      return ball.runsBatter > 0 ? `W+${ball.runsBatter}` : 'W';
    }
    if (ball.deliveryType === 'WIDE') {
      return ball.runsExtra > 1 ? `${ball.runsExtra}Wd` : 'Wd';
    }
    if (ball.deliveryType === 'NO_BALL') {
      return ball.runsBatter > 0 ? `${ball.runsBatter}Nb` : 'Nb';
    }
    if (ball.extraType === 'BYE') {
      return ball.runsExtra > 1 ? `${ball.runsExtra}B` : 'B';
    }
    if (ball.extraType === 'LEG_BYE') {
      return ball.runsExtra > 1 ? `${ball.runsExtra}Lb` : 'Lb';
    }
    return `${ball.runsBatter}`;
  }

  handleInningsUpdate(state: InningsState) {
    const match = this.tournamentsService.getMatchById(state.matchId);
    if (!match) return;

    if (match.status === 'UPCOMING' && state.status === 'IN_PROGRESS') {
      match.status = 'LIVE';
    }

    const inningsList = this.inningsService.getInningsByMatchId(match.matchId);
    const inn1 = inningsList.find((i) => i.inningsNumber === 1);
    const inn2 = inningsList.find((i) => i.inningsNumber === 2);

    if (inn1) {
      match.team1Innings = {
        teamId: inn1.battingTeamId,
        runs: inn1.totalRuns,
        legalBallsFaced: inn1.legalBallsCount,
        wickets: inn1.wicketsCount,
        isAllOut: inn1.wicketsCount >= 10,
      };
    }

    if (inn2 && (inn2.legalBallsCount > 0 || inn2.status === 'COMPLETED' || inn2.wicketsCount >= 10)) {
      match.team2Innings = {
        teamId: inn2.battingTeamId,
        runs: inn2.totalRuns,
        legalBallsFaced: inn2.legalBallsCount,
        wickets: inn2.wicketsCount,
        isAllOut: inn2.wicketsCount >= 10,
      };

      this.evaluateMatchResult(match, inn1, inn2);
    }

    void this.broadcastScoreUpdate(match.matchId);
  }

  evaluateMatchResult(match: CompletedMatchResult, inn1?: InningsState, inn2?: InningsState) {
    if (!inn1 || !inn2) return;

    // A match can ONLY be concluded if 2nd innings actually has deliveries or is completed
    const target = inn2.targetRuns ?? (inn1.totalRuns + 1);
    const inn2AllOut = inn2.wicketsCount >= 10;
    const inn2OversDone = inn2.legalBallsCount >= inn2.maxOvers * 6;
    const targetReached = inn2.totalRuns >= target;
    const inn2Completed =
      (inn2.status === 'COMPLETED' || inn2AllOut || inn2OversDone) &&
      (inn2.legalBallsCount > 0 || inn2AllOut || inn2OversDone);

    if (targetReached) {
      inn2.status = 'COMPLETED';
      match.status = 'COMPLETED';
      match.winnerId = inn2.battingTeamId;
      match.resultType = 'WIN_WICKETS';
      const wicketsInHand = Math.max(1, 10 - inn2.wicketsCount);
      match.winMargin = `${wicketsInHand} ${wicketsInHand === 1 ? 'wicket' : 'wickets'}`;
      this.autoSelectPomIfEmpty(match);
    } else if (inn2Completed) {
      match.status = 'COMPLETED';
      if (inn2.totalRuns < inn1.totalRuns) {
        match.winnerId = inn1.battingTeamId;
        match.resultType = 'WIN_RUNS';
        const runDiff = inn1.totalRuns - inn2.totalRuns;
        match.winMargin = `${runDiff} ${runDiff === 1 ? 'run' : 'runs'}`;
      } else if (inn2.totalRuns === inn1.totalRuns) {
        match.winnerId = null;
        match.resultType = 'TIE';
        match.winMargin = null;
      }
      this.autoSelectPomIfEmpty(match);
    } else {
      // 2nd innings is still in progress (LIVE)
      match.status = 'LIVE';
      (match as any).result = null;
      (match as any).winnerId = null;
      (match as any).winMargin = null;
      (match as any).winnerName = null;
    }

    if (match.status === 'COMPLETED') {
      const winnerName = match.winnerId ? this.tournamentsService.getTeamName(match.winnerId) : null;
      if (winnerName && match.winMargin) {
        (match as any).result = `${winnerName} won by ${match.winMargin}`;
        (match as any).winnerName = winnerName;
      } else if (match.resultType === 'TIE') {
        (match as any).result = 'Match Tied';
        (match as any).winnerName = null;
      } else {
        (match as any).result = 'Match Completed';
      }
      (match as any).currentInningsId = inn2.inningsId;
    }
  }

  autoSelectPomIfEmpty(match: CompletedMatchResult) {
    if (match.pomPlayerId) return;
    const pom = this.calculatePlayerOfTheMatch(match);
    if (pom?.id) {
      match.pomPlayerId = pom.id;
    }
  }

  calculatePlayerOfTheMatch(match: CompletedMatchResult): {
    id: string;
    name: string;
    teamName: string;
    summary: string;
  } | null {
    const inningsList = this.inningsService.getInningsByMatchId(match.matchId);
    if (inningsList.length === 0) return null;

    interface PlayerCandidate {
      id: string;
      teamId: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      wickets: number;
      overs: string;
      runsConceded: number;
      maidens: number;
      economy: number;
      points: number;
    }

    const candidateMap = new Map<string, PlayerCandidate>();

    for (const inn of inningsList) {
      for (const b of Object.values(inn.battingStats || {})) {
        if (!candidateMap.has(b.playerId)) {
          candidateMap.set(b.playerId, {
            id: b.playerId,
            teamId: inn.battingTeamId,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            wickets: 0,
            overs: '0.0',
            runsConceded: 0,
            maidens: 0,
            economy: 0,
            points: 0,
          });
        }
        const c = candidateMap.get(b.playerId)!;
        c.runs += b.runs;
        c.balls += b.ballsFaced;
        c.fours += b.fours;
        c.sixes += b.sixes;
      }

      for (const bowl of Object.values(inn.bowlingStats || {})) {
        if (!candidateMap.has(bowl.playerId)) {
          candidateMap.set(bowl.playerId, {
            id: bowl.playerId,
            teamId: inn.bowlingTeamId,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            wickets: 0,
            overs: '0.0',
            runsConceded: 0,
            maidens: 0,
            economy: 0,
            points: 0,
          });
        }
        const c = candidateMap.get(bowl.playerId)!;
        c.wickets += bowl.wickets;
        c.runsConceded += bowl.runsConceded;
        c.maidens += bowl.maidens;
        c.overs = bowl.overs;
        c.economy = bowl.economy;
      }
    }

    if (candidateMap.size === 0) return null;

    for (const c of candidateMap.values()) {
      let pts = 0;
      pts += c.runs;
      if (c.runs >= 100) pts += 40;
      else if (c.runs >= 50) pts += 20;
      pts += c.fours * 1 + c.sixes * 2;

      pts += c.wickets * 25;
      if (c.wickets >= 5) pts += 40;
      else if (c.wickets >= 3) pts += 20;
      pts += c.maidens * 10;
      if (c.wickets > 0 && c.economy <= 6.0) pts += 10;

      c.points = pts;
    }

    const sorted = Array.from(candidateMap.values()).sort((a, b) => b.points - a.points);
    const chosen = match.pomPlayerId
      ? candidateMap.get(match.pomPlayerId) || sorted[0]
      : sorted[0];

    if (!chosen) return null;

    const resolvedName = this.playersService.resolvePlayerName(chosen.id);
    const teamName = this.tournamentsService.getTeamName(chosen.teamId);

    const parts: string[] = [];
    if (chosen.runs > 0) {
      parts.push(`${chosen.runs} (${chosen.balls}b)`);
    }
    if (chosen.wickets > 0) {
      parts.push(`${chosen.wickets}/${chosen.runsConceded} (${chosen.overs} ov)`);
    }
    const summary = parts.length > 0 ? parts.join(' & ') : `${chosen.points} impact pts`;

    return {
      id: chosen.id,
      name: resolvedName,
      teamName,
      summary,
    };
  }

  async broadcastScoreUpdate(matchId: string): Promise<void> {
    try {
      const match = this.tournamentsService.getMatchById(matchId);
      if (!match) return;
      const publicToken = match.publicToken || this.getOrCreatePublicToken(matchId);
      const scoreboard = await this.getPublicScoreboard(publicToken);

      const client = this.supabaseService.getClient();
      if (client && client.channel) {
        const url = (client as any)?.supabaseUrl || '';
        if (url.includes('test.supabase.co') || url.includes('placeholder')) {
          return;
        }
        const channel = client.channel(`match_${publicToken}`);
        channel
          .send({
            type: 'broadcast',
            event: 'score_update',
            payload: scoreboard,
          })
          .catch(() => {
            // Safe catch: realtime broadcast failure must not halt scoring
          });
      }
    } catch {
      // Safe catch: do not bubble broadcast errors to scorer
    }
  }

  async findAll(filters: MatchFilterDto = {}): Promise<{
    items: MatchListItem[];
    totalItems: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    const rawMatches = this.tournamentsService.getAllMatches();

    let items: MatchListItem[] = await Promise.all(
      rawMatches.map(async (m) => {
        const tournamentName = m.tournamentId
          ? this.tournamentsService.getTournamentName(m.tournamentId)
          : 'Standalone Match';
        const team1Name = await this.getTeamName(m.team1Id);
        const team2Name = await this.getTeamName(m.team2Id);
        const publicToken = m.publicToken || this.getOrCreatePublicToken(m.matchId);

        const inningsList = this.inningsService.getInningsByMatchId(m.matchId);
        const inn1 = inningsList.find((i) => i.inningsNumber === 1);
        const inn2 = inningsList.find((i) => i.inningsNumber === 2);

        let team1Score = null;
        let team2Score = null;

        if (inn1) {
          team1Score = {
            runs: inn1.totalRuns,
            overs: inn1.displayOvers,
            wickets: inn1.wicketsCount,
          };
        } else if (m.team1Innings) {
          const fullOvers = Math.floor(m.team1Innings.legalBallsFaced / 6);
          const remBalls = m.team1Innings.legalBallsFaced % 6;
          team1Score = {
            runs: m.team1Innings.runs,
            overs: `${fullOvers}.${remBalls}`,
            wickets: m.team1Innings.wickets,
          };
        }

        if (inn2) {
          team2Score = {
            runs: inn2.totalRuns,
            overs: inn2.displayOvers,
            wickets: inn2.wicketsCount,
          };
        } else if (m.team2Innings) {
          const fullOvers = Math.floor(m.team2Innings.legalBallsFaced / 6);
          const remBalls = m.team2Innings.legalBallsFaced % 6;
          team2Score = {
            runs: m.team2Innings.runs,
            overs: `${fullOvers}.${remBalls}`,
            wickets: m.team2Innings.wickets,
          };
        }

        let resultText: string | null = null;
        if (m.winnerId) {
          const winTeamName = await this.getTeamName(m.winnerId);
          resultText = `${winTeamName} won ${m.winMargin ? 'by ' + m.winMargin : ''}`.trim();
        } else if (m.status === 'COMPLETED') {
          resultText = 'Match Tied / No Result';
        }

        return {
          matchId: m.matchId,
          publicToken,
          matchNumber: m.matchNumber,
          tournamentId: m.tournamentId || null,
          tournamentName,
          stage: m.stage,
          team1: { id: m.team1Id, name: team1Name },
          team2: { id: m.team2Id, name: team2Name },
          team1Score,
          team2Score,
          venue: m.venue,
          date: m.matchDate,
          status: m.status,
          result: resultText,
          winnerId: m.winnerId,
          winMargin: m.winMargin,
        };
      })
    );

    if (filters.matchId) {
      items = items.filter((m) => m.matchId === filters.matchId);
    }
    if (filters.matchNumber !== undefined) {
      items = items.filter((m) => m.matchNumber === filters.matchNumber);
    }
    if (filters.tournamentId) {
      items = items.filter((m) => m.tournamentId === filters.tournamentId);
    }
    if (filters.teamId) {
      items = items.filter((m) => m.team1.id === filters.teamId || m.team2.id === filters.teamId);
    }
    if (filters.venue) {
      items = items.filter((m) => m.venue && m.venue.toLowerCase().includes(filters.venue!.toLowerCase()));
    }
    if (filters.status) {
      items = items.filter((m) => m.status.toUpperCase() === filters.status!.toUpperCase());
    }
    if (filters.dateFrom) {
      items = items.filter((m) => m.date && m.date >= filters.dateFrom!);
    }
    if (filters.dateTo) {
      items = items.filter((m) => m.date && m.date <= filters.dateTo!);
    }
    if (filters.playerId) {
      items = items.filter((m) => {
        const innList = this.inningsService.getInningsByMatchId(m.matchId);
        for (const inn of innList) {
          if (inn.battingStats[filters.playerId!] || inn.bowlingStats[filters.playerId!]) {
            return true;
          }
        }
        return false;
      });
    }
    if (filters.search) {
      const q = filters.search.toLowerCase().trim();
      items = items.filter(
        (m) =>
          m.matchId.toLowerCase().includes(q) ||
          m.tournamentName.toLowerCase().includes(q) ||
          m.team1.name.toLowerCase().includes(q) ||
          m.team2.name.toLowerCase().includes(q) ||
          (m.venue && m.venue.toLowerCase().includes(q)) ||
          (m.matchNumber && m.matchNumber.toString().includes(q))
      );
    }

    const totalItems = items.length;
    const page = Math.max(1, filters.page || 1);
    const pageSize = Math.max(1, Math.min(100, filters.pageSize || 20));
    const totalPages = Math.ceil(totalItems / pageSize) || 1;

    const startIndex = (page - 1) * pageSize;
    const paginatedItems = items.slice(startIndex, startIndex + pageSize);

    return {
      items: paginatedItems,
      totalItems,
      page,
      pageSize,
      totalPages,
    };
  }

  async findOne(id: string) {
    let match: CompletedMatchResult | undefined = this.tournamentsService.getMatchById(id);
    if (!match) {
      const inningsList = this.inningsService.getInningsByMatchId(id);
      if (inningsList.length > 0) {
        const team1Id = inningsList[0]?.battingTeamId || 't1';
        const team2Id = inningsList[0]?.bowlingTeamId || 't2';
        const publicToken = this.getOrCreatePublicToken(id);
        const isInn2Done = inningsList.some((i) => i.inningsNumber === 2 && i.status === 'COMPLETED');
        match = {
          matchId: id,
          publicToken,
          tournamentId: null,
          matchNumber: 1,
          stage: 'LEAGUE',
          team1Id,
          team2Id,
          venue: 'Academy Cricket Ground',
          matchDate: new Date().toISOString(),
          status: isInn2Done ? 'COMPLETED' : 'LIVE',
          oversPerInnings: inningsList[0]?.maxOvers || 20,
        };
        this.tournamentsService.addMatch(null, match);
      } else {
        throw new NotFoundException(`Match with ID '${id}' not found`);
      }
    }

    const publicToken = match.publicToken || this.getOrCreatePublicToken(match.matchId);
    const tournamentName = match.tournamentId
      ? this.tournamentsService.getTournamentName(match.tournamentId)
      : 'Standalone Match';
    const team1Name = await this.getTeamName(match.team1Id);
    const team2Name = await this.getTeamName(match.team2Id);

    const winnerName = match.winnerId ? await this.getTeamName(match.winnerId) : null;
    let result = null;
    if (winnerName) {
      result = `${winnerName} won ${match.winMargin ? 'by ' + match.winMargin : ''}`.trim();
    } else if (match.status === 'COMPLETED') {
      result = 'Match Tied / No Result';
    }

    const inningsList = this.inningsService.getInningsByMatchId(match.matchId);
    let activeInnings = inningsList.find((i) => i.status === 'IN_PROGRESS') || inningsList[inningsList.length - 1];
    const currentInningsId = activeInnings ? activeInnings.inningsId : `${match.matchId}-inn1`;

    return {
      ...match,
      tournamentId: match.tournamentId || null,
      publicToken,
      tournamentName,
      team1: { id: match.team1Id, name: team1Name },
      team2: { id: match.team2Id, name: team2Name },
      result,
      winnerName,
      currentInningsId,
    };
  }

  findByPublicToken(publicToken: string): CompletedMatchResult {
    let matchId = this.publicTokenToMatchId.get(publicToken);
    if (matchId) {
      const match = this.tournamentsService.getMatchById(matchId);
      if (match) return match;
    }

    // Fallback: search all matches
    const all = this.tournamentsService.getAllMatches();
    const found = all.find((m) => m.publicToken === publicToken || m.matchId === publicToken);
    if (!found) {
      throw new NotFoundException(`Public match for token '${publicToken}' not found`);
    }
    this.publicTokenToMatchId.set(publicToken, found.matchId);
    this.matchIdToPublicToken.set(found.matchId, publicToken);
    return found;
  }

  async getPublicScoreboard(publicToken: string): Promise<PublicScoreboardDto> {
    const match = this.findByPublicToken(publicToken);
    const tournamentName = match.tournamentId
      ? this.tournamentsService.getTournamentName(match.tournamentId)
      : 'Standalone Match';
    const team1Name = await this.getTeamName(match.team1Id);
    const team2Name = await this.getTeamName(match.team2Id);

    const winnerName = match.winnerId ? await this.getTeamName(match.winnerId) : null;
    let result: string | null = null;
    if (match.resultType === 'TIE') {
      result = 'Match Tied';
    } else if (match.resultType === 'NO_RESULT') {
      result = 'No Result';
    } else if (winnerName) {
      result = `${winnerName} won ${match.winMargin ? 'by ' + match.winMargin : ''}`.trim();
    } else if (match.status === 'COMPLETED') {
      result = 'Match Completed';
    }

    const allPlayers = this.playersService.getAllProfiles();
    const playerMap = new Map(allPlayers.map((p) => [p.id, `${p.firstName} ${p.lastName}`.trim()]));

    const inningsList = this.inningsService.getInningsByMatchId(match.matchId);
    inningsList.sort((a, b) => a.inningsNumber - b.inningsNumber);

    // Identify current innings
    let activeInnings = inningsList.find((i) => i.status === 'IN_PROGRESS');
    if (!activeInnings && inningsList.length > 0) {
      activeInnings = inningsList[inningsList.length - 1];
    }

    let currentInningsDto: PublicScoreboardDto['currentInnings'] = null;

    if (activeInnings) {
      const battingTeamName = await this.getTeamName(activeInnings.battingTeamId);
      const bowlingTeamName = await this.getTeamName(activeInnings.bowlingTeamId);

      const crr =
        activeInnings.legalBallsCount > 0
          ? ((activeInnings.totalRuns / activeInnings.legalBallsCount) * 6).toFixed(2)
          : '0.00';

      const targetRuns = activeInnings.targetRuns ?? null;
      let runsRequired: number | null = null;
      let ballsRemaining: number | null = null;
      let requiredRunRate: string | null = null;

      if (targetRuns !== null) {
        runsRequired = Math.max(0, targetRuns - activeInnings.totalRuns);
        const totalBallsInInnings = activeInnings.maxOvers * 6;
        ballsRemaining = Math.max(0, totalBallsInInnings - activeInnings.legalBallsCount);

        if (runsRequired === 0) {
          requiredRunRate = '0.00';
        } else if (ballsRemaining === 0) {
          requiredRunRate = 'N/A';
        } else {
          requiredRunRate = ((runsRequired / ballsRemaining) * 6).toFixed(2);
        }
      }

      const resolvePlayerDisplayName = (id: string, defaultPrefix: string) => {
        if (!id) return `${defaultPrefix} N/A`;
        if (
          activeInnings.playerNames?.[id] &&
          activeInnings.playerNames[id] !== 'Player unavailable' &&
          !activeInnings.playerNames[id].startsWith('Player player-')
        ) {
          return activeInnings.playerNames[id];
        }
        const resolved = this.playersService.resolvePlayerName(id);
        if (resolved && resolved !== 'Player unavailable' && !resolved.startsWith('Player player-')) {
          return resolved;
        }
        const fromMap = playerMap.get(id);
        if (fromMap && fromMap !== 'Player unavailable' && !fromMap.startsWith('Player player-')) {
          return fromMap;
        }
        const cleanId = id.replace(/^player-/, '');
        return `${defaultPrefix} ${cleanId}`;
      };

      // Striker & Non-striker
      const strikerStat = activeInnings.battingStats[activeInnings.currentStrikerId];
      const nonStrikerStat = activeInnings.battingStats[activeInnings.currentNonStrikerId];

      const striker = strikerStat
        ? {
            playerId: strikerStat.playerId,
            name: resolvePlayerDisplayName(strikerStat.playerId, 'Batter'),
            runs: strikerStat.runs,
            ballsFaced: strikerStat.ballsFaced,
            fours: strikerStat.fours,
            sixes: strikerStat.sixes,
            strikeRate: strikerStat.strikeRate,
            isOnStrike: true,
          }
        : null;

      const nonStriker = nonStrikerStat
        ? {
            playerId: nonStrikerStat.playerId,
            name: resolvePlayerDisplayName(nonStrikerStat.playerId, 'Batter'),
            runs: nonStrikerStat.runs,
            ballsFaced: nonStrikerStat.ballsFaced,
            fours: nonStrikerStat.fours,
            sixes: nonStrikerStat.sixes,
            strikeRate: nonStrikerStat.strikeRate,
            isOnStrike: false,
          }
        : null;

      // Bowler
      const bowlerStat = activeInnings.bowlingStats[activeInnings.currentBowlerId];
      const currentBowler = bowlerStat
        ? {
            playerId: bowlerStat.playerId,
            name: resolvePlayerDisplayName(bowlerStat.playerId, 'Bowler'),
            overs: bowlerStat.overs,
            runsConceded: bowlerStat.runsConceded,
            wickets: bowlerStat.wickets,
            economy: bowlerStat.economy,
            maidens: bowlerStat.maidens,
          }
        : null;

      // Recent deliveries (last 12 deliveries of the innings)
      const recentRaw = activeInnings.ballEvents.slice(-12);
      const recentBalls = recentRaw.map((b) => ({
        sequenceNumber: b.sequenceNumber,
        label: this.formatCricketBall(b),
        runsBatter: b.runsBatter,
        runsExtra: b.runsExtra,
        deliveryType: b.deliveryType,
        isWicket: b.isWicket,
      }));

      // Deliveries in current over (or previous over if over completed)
      const currentOverEvents = activeInnings.ballEvents.filter(
        (b) => b.overNumber === activeInnings!.currentOverNumber
      );
      const lastOverDeliveries = (
        currentOverEvents.length > 0
          ? currentOverEvents
          : activeInnings.ballEvents.slice(-6)
      ).map((b) => ({
        sequenceNumber: b.sequenceNumber,
        label: this.formatCricketBall(b),
        runsBatter: b.runsBatter,
        runsExtra: b.runsExtra,
        deliveryType: b.deliveryType,
        isWicket: b.isWicket,
      }));

      currentInningsDto = {
        inningsId: activeInnings.inningsId,
        inningsNumber: activeInnings.inningsNumber,
        battingTeam: { id: activeInnings.battingTeamId, name: battingTeamName },
        bowlingTeam: { id: activeInnings.bowlingTeamId, name: bowlingTeamName },
        totalRuns: activeInnings.totalRuns,
        wicketsCount: activeInnings.wicketsCount,
        legalBallsCount: activeInnings.legalBallsCount,
        displayOvers: activeInnings.displayOvers,
        currentRunRate: crr,
        status: activeInnings.status,
        targetRuns,
        runsRequired,
        ballsRemaining,
        requiredRunRate,
        striker,
        nonStriker,
        currentBowler,
        recentBalls,
        lastOverDeliveries,
        extras: {
          total: activeInnings.extras.total,
          wides: activeInnings.extras.wides,
          noBalls: activeInnings.extras.noBalls,
          byes: activeInnings.extras.byes,
          legByes: activeInnings.extras.legByes,
        },
        currentPartnership: activeInnings.currentPartnership
          ? {
              runs: activeInnings.currentPartnership.runs,
              balls: activeInnings.currentPartnership.balls,
            }
          : null,
        ballEvents: activeInnings.ballEvents,
        playerNames: activeInnings.playerNames,
        pendingNextBowler: activeInnings.pendingNextBowler,
        pendingIncomingBatter: activeInnings.pendingIncomingBatter,
      };
    }

    const inningsSummary = inningsList.map((inn) => ({
      inningsNumber: inn.inningsNumber,
      battingTeamName: this.tournamentsService.getTeamName(inn.battingTeamId),
      totalRuns: inn.totalRuns,
      wicketsCount: inn.wicketsCount,
      displayOvers: inn.displayOvers,
      status: inn.status,
    }));

    let scorecard = null;
    if (match.status === 'COMPLETED' || inningsList.length > 0) {
      try {
        scorecard = await this.getScorecard(match.matchId);
      } catch {
        scorecard = null;
      }
    }

    return {
      match: {
        matchId: match.matchId,
        publicToken: match.publicToken || this.getOrCreatePublicToken(match.matchId),
        tournamentId: match.tournamentId,
        tournamentName,
        matchNumber: match.matchNumber,
        stage: match.stage,
        venue: match.venue,
        matchDate: match.matchDate,
        status: match.status,
        oversPerInnings: match.oversPerInnings,
        team1: { id: match.team1Id, name: team1Name },
        team2: { id: match.team2Id, name: team2Name },
        result,
        winnerId: match.winnerId,
        winnerName,
        winMargin: match.winMargin,
        tossWinnerId: match.tossWinnerId,
        tossDecision: match.tossDecision,
        playerOfTheMatch: this.calculatePlayerOfTheMatch(match),
        pomPlayerId: match.pomPlayerId,
      },
      currentInnings: currentInningsDto,
      inningsSummary,
      scorecard,
    };
  }

  /**
   * Returns verified scorecard derived from Phase 1B innings data
   */
  async getScorecard(matchId: string) {
    const match = await this.findOne(matchId);
    const inningsList = this.inningsService.getInningsByMatchId(matchId);

    const allPlayers = this.playersService.getAllProfiles();
    const playerMap = new Map(allPlayers.map((p) => [p.id, `${p.firstName} ${p.lastName}`.trim()]));

    const formatInnings = async (inn: typeof inningsList[0]) => {
      const battingTeamName = await this.getTeamName(inn.battingTeamId);
      const bowlingTeamName = await this.getTeamName(inn.bowlingTeamId);

      const resolveScorecardName = (id?: string | null) => {
        if (!id) return null;
        if (
          inn.playerNames?.[id] &&
          inn.playerNames[id] !== 'Player unavailable' &&
          !inn.playerNames[id].startsWith('Player player-')
        ) {
          return inn.playerNames[id];
        }
        const resolved = this.playersService.resolvePlayerName(id);
        if (resolved && resolved !== 'Player unavailable' && !resolved.startsWith('Player player-')) {
          return resolved;
        }
        const fromMap = playerMap.get(id);
        if (fromMap && fromMap !== 'Player unavailable' && !fromMap.startsWith('Player player-')) {
          return fromMap;
        }
        const cleanId = id.replace(/^player-/, '');
        return `Player ${cleanId}`;
      };

      const batting = Object.values(inn.battingStats).map((b) => ({
        ...b,
        playerName: resolveScorecardName(b.playerId) || `Player ${b.playerId.replace(/^player-/, '')}`,
        bowlerName: resolveScorecardName(b.bowlerId),
        fielderName: resolveScorecardName(b.fielderId),
      }));

      const bowling = Object.values(inn.bowlingStats).map((bowl) => ({
        ...bowl,
        playerName: resolveScorecardName(bowl.playerId) || `Player ${bowl.playerId.replace(/^player-/, '')}`,
      }));

      const fallOfWickets = inn.fallOfWickets.map((fow) => ({
        ...fow,
        dismissedPlayerName: resolveScorecardName(fow.dismissedPlayerId) || fow.dismissedPlayerId,
      }));

      return {
        inningsId: inn.inningsId,
        inningsNumber: inn.inningsNumber,
        battingTeam: { id: inn.battingTeamId, name: battingTeamName },
        bowlingTeam: { id: inn.bowlingTeamId, name: bowlingTeamName },
        totalRuns: inn.totalRuns,
        wicketsCount: inn.wicketsCount,
        legalBallsCount: inn.legalBallsCount,
        displayOvers: inn.displayOvers,
        status: inn.status,
        extras: inn.extras,
        batting,
        bowling,
        fallOfWickets,
        currentPartnership: inn.currentPartnership,
        completedPartnerships: inn.completedPartnerships,
        ballEvents: inn.ballEvents,
        ballEventsCount: inn.ballEvents.length,
      };
    };

    const formattedInnings = await Promise.all(
      inningsList.sort((a, b) => a.inningsNumber - b.inningsNumber).map(formatInnings)
    );

    // Compute aggregate summary statistics
    let topBatter: { id: string; name: string; runs: number; balls: number; fours: number; sixes: number; strikeRate: number } | null = null;
    let bestBowler: { id: string; name: string; overs: string; maidens: number; runs: number; wickets: number; economy: number } | null = null;
    let totalFours = 0;
    let totalSixes = 0;
    const totalExtras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalty: 0, total: 0 };

    for (const inn of formattedInnings) {
      for (const b of inn.batting) {
        totalFours += b.fours;
        totalSixes += b.sixes;
        if (!topBatter || b.runs > topBatter.runs || (b.runs === topBatter.runs && b.strikeRate > topBatter.strikeRate)) {
          topBatter = {
            id: b.playerId,
            name: b.playerName,
            runs: b.runs,
            balls: b.ballsFaced,
            fours: b.fours,
            sixes: b.sixes,
            strikeRate: b.strikeRate,
          };
        }
      }
      for (const bowl of inn.bowling) {
        if (
          !bestBowler ||
          bowl.wickets > bestBowler.wickets ||
          (bowl.wickets === bestBowler.wickets && bowl.runsConceded < bestBowler.runs)
        ) {
          bestBowler = {
            id: bowl.playerId,
            name: bowl.playerName,
            overs: bowl.overs,
            maidens: bowl.maidens || 0,
            runs: bowl.runsConceded,
            wickets: bowl.wickets,
            economy: bowl.economy,
          };
        }
      }
      totalExtras.wides += inn.extras.wides || 0;
      totalExtras.noBalls += inn.extras.noBalls || 0;
      totalExtras.byes += inn.extras.byes || 0;
      totalExtras.legByes += inn.extras.legByes || 0;
      totalExtras.penalty += inn.extras.penalty || 0;
      totalExtras.total += inn.extras.total || 0;
    }

    const rawMatch = this.tournamentsService.getMatchById(matchId);
    const pom = rawMatch ? this.calculatePlayerOfTheMatch(rawMatch) : null;

    return {
      match,
      innings: formattedInnings,
      summary: {
        playerOfTheMatch: pom,
        topBatter,
        bestBowler,
        totalBoundaries: {
          fours: totalFours,
          sixes: totalSixes,
          totalRuns: totalFours * 4 + totalSixes * 6,
        },
        totalExtras,
      },
    };
  }

  async createMatch(
    dto: {
      tournamentId?: string | null;
      team1Id: string;
      team2Id: string;
      oversPerInnings?: number;
      venue?: string;
      matchDate?: string;
    },
    academyId?: string
  ) {
    if (!dto.team1Id || !dto.team2Id) {
      throw new BadRequestException('Both Host team and Visitor team are required');
    }
    if (dto.team1Id === dto.team2Id) {
      throw new BadRequestException('Host team and Visitor team must be different');
    }

    const team1 = await this.teamsService.findOne(dto.team1Id);
    if (!team1) {
      throw new BadRequestException(`Host team with ID '${dto.team1Id}' not found`);
    }

    const team2 = await this.teamsService.findOne(dto.team2Id);
    if (!team2) {
      throw new BadRequestException(`Visitor team with ID '${dto.team2Id}' not found`);
    }

    if (academyId) {
      if (team1.academyId && team1.academyId !== academyId) {
        throw new BadRequestException(`Team '${team1.name}' does not belong to the current academy`);
      }
      if (team2.academyId && team2.academyId !== academyId) {
        throw new BadRequestException(`Team '${team2.name}' does not belong to the current academy`);
      }
    }

    const tournamentId = dto.tournamentId || null;
    const matchId = `match-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const publicToken = this.getOrCreatePublicToken(matchId);
    const existing = tournamentId ? this.tournamentsService.getMatchesByTournamentId(tournamentId) : [];

    const match: CompletedMatchResult = {
      matchId,
      publicToken,
      tournamentId,
      matchNumber: existing.length + 1,
      stage: 'LEAGUE',
      team1Id: dto.team1Id,
      team2Id: dto.team2Id,
      venue: dto.venue || 'Academy Ground',
      matchDate: dto.matchDate || new Date().toISOString(),
      status: 'UPCOMING',
      oversPerInnings: dto.oversPerInnings || 20,
    };

    this.tournamentsService.addMatch(tournamentId, match);

    return this.findOne(matchId);
  }

  async updateMatchSetup(
    matchId: string,
    dto: { oversPerInnings?: number; venue?: string; matchDate?: string; scorerName?: string }
  ) {
    const match = this.tournamentsService.getMatchById(matchId);
    if (!match) {
      throw new NotFoundException(`Match with ID '${matchId}' not found`);
    }

    if (dto.oversPerInnings !== undefined) match.oversPerInnings = Number(dto.oversPerInnings);
    if (dto.venue !== undefined) match.venue = dto.venue;
    if (dto.matchDate !== undefined) match.matchDate = dto.matchDate;
    if (dto.scorerName !== undefined) match.scorerName = dto.scorerName;

    return this.findOne(matchId);
  }

  async recordToss(matchId: string, dto: { tossWinnerId: string; decision?: string }) {
    const match = this.tournamentsService.getMatchById(matchId);
    if (!match) {
      throw new NotFoundException(`Match with ID '${matchId}' not found`);
    }

    if (dto.tossWinnerId !== match.team1Id && dto.tossWinnerId !== match.team2Id) {
      throw new BadRequestException('Toss winner must be one of the participating teams');
    }

    const rawDecision = dto.decision ? String(dto.decision).toUpperCase().trim() : 'BAT';
    const decision: 'BAT' | 'BOWL' = rawDecision === 'BOWL' ? 'BOWL' : 'BAT';

    match.tossWinnerId = dto.tossWinnerId;
    match.tossDecision = decision;

    const winnerName = await this.getTeamName(dto.tossWinnerId);
    return {
      success: true,
      matchId,
      tossWinnerId: dto.tossWinnerId,
      decision,
      message: `${winnerName} won the toss and elected to ${decision.toLowerCase()} first.`,
    };
  }

  async setPlayingXI(
    matchId: string,
    dto: {
      team1PlayerIds: string[];
      team1CaptainId?: string | null;
      team1WkId?: string | null;
      team2PlayerIds: string[];
      team2CaptainId?: string | null;
      team2WkId?: string | null;
    }
  ) {
    const match = this.tournamentsService.getMatchById(matchId);
    if (!match) {
      throw new NotFoundException(`Match with ID '${matchId}' not found`);
    }

    match.playingXI = {
      team1PlayerIds: dto.team1PlayerIds || [],
      team1CaptainId: dto.team1CaptainId || null,
      team1WkId: dto.team1WkId || null,
      team2PlayerIds: dto.team2PlayerIds || [],
      team2CaptainId: dto.team2CaptainId || null,
      team2WkId: dto.team2WkId || null,
    };

    return {
      success: true,
      matchId,
      playingXI: match.playingXI,
    };
  }

  async startMatchInnings(
    matchId: string,
    dto: { strikerId: string; nonStrikerId: string; bowlerId: string; inningsNumber?: number }
  ) {
    const match = this.tournamentsService.getMatchById(matchId);
    if (!match) {
      throw new NotFoundException(`Match with ID '${matchId}' not found`);
    }

    const existingInnings = this.inningsService.getInningsByMatchId(matchId);
    const inn1 = existingInnings.find((i) => i.inningsNumber === 1);
    const isStartingInnings2 = dto.inningsNumber === 2 || (inn1 && inn1.status === 'COMPLETED');

    if (isStartingInnings2) {
      if (!inn1) {
        throw new BadRequestException('Cannot start second innings before first innings exists');
      }
      if (inn1.status !== 'COMPLETED') {
        throw new BadRequestException(
          'First innings is still in progress and must be completed before starting second innings'
        );
      }

      // Second Innings: Reverse teams, target = first innings total + 1
      const battingTeamId = inn1.bowlingTeamId;
      const bowlingTeamId = inn1.battingTeamId;
      const targetRuns = inn1.totalRuns + 1;
      const inningsId = `${matchId}-inn2`;

      const strikerName = this.playersService.resolvePlayerName(dto.strikerId);
      const nonStrikerName = this.playersService.resolvePlayerName(dto.nonStrikerId);
      const bowlerName = this.playersService.resolvePlayerName(dto.bowlerId);

      const inningsState = this.inningsService.initializeInnings({
        inningsId,
        matchId,
        inningsNumber: 2,
        battingTeamId,
        bowlingTeamId,
        maxOvers: match.oversPerInnings || 20,
        targetRuns,
        initialStrikerId: dto.strikerId,
        initialNonStrikerId: dto.nonStrikerId,
        initialBowlerId: dto.bowlerId,
      });

      if (!inningsState.playerNames) inningsState.playerNames = {};
      Object.assign(inningsState.playerNames, inn1.playerNames || {});
      inningsState.playerNames[dto.strikerId] = strikerName;
      inningsState.playerNames[dto.nonStrikerId] = nonStrikerName;
      inningsState.playerNames[dto.bowlerId] = bowlerName;

      (match as any).currentInningsId = inningsId;
      match.status = 'LIVE';
      (match as any).result = null;
      (match as any).winnerId = null;
      (match as any).winMargin = null;
      (match as any).winnerName = null;
      void this.broadcastScoreUpdate(matchId);

      return {
        success: true,
        matchId,
        inningsId,
        inningsNumber: 2,
        targetRuns,
        status: 'LIVE',
      };
    } else {
      let battingTeamId = match.team1Id;
      let bowlingTeamId = match.team2Id;

      if (match.tossWinnerId && match.tossDecision) {
        if (match.tossDecision === 'BAT') {
          battingTeamId = match.tossWinnerId;
          bowlingTeamId = match.team1Id === match.tossWinnerId ? match.team2Id : match.team1Id;
        } else {
          bowlingTeamId = match.tossWinnerId;
          battingTeamId = match.team1Id === match.tossWinnerId ? match.team2Id : match.team1Id;
        }
      }

      const inningsId = `${matchId}-inn1`;
      (match as any).currentInningsId = inningsId;

      const strikerName = this.playersService.resolvePlayerName(dto.strikerId);
      const nonStrikerName = this.playersService.resolvePlayerName(dto.nonStrikerId);
      const bowlerName = this.playersService.resolvePlayerName(dto.bowlerId);

      const inningsState = this.inningsService.initializeInnings({
        inningsId,
        matchId,
        inningsNumber: 1,
        battingTeamId,
        bowlingTeamId,
        maxOvers: match.oversPerInnings || 20,
        targetRuns: null,
        initialStrikerId: dto.strikerId,
        initialNonStrikerId: dto.nonStrikerId,
        initialBowlerId: dto.bowlerId,
      });

      if (!inningsState.playerNames) inningsState.playerNames = {};
      inningsState.playerNames[dto.strikerId] = strikerName;
      inningsState.playerNames[dto.nonStrikerId] = nonStrikerName;
      inningsState.playerNames[dto.bowlerId] = bowlerName;

      match.status = 'LIVE';
      void this.broadcastScoreUpdate(matchId);

      return {
        success: true,
        matchId,
        inningsId,
        inningsNumber: 1,
        status: 'LIVE',
      };
    }
  }

  async setPlayerOfTheMatch(matchId: string, playerId: string) {
    const match = this.tournamentsService.getMatchById(matchId);
    if (!match) {
      throw new NotFoundException(`Match with ID '${matchId}' not found`);
    }

    match.pomPlayerId = playerId;
    void this.broadcastScoreUpdate(matchId);

    return {
      success: true,
      matchId,
      pomPlayerId: playerId,
      playerOfTheMatch: this.calculatePlayerOfTheMatch(match),
    };
  }

  async finalizeMatch(matchId: string) {
    const match = this.tournamentsService.getMatchById(matchId);
    if (!match) {
      throw new NotFoundException(`Match with ID '${matchId}' not found`);
    }

    const inningsList = this.inningsService.getInningsByMatchId(matchId);
    const inn1 = inningsList.find((i) => i.inningsNumber === 1);
    const inn2 = inningsList.find((i) => i.inningsNumber === 2);
    if (inn2) {
      inn2.status = 'COMPLETED';
      this.evaluateMatchResult(match, inn1, inn2);
    } else if (inn1) {
      inn1.status = 'COMPLETED';
    }

    match.status = 'COMPLETED';
    this.autoSelectPomIfEmpty(match);
    void this.broadcastScoreUpdate(matchId);

    const winnerName = match.winnerId ? await this.getTeamName(match.winnerId) : null;
    let result = 'Match Completed';
    if (match.resultType === 'TIE') {
      result = 'Match Tied';
    } else if (winnerName && match.winMargin) {
      result = `${winnerName} won by ${match.winMargin}`;
    }

    return {
      success: true,
      matchId,
      status: 'COMPLETED',
      result,
      playerOfTheMatch: this.calculatePlayerOfTheMatch(match),
    };
  }

  async completeInnings(matchId: string, inningsNumber?: number) {
    const match = this.tournamentsService.getMatchById(matchId);
    if (!match) {
      throw new NotFoundException(`Match with ID '${matchId}' not found`);
    }

    const inningsList = this.inningsService.getInningsByMatchId(matchId);
    let targetInn: any;
    if (inningsNumber) {
      targetInn = inningsList.find((i) => i.inningsNumber === inningsNumber);
    } else {
      targetInn = inningsList.find((i) => i.status === 'IN_PROGRESS') || inningsList[inningsList.length - 1];
    }

    if (!targetInn) {
      throw new BadRequestException('No active innings found to complete');
    }

    targetInn.status = 'COMPLETED';
    targetInn.pendingNextBowler = false;
    targetInn.pendingIncomingBatter = false;
    this.inningsService.setInningsState(targetInn.inningsId, targetInn);

    const inn1 = inningsList.find((i) => i.inningsNumber === 1);
    const inn2 = inningsList.find((i) => i.inningsNumber === 2);

    if (targetInn.inningsNumber === 1) {
      match.team1Innings = {
        teamId: targetInn.battingTeamId,
        runs: targetInn.totalRuns,
        legalBallsFaced: targetInn.legalBallsCount,
        wickets: targetInn.wicketsCount,
        isAllOut: targetInn.wicketsCount >= 10,
      };
      (match as any).currentInningsId = targetInn.inningsId;
      match.status = 'LIVE';
      (match as any).result = null;
      (match as any).winnerId = null;
      (match as any).winMargin = null;
      (match as any).winnerName = null;
    } else if (targetInn.inningsNumber === 2) {
      match.team2Innings = {
        teamId: targetInn.battingTeamId,
        runs: targetInn.totalRuns,
        legalBallsFaced: targetInn.legalBallsCount,
        wickets: targetInn.wicketsCount,
        isAllOut: targetInn.wicketsCount >= 10,
      };
      this.evaluateMatchResult(match, inn1, targetInn);
      match.status = 'COMPLETED';
      this.autoSelectPomIfEmpty(match);
      (match as any).currentInningsId = targetInn.inningsId;
    }

    void this.broadcastScoreUpdate(matchId);

    return {
      success: true,
      matchId,
      inningsNumber: targetInn.inningsNumber,
      status: targetInn.status,
    };
  }
}


