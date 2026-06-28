import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { PrismaClient } from '@prisma/client';

import authRouter from './routes/auth';
import matchesRouter from './routes/matches';
import betsRouter from './routes/bets';
import walletRouter from './routes/wallet';
import profileRouter from './routes/profile';
import { authMiddleware } from './middleware/auth';
import { OddsEngine } from './services/oddsEngine';
import { SettlementEngine } from './services/settlementEngine';
import { SocketService } from './services/socketService';

// ── Bootstrap ─────────────────────────────────────────────────────────────────

export const prisma = new PrismaClient({ log: ['warn', 'error'] });

const app = express();
const httpServer = createServer(app);

const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 30000,
  pingInterval: 25000,
});

const PORT = parseInt(process.env.PORT ?? '4000', 10);

// ── Middleware ─────────────────────────────────────────────────────────────────

app.use(helmet());
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '5mb' }));
app.use(morgan('dev'));

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,   // 15 min
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.' },
  })
);

// ── Health ─────────────────────────────────────────────────────────────────────

app.get('/health', (_, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// ── Routes ─────────────────────────────────────────────────────────────────────

app.use('/api/auth', authRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/bets', authMiddleware, betsRouter);
app.use('/api/wallet', authMiddleware, walletRouter);
app.use('/api/profile', authMiddleware, profileRouter);

// ── Global Error Handler ───────────────────────────────────────────────────────

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Error]', err.message);
  res.status(err.status ?? 500).json({ error: err.message ?? 'Internal server error' });
});

// ── Socket.io + Engines ────────────────────────────────────────────────────────

const socketService = new SocketService(io, prisma);
const oddsEngine = new OddsEngine(io, prisma, socketService);
const settlementEngine = new SettlementEngine(io, prisma, socketService);

socketService.init();
oddsEngine.start();
settlementEngine.start();

// ── Start Server ───────────────────────────────────────────────────────────────

async function main() {
  try {
    await prisma.$connect();
    console.log('[DB] PostgreSQL connected via Prisma');

    // Seed demo matches if DB is empty
    await seedDemoData();

    httpServer.listen(PORT, () => {
      console.log(`[Server] ODDSETAZ SPORTS backend running on http://localhost:${PORT}`);
      console.log(`[Odds Engine] Live odds simulation active`);
      console.log(`[Settlement] Auto-settlement engine active`);
    });
  } catch (err) {
    console.error('[Fatal]', err);
    process.exit(1);
  }
}

main();

// ── Demo Data Seeder ───────────────────────────────────────────────────────────

async function seedDemoData() {
  const count = await prisma.match.count();
  if (count > 0) return;

  console.log('[Seed] Seeding demo matches...');

  const DEMO_MATCHES = [
    { leagueId:'pl', leagueName:'Premier League', leagueFlag:'🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      homeTeamId:'arsenal', homeTeamName:'Arsenal', homeShort:'ARS', homeColor:'#EF0107', homeEspnId:359,
      awayTeamId:'liverpool', awayTeamName:'Liverpool', awayShort:'LIV', awayColor:'#C8102E', awayEspnId:364,
      isLive:true, minute:34, homeScore:1, awayScore:0, status:'live',
      oddsH:2.10, oddsD:3.40, oddsA:3.50, oddsO25:1.75, oddsU25:2.05, oddsBttsY:1.85, oddsBttsN:1.95, oddsAhH:1.95, oddsAhA:1.90, oddsAhLine:-0.5 },
    { leagueId:'pl', leagueName:'Premier League', leagueFlag:'🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      homeTeamId:'mancity', homeTeamName:'Man City', homeShort:'MCI', homeColor:'#6CABDD', homeEspnId:382,
      awayTeamId:'chelsea', awayTeamName:'Chelsea', awayShort:'CHE', awayColor:'#034694', awayEspnId:363,
      isLive:true, minute:67, homeScore:2, awayScore:1, status:'live',
      oddsH:1.60, oddsD:4.20, oddsA:5.50, oddsO25:1.30, oddsU25:3.40, oddsBttsY:1.60, oddsBttsN:2.20, oddsAhH:1.85, oddsAhA:1.95, oddsAhLine:-1 },
    { leagueId:'pl', leagueName:'Premier League', leagueFlag:'🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      homeTeamId:'spurs', homeTeamName:'Spurs', homeShort:'TOT', homeColor:'#132257', homeEspnId:367,
      awayTeamId:'avilla', awayTeamName:'Aston Villa', awayShort:'AVL', awayColor:'#95BFE5', awayEspnId:362,
      isLive:false, status:'upcoming', startTime: new Date(Date.now()+3*60*60*1000),
      oddsH:2.20, oddsD:3.30, oddsA:3.10, oddsO25:1.80, oddsU25:2.00, oddsBttsY:1.80, oddsBttsN:2.00, oddsAhH:2.00, oddsAhA:1.85, oddsAhLine:0 },
    { leagueId:'ucl', leagueName:'Champions League', leagueFlag:'⭐',
      homeTeamId:'realmadrid', homeTeamName:'Real Madrid', homeShort:'RMA', homeColor:'#FEBE10', homeEspnId:86,
      awayTeamId:'bayern', awayTeamName:'Bayern', awayShort:'FCB', awayColor:'#DC052D', awayEspnId:132,
      isLive:true, minute:55, homeScore:1, awayScore:1, status:'live',
      oddsH:2.00, oddsD:3.40, oddsA:3.60, oddsO25:1.60, oddsU25:2.30, oddsBttsY:1.55, oddsBttsN:2.35, oddsAhH:1.95, oddsAhA:1.90, oddsAhLine:0 },
    { leagueId:'ucl', leagueName:'Champions League', leagueFlag:'⭐',
      homeTeamId:'barcelona', homeTeamName:'Barcelona', homeShort:'BAR', homeColor:'#004D98', homeEspnId:83,
      awayTeamId:'inter', awayTeamName:'Inter', awayShort:'INT', awayColor:'#010E80', awayEspnId:110,
      isLive:false, status:'upcoming', startTime: new Date(Date.now()+5*60*60*1000),
      oddsH:1.85, oddsD:3.50, oddsA:4.20, oddsO25:1.75, oddsU25:2.05, oddsBttsY:1.90, oddsBttsN:1.90, oddsAhH:2.00, oddsAhA:1.85, oddsAhLine:-0.5 },
    { leagueId:'ll', leagueName:'La Liga', leagueFlag:'🇪🇸',
      homeTeamId:'atletico', homeTeamName:'Atletico', homeShort:'ATM', homeColor:'#CB3524', homeEspnId:1068,
      awayTeamId:'sevilla', awayTeamName:'Sevilla', awayShort:'SEV', awayColor:'#C4161C', awayEspnId:243,
      isLive:true, minute:78, homeScore:0, awayScore:0, status:'live',
      oddsH:2.30, oddsD:3.10, oddsA:2.90, oddsO25:1.95, oddsU25:1.85, oddsBttsY:2.10, oddsBttsN:1.75, oddsAhH:2.05, oddsAhA:1.80, oddsAhLine:0 },
    { leagueId:'bl', leagueName:'Bundesliga', leagueFlag:'🇩🇪',
      homeTeamId:'dortmund', homeTeamName:'Dortmund', homeShort:'BVB', homeColor:'#FFE500', homeEspnId:124,
      awayTeamId:'leverkusen', awayTeamName:'Leverkusen', awayShort:'B04', awayColor:'#E32221', awayEspnId:9823,
      isLive:false, status:'upcoming', startTime: new Date(Date.now()+2*60*60*1000),
      oddsH:2.40, oddsD:3.20, oddsA:2.80, oddsO25:1.65, oddsU25:2.20, oddsBttsY:1.75, oddsBttsN:2.05, oddsAhH:2.00, oddsAhA:1.85, oddsAhLine:0 },
    { leagueId:'sa', leagueName:'Serie A', leagueFlag:'🇮🇹',
      homeTeamId:'juventus', homeTeamName:'Juventus', homeShort:'JUV', homeColor:'#333', homeEspnId:111,
      awayTeamId:'acmilan', awayTeamName:'AC Milan', awayShort:'ACM', awayColor:'#FB090B', awayEspnId:103,
      isLive:true, minute:22, homeScore:0, awayScore:0, status:'live',
      oddsH:2.50, oddsD:3.20, oddsA:2.70, oddsO25:1.90, oddsU25:1.90, oddsBttsY:1.85, oddsBttsN:1.95, oddsAhH:2.00, oddsAhA:1.85, oddsAhLine:0 },
    { leagueId:'l1', leagueName:'Ligue 1', leagueFlag:'🇫🇷',
      homeTeamId:'psg', homeTeamName:'PSG', homeShort:'PSG', homeColor:'#004170', homeEspnId:160,
      awayTeamId:'marseille', awayTeamName:'Marseille', awayShort:'MAR', awayColor:'#099FD4', awayEspnId:179,
      isLive:false, status:'upcoming', startTime: new Date(Date.now()+7*60*60*1000),
      oddsH:1.45, oddsD:4.50, oddsA:6.50, oddsO25:1.55, oddsU25:2.35, oddsBttsY:2.10, oddsBttsN:1.75, oddsAhH:1.90, oddsAhA:1.95, oddsAhLine:-1 },
    { leagueId:'pl', leagueName:'Premier League', leagueFlag:'🏴󠁧󠁢󠁥󠁮󠁧󠁿',
      homeTeamId:'manutd', homeTeamName:'Man Utd', homeShort:'MUN', homeColor:'#DA291C', homeEspnId:360,
      awayTeamId:'newcastle', awayTeamName:'Newcastle', awayShort:'NEW', awayColor:'#241F20', awayEspnId:361,
      isLive:false, status:'upcoming', startTime: new Date(Date.now()+24*60*60*1000),
      oddsH:2.05, oddsD:3.40, oddsA:3.30, oddsO25:1.80, oddsU25:2.00, oddsBttsY:1.85, oddsBttsN:1.95, oddsAhH:2.00, oddsAhA:1.85, oddsAhLine:0 },
  ];

  for (const m of DEMO_MATCHES) {
    await prisma.match.create({ data: m as any });
  }
  console.log(`[Seed] Created ${DEMO_MATCHES.length} demo matches`);
}
