import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';

const router = Router();

// ── Place Bet ─────────────────────────────────────────────────────────────────

const PlaceBetSchema = z.object({
  picks: z.array(z.object({
    matchId: z.string(),
    marketKey: z.string(),
    odd: z.number().min(1.01),
  })).min(1).max(20),
  stake: z.number().min(100).max(500000),
  mode: z.enum(['single', 'acca']),
  book: z.string().default('oddsetaz'),
});

router.post('/place', async (req: AuthRequest, res: Response) => {
  const parse = PlaceBetSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.errors[0].message });

  const { picks, stake, mode, book } = parse.data;
  const userId = req.userId!;

  // Check user balance
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.balance < stake) return res.status(400).json({ error: 'Insufficient SETAZ balance' });

  // Validate matches exist and get current odds
  const matchIds = [...new Set(picks.map((p) => p.matchId))];
  const matches = await prisma.match.findMany({ where: { id: { in: matchIds } } });
  if (matches.length !== matchIds.length) return res.status(400).json({ error: 'One or more matches not found' });

  // Calculate total odds (with slight validation against current odds)
  const ODDS_FIELD_MAP: Record<string, string> = {
    h: 'oddsH', d: 'oddsD', a: 'oddsA',
    o25: 'oddsO25', u25: 'oddsU25', o35: 'oddsO35', u35: 'oddsU35',
    bttsY: 'oddsBttsY', bttsN: 'oddsBttsN',
    ahH: 'oddsAhH', ahA: 'oddsAhA',
  };

  let totalOdds = 1;
  const validatedPicks = picks.map((pick) => {
    const match = matches.find((m) => m.id === pick.matchId)!;
    const dbOddsField = ODDS_FIELD_MAP[pick.marketKey];
    const dbOdd = dbOddsField ? (match as any)[dbOddsField] as number : pick.odd;
    // Allow up to 0.10 difference (price movement acceptance)
    const finalOdd = Math.abs(dbOdd - pick.odd) <= 0.10 ? dbOdd : pick.odd;
    if (mode === 'acca') totalOdds *= finalOdd;
    else totalOdds = finalOdd; // single: use first pick's odds
    return { ...pick, odd: finalOdd };
  });

  const potentialWin = Math.round(stake * totalOdds);

  // Create bet + update balance in transaction
  const [bet] = await prisma.$transaction([
    prisma.bet.create({
      data: {
        userId,
        stake,
        potentialWin,
        totalOdds,
        mode,
        book,
        status: 'pending',
        picks: {
          create: validatedPicks.map((p) => {
            const match = matches.find((m) => m.id === p.matchId)!;
            const selMap: Record<string, string> = {
              h: `${match.homeTeamName} Win`, d: 'Draw', a: `${match.awayTeamName} Win`,
              o25: 'Over 2.5 Goals', u25: 'Under 2.5 Goals',
              o35: 'Over 3.5 Goals', u35: 'Under 3.5 Goals',
              bttsY: 'BTTS - Yes', bttsN: 'BTTS - No',
              ahH: `${match.homeTeamName} AH`, ahA: `${match.awayTeamName} AH`,
            };
            return { matchId: p.matchId, marketKey: p.marketKey, selection: selMap[p.marketKey] ?? p.marketKey, odd: p.odd };
          }),
        },
      },
      include: { picks: true },
    }),
    prisma.user.update({ where: { id: userId }, data: { balance: { decrement: stake }, totalBets: { increment: 1 } } }),
    prisma.walletTx.create({
      data: {
        userId,
        type: 'bet',
        amount: -stake,
        balanceAfter: user.balance - stake,
        description: `Bet placed (${mode})`,
      },
    }),
  ]);

  return res.status(201).json({ bet, newBalance: user.balance - stake });
});

// ── History ───────────────────────────────────────────────────────────────────

router.get('/history', async (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const status = req.query.status as string | undefined;

  const where: any = { userId: req.userId };
  if (status && status !== 'all') where.status = status;

  const [bets, total] = await Promise.all([
    prisma.bet.findMany({
      where,
      include: {
        picks: {
          include: { match: { select: { homeTeamName: true, awayTeamName: true, leagueName: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.bet.count({ where }),
  ]);

  return res.json({ bets, total, page });
});

// ── Running Bets ──────────────────────────────────────────────────────────────

router.get('/running', async (req: AuthRequest, res: Response) => {
  const bets = await prisma.bet.findMany({
    where: { userId: req.userId, status: 'pending' },
    include: { picks: { include: { match: true } } },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(bets);
});

// ── Cash Out ──────────────────────────────────────────────────────────────────

router.post('/:id/cashout', async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { amount } = req.body;
  if (!amount || amount <= 0) return res.status(400).json({ error: 'Invalid cashout amount' });

  const bet = await prisma.bet.findFirst({ where: { id, userId: req.userId, status: 'pending' } });
  if (!bet) return res.status(404).json({ error: 'Bet not found or already settled' });

  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });

  const [updatedBet] = await prisma.$transaction([
    prisma.bet.update({ where: { id }, data: { status: 'cashout', cashoutValue: amount, settledAt: new Date() } }),
    prisma.user.update({ where: { id: req.userId }, data: { balance: { increment: amount } } }),
    prisma.walletTx.create({
      data: {
        userId: req.userId!,
        type: 'cashout',
        amount,
        balanceAfter: user.balance + amount,
        description: `Cash out: ${id}`,
      },
    }),
  ]);

  return res.json({ bet: updatedBet, newBalance: user.balance + amount });
});

// ── P&L Stats ─────────────────────────────────────────────────────────────────

router.get('/pnl', async (req: AuthRequest, res: Response) => {
  const period = (req.query.period as string) ?? 'week';

  const dateMap: Record<string, Date> = {
    day: new Date(Date.now() - 24 * 60 * 60 * 1000),
    week: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    month: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    all: new Date(0),
  };

  const since = dateMap[period] ?? dateMap.week;
  const bets = await prisma.bet.findMany({
    where: { userId: req.userId, createdAt: { gte: since } },
  });

  const won = bets.filter((b) => b.status === 'won');
  const lost = bets.filter((b) => b.status === 'lost');
  const totalStaked = bets.reduce((s, b) => s + b.stake, 0);
  const totalWon = won.reduce((s, b) => s + b.potentialWin, 0);
  const pnl = totalWon - lost.reduce((s, b) => s + b.stake, 0);
  const roi = totalStaked > 0 ? (pnl / totalStaked) * 100 : 0;

  // Daily breakdown (last 7 days)
  const daily = Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - (6 - i));
    const start = new Date(day); start.setHours(0, 0, 0, 0);
    const end = new Date(day); end.setHours(23, 59, 59, 999);
    const dayBets = bets.filter((b) => b.createdAt >= start && b.createdAt <= end);
    const dayWon = dayBets.filter((b) => b.status === 'won').reduce((s, b) => s + b.potentialWin, 0);
    const dayLost = dayBets.filter((b) => b.status === 'lost').reduce((s, b) => s + b.stake, 0);
    return dayWon - dayLost;
  });

  return res.json({ pnl, roi: parseFloat(roi.toFixed(1)), won: won.length, lost: lost.length, totalBets: bets.length, totalStaked, daily });
});

export default router;
