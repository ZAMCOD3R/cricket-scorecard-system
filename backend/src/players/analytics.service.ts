import { Injectable } from '@nestjs/common';
import { InningsService } from '../innings/innings.service.js';
import { TournamentsService } from '../tournaments/tournaments.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import {
  PlayerProfile,
  BatterMatchRecord,
  BowlerMatchRecord,
  BattingAnalyticsSummary,
  BowlingAnalyticsSummary,
  CareerAnalytics,
  PlayerMatchPerformance,
  PlayerHistoryFilters,
  TournamentLeaderboards,
  LeaderboardQualificationRules,
  aggregateBattingAnalytics,
  aggregateBowlingAnalytics,
  filterPlayerMatchHistory,
  generateTournamentLeaderboards,
  verifyAnalyticsInvariants,
} from './analytics-engine.js';
import { InningsState } from '../scoring/cricket-scoring-engine.types.js';

@Injectable()
export class AnalyticsService {
  // In-memory cache for deterministic rebuilding & testing
  private matchBatterRecords = new Map<string, BatterMatchRecord[]>(); // matchId -> records
  private matchBowlerRecords = new Map<string, BowlerMatchRecord[]>(); // matchId -> records
  private playerParticipations = new Map<string, Set<string>>(); // playerId -> Set of matchIds

  constructor(
    private readonly inningsService: InningsService,
    private readonly tournamentsService: TournamentsService,
    private readonly supabaseService: SupabaseService
  ) {}

  /**
   * Registers verified match player performances from completed innings states.
   * Can be called automatically or during deterministic rebuilds.
   */
  registerVerifiedMatchPerformances(
    matchId: string,
    tournamentId: string,
    team1Id: string,
    team2Id: string,
    inningsList: InningsState[],
    matchNumber?: number,
    matchDate?: string
  ): void {
    const batterRecords: BatterMatchRecord[] = [];
    const bowlerRecords: BowlerMatchRecord[] = [];

    const tournamentName = this.tournamentsService.getTournamentName(tournamentId);
    const team1Name = this.tournamentsService.getTeamName(team1Id);
    const team2Name = this.tournamentsService.getTeamName(team2Id);

    for (const inn of inningsList) {
      const battingTeamId = inn.battingTeamId;
      const bowlingTeamId = inn.bowlingTeamId;
      const battingTeamName = battingTeamId === team1Id ? team1Name : team2Name;
      const bowlingTeamName = bowlingTeamId === team1Id ? team1Name : team2Name;

      // Extract Batter Stats from verified innings state
      for (const [playerId, bStat] of Object.entries(inn.battingStats)) {
        if (bStat.ballsFaced > 0 || bStat.runs > 0 || bStat.isOut) {
          batterRecords.push({
            playerId,
            matchId,
            tournamentId,
            tournamentName,
            matchNumber,
            date: matchDate || new Date().toISOString(),
            teamId: battingTeamId,
            teamName: battingTeamName,
            opponentId: bowlingTeamId,
            opponentName: bowlingTeamName,
            runs: bStat.runs,
            ballsFaced: bStat.ballsFaced,
            fours: bStat.fours,
            sixes: bStat.sixes,
            dots: bStat.dots,
            ones: bStat.ones,
            twos: bStat.twos,
            threes: bStat.threes,
            isOut: bStat.isOut,
            dismissalType: bStat.dismissalType,
            bowlerId: bStat.bowlerId,
            fielderId: bStat.fielderId,
            strikeRate: bStat.strikeRate,
          });

          this.recordParticipation(playerId, matchId);
        }
      }

      // Extract Bowler Stats from verified innings state
      for (const [playerId, bowlStat] of Object.entries(inn.bowlingStats)) {
        if (bowlStat.legalBalls > 0 || bowlStat.runsConceded > 0 || bowlStat.wickets > 0) {
          bowlerRecords.push({
            playerId,
            matchId,
            tournamentId,
            tournamentName,
            matchNumber,
            date: matchDate || new Date().toISOString(),
            teamId: bowlingTeamId,
            teamName: bowlingTeamName,
            opponentId: battingTeamId,
            opponentName: battingTeamName,
            overs: bowlStat.overs,
            legalBalls: bowlStat.legalBalls,
            runsConceded: bowlStat.runsConceded,
            wickets: bowlStat.wickets,
            maidens: bowlStat.maidens,
            dots: bowlStat.dots,
            wides: bowlStat.wides,
            noBalls: bowlStat.noBalls,
            economy: bowlStat.economy,
            bowlingAverage: bowlStat.bowlingAverage,
            bowlingStrikeRate: bowlStat.bowlingStrikeRate,
          });

          this.recordParticipation(playerId, matchId);
        }
      }
    }

    this.matchBatterRecords.set(matchId, batterRecords);
    this.matchBowlerRecords.set(matchId, bowlerRecords);
  }

  private recordParticipation(playerId: string, matchId: string): void {
    let matchSet = this.playerParticipations.get(playerId);
    if (!matchSet) {
      matchSet = new Set<string>();
      this.playerParticipations.set(playerId, matchSet);
    }
    matchSet.add(matchId);
  }

  /**
   * Deterministically synchronizes with verified innings states from InningsService
   */
  syncFromInningsStates(): void {
    const allInnings = this.inningsService.getAllInningsStates();
    const inningsByMatch = new Map<string, InningsState[]>();

    for (const inn of allInnings) {
      const list = inningsByMatch.get(inn.matchId) || [];
      list.push(inn);
      inningsByMatch.set(inn.matchId, list);
    }

    for (const [matchId, innList] of inningsByMatch.entries()) {
      const match = this.tournamentsService.getMatchById(matchId);
      const tournamentId = (match && match.tournamentId) ? match.tournamentId : 'standalone';
      const team1Id = innList[0]?.battingTeamId || match?.team1Id || 'team-1';
      const team2Id = innList[0]?.bowlingTeamId || match?.team2Id || 'team-2';
      const matchNumber = match?.matchNumber;
      const matchDate = match?.matchDate;

      this.registerVerifiedMatchPerformances(
        matchId,
        tournamentId,
        team1Id,
        team2Id,
        innList,
        matchNumber,
        matchDate
      );
    }
  }

  /**
   * Returns career batting & bowling analytics for a specific player
   */
  async getPlayerCareerStats(playerId: string): Promise<CareerAnalytics> {
    this.syncFromInningsStates();

    const battingRecords = this.getAllBatterRecordsForPlayer(playerId);
    const bowlingRecords = this.getAllBowlerRecordsForPlayer(playerId);
    const matchCount = this.playerParticipations.get(playerId)?.size || 0;

    const batting = aggregateBattingAnalytics(battingRecords, matchCount);
    const bowling = aggregateBowlingAnalytics(bowlingRecords, matchCount);

    // Verify invariants
    const invariantCheck = verifyAnalyticsInvariants(
      batting,
      bowling,
      battingRecords,
      bowlingRecords
    );
    if (!invariantCheck.valid) {
      console.warn('Analytics Invariant Warning:', invariantCheck.errors);
    }

    return {
      playerId,
      batting,
      bowling,
    };
  }

  /**
   * Returns player match-by-match performances with filtering
   */
  async getPlayerMatchHistory(
    playerId: string,
    filters: PlayerHistoryFilters = {}
  ): Promise<PlayerMatchPerformance[]> {
    this.syncFromInningsStates();

    const matchIds = Array.from(this.playerParticipations.get(playerId) || []);
    const performances: PlayerMatchPerformance[] = [];

    for (const matchId of matchIds) {
      const match = this.tournamentsService.getMatchById(matchId);
      const bRecords = this.matchBatterRecords.get(matchId) || [];
      const bowlRecords = this.matchBowlerRecords.get(matchId) || [];

      const playerBat = bRecords.find((r) => r.matchId === matchId && r.playerId === playerId || false);
      const playerBowl = bowlRecords.find((r) => r.matchId === matchId && r.playerId === playerId || false);

      // Find any record from that match for tournament/team context
      const sample = bRecords.find((r) => r.playerId === playerId) || bowlRecords.find((r) => r.playerId === playerId);

      const teamId = sample ? sample.teamId : (match?.team1Id || 'unknown-team');
      const teamName = sample ? sample.teamName || this.tournamentsService.getTeamName(teamId) : this.tournamentsService.getTeamName(teamId);
      const opponentId = sample ? sample.opponentId : (match?.team2Id || 'unknown-opp');
      const opponentName = sample ? sample.opponentName || this.tournamentsService.getTeamName(opponentId) : this.tournamentsService.getTeamName(opponentId);
      const tournamentId = sample ? sample.tournamentId : (match?.tournamentId || 'unknown-tourn');
      const tournamentName = sample?.tournamentName || this.tournamentsService.getTournamentName(tournamentId);

      const batSummary = playerBat
        ? {
            didBat: true,
            runs: playerBat.runs,
            balls: playerBat.ballsFaced,
            fours: playerBat.fours,
            sixes: playerBat.sixes,
            strikeRate: playerBat.strikeRate,
            isOut: playerBat.isOut,
            dismissalType: playerBat.dismissalType,
          }
        : null;

      const bowlSummary = playerBowl
        ? {
            didBowl: true,
            overs: playerBowl.overs,
            legalBalls: playerBowl.legalBalls,
            runs: playerBowl.runsConceded,
            wickets: playerBowl.wickets,
            economy: playerBowl.economy,
            maidens: playerBowl.maidens,
            dots: playerBowl.dots,
            wides: playerBowl.wides,
            noBalls: playerBowl.noBalls,
          }
        : null;

      let resultText = 'Match Completed';
      if (match) {
        if (match.winnerId) {
          const winnerName = this.tournamentsService.getTeamName(match.winnerId);
          resultText = `${winnerName} won ${match.winMargin ? 'by ' + match.winMargin : ''}`.trim();
        } else if (match.status === 'COMPLETED') {
          resultText = 'Match Tied / No Result';
        } else {
          resultText = match.status;
        }
      }

      performances.push({
        matchId,
        matchNumber: match?.matchNumber,
        tournamentId,
        tournamentName,
        date: sample?.date || match?.matchDate || new Date().toISOString(),
        teamId,
        teamName,
        opponentId,
        opponentName,
        venue: match?.venue || 'Standard Ground',
        result: resultText,
        batting: batSummary,
        bowling: bowlSummary,
      });
    }

    // Sort chronologically descending
    performances.sort((a, b) => b.date.localeCompare(a.date));

    return filterPlayerMatchHistory(performances, filters);
  }

  /**
   * Returns tournament-by-tournament breakdown for a player
   */
  async getPlayerTournamentStats(
    playerId: string,
    specificTournamentId?: string
  ): Promise<{ tournamentId: string; tournamentName: string; batting: BattingAnalyticsSummary; bowling: BowlingAnalyticsSummary }[]> {
    this.syncFromInningsStates();

    const battingRecords = this.getAllBatterRecordsForPlayer(playerId);
    const bowlingRecords = this.getAllBowlerRecordsForPlayer(playerId);

    const tournamentIds = new Set<string>();
    battingRecords.forEach((r) => tournamentIds.add(r.tournamentId));
    bowlingRecords.forEach((r) => tournamentIds.add(r.tournamentId));

    if (specificTournamentId) {
      tournamentIds.clear();
      tournamentIds.add(specificTournamentId);
    }

    const result: {
      tournamentId: string;
      tournamentName: string;
      batting: BattingAnalyticsSummary;
      bowling: BowlingAnalyticsSummary;
    }[] = [];

    for (const tId of tournamentIds) {
      const tBatting = battingRecords.filter((r) => r.tournamentId === tId);
      const tBowling = bowlingRecords.filter((r) => r.tournamentId === tId);

      const distinctMatches = new Set([
        ...tBatting.map((r) => r.matchId),
        ...tBowling.map((r) => r.matchId),
      ]);

      const batSummary = aggregateBattingAnalytics(tBatting, distinctMatches.size);
      const bowlSummary = aggregateBowlingAnalytics(tBowling, distinctMatches.size);
      const tournamentName = this.tournamentsService.getTournamentName(tId);

      result.push({
        tournamentId: tId,
        tournamentName,
        batting: batSummary,
        bowling: bowlSummary,
      });
    }

    return result;
  }

  /**
   * Returns tournament leaderboards with qualification & tie-breaking
   */
  async getTournamentLeaderboards(
    tournamentId: string,
    players: PlayerProfile[],
    options?: LeaderboardQualificationRules
  ): Promise<TournamentLeaderboards> {
    this.syncFromInningsStates();

    const playersData = players.map((player) => {
      const allBatting = this.getAllBatterRecordsForPlayer(player.id);
      const allBowling = this.getAllBowlerRecordsForPlayer(player.id);

      const tBatting = allBatting.filter((r) => r.tournamentId === tournamentId);
      const tBowling = allBowling.filter((r) => r.tournamentId === tournamentId);

      const teamName =
        tBatting[0]?.teamName ||
        tBowling[0]?.teamName ||
        (player.teams && player.teams[0] ? player.teams[0].name : 'Academy Team');

      return {
        player,
        teamName,
        battingRecords: tBatting,
        bowlingRecords: tBowling,
      };
    });

    return generateTournamentLeaderboards(playersData, options);
  }

  /**
   * Deterministic full rebuild of analytics
   */
  async rebuildAnalytics(): Promise<{ rebuiltMatches: number; success: boolean }> {
    this.matchBatterRecords.clear();
    this.matchBowlerRecords.clear();
    this.playerParticipations.clear();

    this.syncFromInningsStates();

    return {
      rebuiltMatches: this.matchBatterRecords.size,
      success: true,
    };
  }

  private getAllBatterRecordsForPlayer(playerId: string): (BatterMatchRecord & { playerId: string })[] {
    const list: (BatterMatchRecord & { playerId: string })[] = [];
    for (const records of this.matchBatterRecords.values()) {
      for (const r of records) {
        if ((r as unknown as { strikerId?: string; playerId?: string }).playerId === playerId || (r as unknown as { strikerId?: string }).strikerId === playerId) {
          list.push({ ...r, playerId });
        }
      }
    }
    return list;
  }

  private getAllBowlerRecordsForPlayer(playerId: string): (BowlerMatchRecord & { playerId: string })[] {
    const list: (BowlerMatchRecord & { playerId: string })[] = [];
    for (const records of this.matchBowlerRecords.values()) {
      for (const r of records) {
        if ((r as unknown as { bowlerId?: string; playerId?: string }).playerId === playerId || (r as unknown as { bowlerId?: string }).bowlerId === playerId) {
          list.push({ ...r, playerId });
        }
      }
    }
    return list;
  }
}
