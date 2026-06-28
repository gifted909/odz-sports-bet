import { Router, Request, Response } from 'express';
import { prisma } from '../index';
import { optionalAuth, AuthRequest } from '../middleware/auth';

const router = Router();

// Shape a match from DB into the mobile type
function formatMatch(m: any) {
  return {
    id: m.id,
    leagueId: m.leagueId,
    leagueName: m.leagueName,
    leagueFlag: m.leagueFlag,
    home: { id: m.homeTeamId, name: m.homeTeamName, shortName: m.homeShort, color: m.homeColor, espnId: m.homeEspnId },
    away: { id: m.awayTeamId, name: m.awayTeamName, shortName: m.awayShort, color: m.awayColor, espnId: m.awayEspnId },
    isLive: m.isLive,
    minute: m.minute,
    score: [m.homeScore, m.awayScore] as [number, number],
    status: m.status,
    startTime: m.startTime ? new Date(m.startTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : undefined,
    odds: {
      h: m.oddsH, d: m.oddsD, a: m.oddsA,
      o25: m.oddsO25, u25: m.oddsU25, o35: m.oddsO35 ?? 2.8, u35: m.oddsU35 ?? 1.40,
      bttsY: m.oddsBttsY, bttsN: m.oddsBttsN,
      ahH: m.oddsAhH, ahA: m.oddsAhA, ahLine: m.oddsAhLine,
    },
    stats: {
      possession: [50, 50],
      shots: [0, 0],
      shotsOnTarget: [0, 0],
      corners: [0, 0],
      fouls: [0, 0],
      yellowCards: [0, 0],
      redCards: [0, 0],
    },
    events: (m.events ?? []).map((e: any) => ({
      id: e.id,
      minute: e.minute,
      type: e.type,
      team: e.team,
      player: e.player,
      description: e.description,
    })),
  };
}

// GET /api/matches
router.get('/', optionalAuth, async (req: Request, res: Response) => {
  const { league, status } = req.query;
  const where: any = {};
  if (league && league !== 'all') where.leagueId = league;
  if (status) where.status = status;

  const matches = await prisma.match.findMany({
    where,
    include: { events: { orderBy: { minute: 'asc' } } },
    orderBy: [{ isLive: 'desc' }, { startTime: 'asc' }],
  });

  return res.json(matches.map(formatMatch));
});

// GET /api/matches/live
router.get('/live', async (_req: Request, res: Response) => {
  const matches = await prisma.match.findMany({
    where: { isLive: true },
    include: { events: { orderBy: { minute: 'asc' } } },
    orderBy: { minute: 'desc' },
  });
  return res.json(matches.map(formatMatch));
});

// GET /api/matches/:id
router.get('/:id', async (req: Request, res: Response) => {
  const match = await prisma.match.findUnique({
    where: { id: req.params.id },
    include: { events: { orderBy: { minute: 'asc' } } },
  });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  return res.json(formatMatch(match));
});

export default router;
