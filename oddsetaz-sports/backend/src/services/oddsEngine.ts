import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import axios from 'axios';
import type { SocketService } from './socketService';

const ODDS_API_KEY = process.env.ODDS_API_KEY;
const ODDS_API_BASE = 'https://api.the-odds-api.com/v4';

// Score players per team for goal simulations
const SCORERS: Record<string, string[]> = {
  arsenal: ['Saka','Havertz','Martinelli','Ødegaard','Trossard'],
  liverpool: ['Salah','Núñez','Diaz','Gakpo','Jones'],
  mancity: ['Haaland','Foden','De Bruyne','Doku','Bernardo'],
  chelsea: ['Palmer','Jackson','Nkunku','Sterling'],
  realmadrid: ['Bellingham','Vinicius','Mbappé','Rodrygo'],
  barcelona: ['Lewandowski','Yamal','Pedri','Raphinha'],
  bayern: ['Kane','Müller','Musiala','Sané'],
  inter: ['Lautaro','Thuram','Barella'],
  atletico: ['Morata','Griezmann','Depay'],
  sevilla: ['Lukebakio','Ocampos','En-Nesyri'],
  dortmund: ['Beier','Guirassy','Adeyemi'],
  leverkusen: ['Wirtz','Boniface','Grimaldo'],
  juventus: ['Vlahovic','Yildiz','Cambiaso'],
  acmilan: ['Morata','Leao','Pulisic'],
  psg: ['Dembélé','Barcola','Lee'],
  marseille: ['Greenwood','Rabiot','Maupay'],
  spurs: ['Son','Kulusevski','Maddison'],
  avilla: ['Watkins','Rogers','Bailey'],
  manutd: ['Rashford','Höjlund','Fernandes'],
  newcastle: ['Isak','Gordon','Joelinton'],
};

export class OddsEngine {
  private io: Server;
  private prisma: PrismaClient;
  private socketService: SocketService;
  private oddsInterval?: ReturnType<typeof setInterval>;
  private minuteInterval?: ReturnType<typeof setInterval>;
  private eventInterval?: ReturnType<typeof setInterval>;
  private apiInterval?: ReturnType<typeof setInterval>;

  constructor(io: Server, prisma: PrismaClient, socketService: SocketService) {
    this.io = io;
    this.prisma = prisma;
    this.socketService = socketService;
  }

  start() {
    // Simulate odds movement every 7-10 seconds
    this.oddsInterval = setInterval(() => this.tickOdds(), 8000);

    // Advance match minute every ~45 seconds real-time
    this.minuteInterval = setInterval(() => this.tickMinutes(), 45000);

    // Simulate match events every 30-60 seconds
    this.eventInterval = setInterval(() => this.tickMatchEvent(), 40000);

    // Pull from The Odds API every 3 minutes if key is set
    if (ODDS_API_KEY) {
      this.apiInterval = setInterval(() => this.fetchRealOdds(), 3 * 60 * 1000);
      this.fetchRealOdds(); // initial fetch
    }

    console.log('[OddsEngine] Started — simulation mode' + (ODDS_API_KEY ? ' + The Odds API' : ''));
  }

  stop() {
    clearInterval(this.oddsInterval);
    clearInterval(this.minuteInterval);
    clearInterval(this.eventInterval);
    clearInterval(this.apiInterval);
  }

  // ── Odds Movement ────────────────────────────────────────────────────────────

  private async tickOdds() {
    const liveMatches = await this.prisma.match.findMany({ where: { isLive: true } });
    if (!liveMatches.length) return;

    const updates: Array<{ matchId: string; market: string; newOdd: number; oldOdd: number; direction: 'up' | 'down' }> = [];

    for (const match of liveMatches) {
      const fields: Array<{ key: string; field: keyof typeof match; min: number; max: number }> = [
        { key: 'h', field: 'oddsH', min: 1.05, max: 15 },
        { key: 'd', field: 'oddsD', min: 2.50, max: 8 },
        { key: 'a', field: 'oddsA', min: 1.05, max: 15 },
        { key: 'o25', field: 'oddsO25', min: 1.05, max: 5 },
        { key: 'u25', field: 'oddsU25', min: 1.05, max: 5 },
      ];

      const moversCount = Math.floor(Math.random() * 3) + 1;
      const movers = fields.sort(() => Math.random() - 0.5).slice(0, moversCount);

      const dbUpdate: any = {};
      for (const mover of movers) {
        const current = (match as any)[mover.field] as number;
        const delta = (Math.random() - 0.48) * 0.12;
        const newOdd = parseFloat(Math.max(mover.min, Math.min(mover.max, current + delta)).toFixed(2));
        if (newOdd !== current) {
          dbUpdate[mover.field] = newOdd;
          updates.push({ matchId: match.id, market: mover.key, newOdd, oldOdd: current, direction: newOdd > current ? 'up' : 'down' });
        }
      }

      if (Object.keys(dbUpdate).length > 0) {
        await this.prisma.match.update({ where: { id: match.id }, data: dbUpdate });
      }
    }

    if (updates.length > 0) {
      this.io.emit('odds:update', updates);
    }
  }

  // ── Match Minutes ─────────────────────────────────────────────────────────────

  private async tickMinutes() {
    const liveMatches = await this.prisma.match.findMany({ where: { isLive: true, minute: { lt: 90 } } });

    for (const match of liveMatches) {
      const newMinute = Math.min(90, (match.minute ?? 0) + Math.floor(Math.random() * 4) + 2);
      await this.prisma.match.update({ where: { id: match.id }, data: { minute: newMinute } });
      this.io.emit('match:minute', { matchId: match.id, minute: newMinute });

      if (newMinute >= 90) {
        await this.prisma.match.update({ where: { id: match.id }, data: { isLive: false, status: 'finished' } });
        this.io.emit('match:finished', { matchId: match.id });
        console.log(`[OddsEngine] Match ${match.homeTeamName} ${match.homeScore}-${match.awayScore} ${match.awayTeamName} finished`);
      }
    }
  }

  // ── Match Events (goals, cards) ────────────────────────────────────────────

  private async tickMatchEvent() {
    const liveMatches = await this.prisma.match.findMany({ where: { isLive: true, minute: { lt: 89 } } });
    if (!liveMatches.length) return;

    const match = liveMatches[Math.floor(Math.random() * liveMatches.length)];
    const rnd = Math.random();

    if (rnd < 0.18) {
      // GOAL
      const homeScores = Math.random() < 0.54;
      const teamId = homeScores ? match.homeTeamId : match.awayTeamId;
      const scorerList = SCORERS[teamId] ?? ['Player'];
      const player = scorerList[Math.floor(Math.random() * scorerList.length)];
      const minute = match.minute ?? 1;

      const newHomeScore = match.homeScore + (homeScores ? 1 : 0);
      const newAwayScore = match.awayScore + (homeScores ? 0 : 1);

      // Update DB
      await this.prisma.match.update({
        where: { id: match.id },
        data: { homeScore: newHomeScore, awayScore: newAwayScore },
      });

      const event = await this.prisma.matchEvent.create({
        data: {
          matchId: match.id,
          minute,
          type: 'goal',
          team: homeScores ? 'home' : 'away',
          player,
          description: `${player} scores for ${homeScores ? match.homeTeamName : match.awayTeamName}`,
        },
      });

      // Adjust odds after goal
      const oddsUpdate: any = {};
      if (homeScores) {
        oddsUpdate.oddsH = parseFloat(Math.max(1.05, match.oddsH - 0.30).toFixed(2));
        oddsUpdate.oddsA = parseFloat((match.oddsA + 0.50).toFixed(2));
        oddsUpdate.oddsD = parseFloat((match.oddsD + 0.20).toFixed(2));
      } else {
        oddsUpdate.oddsA = parseFloat(Math.max(1.05, match.oddsA - 0.30).toFixed(2));
        oddsUpdate.oddsH = parseFloat((match.oddsH + 0.50).toFixed(2));
        oddsUpdate.oddsD = parseFloat((match.oddsD + 0.20).toFixed(2));
      }
      await this.prisma.match.update({ where: { id: match.id }, data: oddsUpdate });

      this.io.emit('match:event', {
        matchId: match.id,
        event: { id: event.id, minute, type: 'goal', team: homeScores ? 'home' : 'away', player },
        newScore: [newHomeScore, newAwayScore],
        updatedOdds: oddsUpdate,
      });

      console.log(`[OddsEngine] ⚽ GOAL! ${player} (${homeScores ? match.homeTeamName : match.awayTeamName}) — ${match.homeTeamName} ${newHomeScore}-${newAwayScore} ${match.awayTeamName} (${minute}')`);

    } else if (rnd < 0.35) {
      // YELLOW CARD
      const homeTeam = Math.random() < 0.5;
      const teamId = homeTeam ? match.homeTeamId : match.awayTeamId;
      const scorerList = SCORERS[teamId] ?? ['Player'];
      const player = scorerList[Math.floor(Math.random() * scorerList.length)];
      const minute = match.minute ?? 1;

      const event = await this.prisma.matchEvent.create({
        data: {
          matchId: match.id,
          minute,
          type: 'yellow',
          team: homeTeam ? 'home' : 'away',
          player,
          description: `Yellow card: ${player}`,
        },
      });

      this.io.emit('match:event', {
        matchId: match.id,
        event: { id: event.id, minute, type: 'yellow', team: homeTeam ? 'home' : 'away', player },
        newScore: [match.homeScore, match.awayScore],
        updatedOdds: {},
      });
    }
  }

  // ── The Odds API Integration ───────────────────────────────────────────────

  private async fetchRealOdds() {
    if (!ODDS_API_KEY) return;
    try {
      const sports = ['soccer_epl', 'soccer_uefa_champs_league', 'soccer_spain_la_liga'];
      for (const sport of sports) {
        const { data } = await axios.get(`${ODDS_API_BASE}/sports/${sport}/odds`, {
          params: { apiKey: ODDS_API_KEY, regions: 'eu', markets: 'h2h,totals', oddsFormat: 'decimal' },
        });

        for (const game of data) {
          const h2h = game.bookmakers?.[0]?.markets?.find((m: any) => m.key === 'h2h');
          const totals = game.bookmakers?.[0]?.markets?.find((m: any) => m.key === 'totals');
          if (!h2h) continue;

          const homeOdds = h2h.outcomes?.find((o: any) => o.name === game.home_team)?.price ?? 2.0;
          const awayOdds = h2h.outcomes?.find((o: any) => o.name === game.away_team)?.price ?? 3.5;
          const drawOdds = h2h.outcomes?.find((o: any) => o.name === 'Draw')?.price ?? 3.4;
          const o25 = totals?.outcomes?.find((o: any) => o.name === 'Over' && o.point === 2.5)?.price;
          const u25 = totals?.outcomes?.find((o: any) => o.name === 'Under' && o.point === 2.5)?.price;

          // Try to match by team name
          const match = await this.prisma.match.findFirst({
            where: {
              OR: [
                { homeTeamName: { contains: game.home_team, mode: 'insensitive' } },
                { awayTeamName: { contains: game.away_team, mode: 'insensitive' } },
              ],
            },
          });

          if (match) {
            await this.prisma.match.update({
              where: { id: match.id },
              data: {
                oddsH: homeOdds, oddsD: drawOdds, oddsA: awayOdds,
                ...(o25 && { oddsO25: o25 }),
                ...(u25 && { oddsU25: u25 }),
              },
            });
          }
        }
      }
      console.log('[OddsEngine] Real odds fetched from The Odds API');
    } catch (err: any) {
      console.warn('[OddsEngine] Odds API fetch failed:', err.message);
    }
  }
}
