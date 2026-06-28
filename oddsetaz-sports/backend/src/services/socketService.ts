import { Server, Socket } from 'socket.io';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET ?? 'oddsetaz-secret';

export class SocketService {
  private io: Server;
  private prisma: PrismaClient;
  private connectedUsers = new Map<string, string>(); // socketId -> userId

  constructor(io: Server, prisma: PrismaClient) {
    this.io = io;
    this.prisma = prisma;
  }

  init() {
    this.io.on('connection', (socket: Socket) => {
      console.log('[Socket] Client connected:', socket.id);

      // Authenticate & join user room
      const token = socket.handshake.auth?.token as string | undefined;
      if (token) {
        try {
          const payload = jwt.verify(token, JWT_SECRET) as any;
          const userId = payload.userId;
          socket.join(`user:${userId}`);
          this.connectedUsers.set(socket.id, userId);
          console.log(`[Socket] User ${userId} authenticated and joined room`);
        } catch {
          console.warn('[Socket] Invalid token from:', socket.id);
        }
      }

      // Send all matches on connect
      this.sendInitialMatches(socket);

      // Match subscription
      socket.on('match:subscribe', ({ matchId }: { matchId: string }) => {
        socket.join(`match:${matchId}`);
      });

      socket.on('match:unsubscribe', ({ matchId }: { matchId: string }) => {
        socket.leave(`match:${matchId}`);
      });

      // Bet placed notification
      socket.on('bet:placed', ({ betId }: { betId: string }) => {
        const userId = this.connectedUsers.get(socket.id);
        if (userId) {
          this.io.to(`user:${userId}`).emit('bet:confirmed', { betId });
        }
      });

      // Cash out request
      socket.on('bet:cashout', ({ betId }: { betId: string }) => {
        console.log(`[Socket] Cash out request for bet ${betId}`);
      });

      // Ping/pong keep-alive
      socket.on('ping', () => socket.emit('pong'));

      socket.on('disconnect', (reason) => {
        this.connectedUsers.delete(socket.id);
        console.log(`[Socket] Client ${socket.id} disconnected: ${reason}`);
      });

      socket.on('error', (err) => {
        console.error(`[Socket] Error on ${socket.id}:`, err.message);
      });
    });

    console.log('[SocketService] Initialized');
  }

  private async sendInitialMatches(socket: Socket) {
    try {
      const matches = await this.prisma.match.findMany({
        include: { events: { orderBy: { minute: 'asc' } } },
        orderBy: [{ isLive: 'desc' }, { startTime: 'asc' }],
        take: 30,
      });

      socket.emit('matches:init', matches.map(formatMatchForSocket));
    } catch (err) {
      console.error('[Socket] Failed to send initial matches:', err);
    }
  }

  // ── Emit helpers ────────────────────────────────────────────────────────────

  emitToUser(userId: string, event: string, data: any) {
    this.io.to(`user:${userId}`).emit(event, data);
  }

  emitToMatch(matchId: string, event: string, data: any) {
    this.io.to(`match:${matchId}`).emit(event, data);
  }

  broadcast(event: string, data: any) {
    this.io.emit(event, data);
  }

  getConnectedCount() {
    return this.io.sockets.sockets.size;
  }
}

function formatMatchForSocket(m: any) {
  return {
    id: m.id,
    leagueId: m.leagueId,
    leagueName: m.leagueName,
    leagueFlag: m.leagueFlag,
    home: { id: m.homeTeamId, name: m.homeTeamName, shortName: m.homeShort, color: m.homeColor, espnId: m.homeEspnId },
    away: { id: m.awayTeamId, name: m.awayTeamName, shortName: m.awayShort, color: m.awayColor, espnId: m.awayEspnId },
    isLive: m.isLive,
    minute: m.minute,
    score: [m.homeScore, m.awayScore],
    status: m.status,
    startTime: m.startTime ? new Date(m.startTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : undefined,
    odds: {
      h: m.oddsH, d: m.oddsD, a: m.oddsA,
      o25: m.oddsO25, u25: m.oddsU25, o35: m.oddsO35 ?? 2.8, u35: m.oddsU35 ?? 1.40,
      bttsY: m.oddsBttsY, bttsN: m.oddsBttsN,
      ahH: m.oddsAhH, ahA: m.oddsAhA, ahLine: m.oddsAhLine,
    },
    stats: { possession: [50, 50], shots: [0, 0], shotsOnTarget: [0, 0], corners: [0, 0], fouls: [0, 0], yellowCards: [0, 0], redCards: [0, 0] },
    events: (m.events ?? []).map((e: any) => ({ id: e.id, minute: e.minute, type: e.type, team: e.team, player: e.player })),
  };
}
