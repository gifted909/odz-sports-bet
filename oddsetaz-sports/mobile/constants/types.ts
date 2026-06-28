// ─── Match Types ─────────────────────────────────────────────────────────────

export type LeagueId = 'pl' | 'ucl' | 'll' | 'bl' | 'sa' | 'l1' | 'efl';

export interface Team {
  id: string;
  name: string;
  shortName: string;
  color: string;
  espnId?: number;
}

export interface MatchOdds {
  h: number;      // Home win (1)
  d: number;      // Draw (X)
  a: number;      // Away win (2)
  o25: number;    // Over 2.5 goals
  u25: number;    // Under 2.5 goals
  o35: number;    // Over 3.5 goals
  u35: number;    // Under 3.5 goals
  bttsY: number;  // Both teams to score - Yes
  bttsN: number;  // Both teams to score - No
  ahH: number;    // Asian handicap home
  ahA: number;    // Asian handicap away
  ahLine: number; // AH line (e.g. -0.5, 0, +0.5)
}

export interface MatchStats {
  possession: [number, number];
  shots: [number, number];
  shotsOnTarget: [number, number];
  corners: [number, number];
  fouls: [number, number];
  yellowCards: [number, number];
  redCards: [number, number];
}

export interface MatchEvent {
  id: string;
  minute: number;
  type: 'goal' | 'yellow' | 'red' | 'sub' | 'var' | 'penalty';
  team: 'home' | 'away';
  player: string;
  description?: string;
}

export interface Match {
  id: string;
  leagueId: LeagueId;
  leagueName: string;
  leagueFlag: string;
  home: Team;
  away: Team;
  isLive: boolean;
  minute?: number;
  score: [number, number];
  odds: MatchOdds;
  stats: MatchStats;
  events: MatchEvent[];
  startTime?: string;
  status: 'upcoming' | 'live' | 'halftime' | 'finished';
}

// ─── Bet Types ───────────────────────────────────────────────────────────────

export type MarketKey =
  | 'h' | 'd' | 'a'
  | 'o25' | 'u25' | 'o35' | 'u35'
  | 'bttsY' | 'bttsN'
  | 'ahH' | 'ahA';

export interface BetPick {
  matchId: string;
  matchName: string;
  marketKey: MarketKey;
  selection: string;
  odd: number;
  leagueName: string;
}

export type BetMode = 'single' | 'acca';
export type BetStatus = 'pending' | 'won' | 'lost' | 'cashout' | 'void';
export type BookId = 'oddsetaz' | 'sportybet' | 'bet9ja' | '1xbet' | 'betking' | 'betway' | 'nairabet';

export interface Bet {
  id: string;
  userId: string;
  picks: BetPick[];
  stake: number;             // In SETAZ
  potentialWin: number;      // In SETAZ
  totalOdds: number;
  mode: BetMode;
  status: BetStatus;
  book: BookId;
  cashoutValue?: number;
  settledAt?: string;
  createdAt: string;
}

// ─── Wallet Types ────────────────────────────────────────────────────────────

export type TxType = 'deposit' | 'withdrawal' | 'bet' | 'win' | 'cashout' | 'bonus';

export interface WalletTransaction {
  id: string;
  type: TxType;
  amount: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
}

// ─── User Types ──────────────────────────────────────────────────────────────

export interface User {
  id: string;
  username: string;
  email: string;
  phone?: string;
  avatar?: string;
  balance: number;           // SETAZ balance
  totalBets: number;
  totalWon: number;
  totalLost: number;
  createdAt: string;
}

// ─── Socket Events ───────────────────────────────────────────────────────────

export interface OddsUpdate {
  matchId: string;
  market: MarketKey;
  newOdd: number;
  oldOdd: number;
  direction: 'up' | 'down';
}

export interface MatchEventUpdate {
  matchId: string;
  event: MatchEvent;
  newScore: [number, number];
  updatedOdds: Partial<MatchOdds>;
}

export interface BetSettlement {
  betId: string;
  status: BetStatus;
  winAmount?: number;
}
