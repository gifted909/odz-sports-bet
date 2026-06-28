import { Server } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import type { SocketService } from './socketService';

export class SettlementEngine {
  private io: Server;
  private prisma: PrismaClient;
  private socketService: SocketService;
  private settlementInterval?: ReturnType<typeof setInterval>;

  constructor(io: Server, prisma: PrismaClient, socketService: SocketService) {
    this.io = io;
    this.prisma = prisma;
    this.socketService = socketService;
  }

  start() {
    // Check for settleable bets every 30 seconds
    this.settlementInterval = setInterval(() => this.runSettlement(), 30000);
    console.log('[Settlement] Auto-settlement engine started');
  }

  stop() {
    clearInterval(this.settlementInterval);
  }

  private async runSettlement() {
    // Find pending bets whose matches have finished
    const pendingBets = await this.prisma.bet.findMany({
      where: { status: 'pending' },
      include: {
        picks: {
          include: { match: true },
        },
        user: true,
      },
    });

    for (const bet of pendingBets) {
      const allMatchesFinished = bet.picks.every((p) => p.match.status === 'finished');
      if (!allMatchesFinished) continue;

      const result = this.evaluateBet(bet);
      await this.settle(bet, result);
    }
  }

  // ── Evaluate Bet Outcome ───────────────────────────────────────────────────

  private evaluateBet(bet: any): 'won' | 'lost' {
    for (const pick of bet.picks) {
      const match = pick.match;
      const won = this.evaluatePick(pick.marketKey, match.homeScore, match.awayScore);
      if (!won) return 'lost'; // Acca: all must win; single: this one must win
    }
    return 'won';
  }

  private evaluatePick(marketKey: string, homeScore: number, awayScore: number): boolean {
    const totalGoals = homeScore + awayScore;
    switch (marketKey) {
      case 'h': return homeScore > awayScore;
      case 'd': return homeScore === awayScore;
      case 'a': return awayScore > homeScore;
      case 'o25': return totalGoals > 2.5;
      case 'u25': return totalGoals < 2.5;
      case 'o35': return totalGoals > 3.5;
      case 'u35': return totalGoals < 3.5;
      case 'bttsY': return homeScore > 0 && awayScore > 0;
      case 'bttsN': return homeScore === 0 || awayScore === 0;
      case 'ahH': return homeScore - awayScore > 0; // simplified
      case 'ahA': return awayScore - homeScore > 0; // simplified
      default: return Math.random() > 0.5; // fallback for unknown markets
    }
  }

  // ── Settle & Notify ────────────────────────────────────────────────────────

  private async settle(bet: any, status: 'won' | 'lost') {
    const winAmount = status === 'won' ? bet.potentialWin : undefined;

    await this.prisma.$transaction(async (tx) => {
      await tx.bet.update({
        where: { id: bet.id },
        data: { status, settledAt: new Date() },
      });

      if (status === 'won' && winAmount) {
        await tx.user.update({
          where: { id: bet.userId },
          data: {
            balance: { increment: winAmount },
            totalWon: { increment: 1 },
          },
        });

        await tx.walletTx.create({
          data: {
            userId: bet.userId,
            type: 'win',
            amount: winAmount,
            balanceAfter: bet.user.balance + winAmount,
            description: `Bet won: ${bet.id}`,
          },
        });
      } else if (status === 'lost') {
        await tx.user.update({
          where: { id: bet.userId },
          data: { totalLost: { increment: 1 } },
        });
      }
    });

    // Emit settlement to connected user's socket room
    this.io.to(`user:${bet.userId}`).emit('bet:settled', {
      betId: bet.id,
      status,
      winAmount,
    });

    console.log(`[Settlement] Bet ${bet.id} settled — ${status}${winAmount ? ` (+${winAmount} SETAZ)` : ''}`);
  }

  // ── Manual Trigger (for demo) ─────────────────────────────────────────────

  async forceSettleDemo(betId: string) {
    const bet = await this.prisma.bet.findUnique({
      where: { id: betId },
      include: { picks: { include: { match: true } }, user: true },
    });
    if (!bet || bet.status !== 'pending') return;

    // Force result for demo: 52% win rate
    const result: 'won' | 'lost' = Math.random() < 0.52 ? 'won' : 'lost';
    await this.settle(bet, result);
  }
}
