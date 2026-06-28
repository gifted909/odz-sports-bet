import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  Match,
  Bet,
  BetPick,
  BetMode,
  BetStatus,
  BookId,
  User,
  OddsUpdate,
  MarketKey,
  WalletTransaction,
} from '../constants/types';
import { SETAZ_CONFIG } from '../constants/affiliates';

// ─── Betslip State ────────────────────────────────────────────────────────────

interface BetslipState {
  picks: BetPick[];
  stake: number;
  mode: BetMode;
  selectedBook: BookId;
  addPick: (pick: BetPick) => void;
  removePick: (matchId: string, marketKey: MarketKey) => void;
  clearSlip: () => void;
  setStake: (amount: number) => void;
  setMode: (mode: BetMode) => void;
  setBook: (book: BookId) => void;
  totalOdds: () => number;
  potentialWin: () => number;
}

// ─── Bets State ───────────────────────────────────────────────────────────────

interface BetsState {
  runningBets: Bet[];
  historyBets: Bet[];
  placeBet: (bet: Omit<Bet, 'id' | 'createdAt'>) => Bet;
  settleBet: (betId: string, status: BetStatus, winAmount?: number) => void;
  cashOutBet: (betId: string, cashoutValue: number) => void;
  totalPnl: () => number;
  winRate: () => number;
}

// ─── Matches State ────────────────────────────────────────────────────────────

interface MatchesState {
  matches: Match[];
  setMatches: (matches: Match[]) => void;
  updateOdds: (update: OddsUpdate) => void;
  updateMatch: (matchId: string, update: Partial<Match>) => void;
  liveMatches: () => Match[];
  upcomingMatches: () => Match[];
}

// ─── Wallet State ─────────────────────────────────────────────────────────────

interface WalletState {
  balance: number;
  transactions: WalletTransaction[];
  addTransaction: (tx: Omit<WalletTransaction, 'id' | 'createdAt'>) => void;
  debit: (amount: number, description: string) => void;
  credit: (amount: number, description: string) => void;
  usdValue: () => number;
  setazRate: number;
  updateRate: (rate: number) => void;
}

// ─── Auth State ───────────────────────────────────────────────────────────────

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setUser: (user: User, token: string) => void;
  logout: () => void;
  updateUser: (patch: Partial<User>) => void;
}

// ─── UI State ────────────────────────────────────────────────────────────────

interface UIState {
  betslipVisible: boolean;
  setBetslipVisible: (v: boolean) => void;
  goalBanner: { visible: boolean; scorer: string; team: string; score: string; minute: number } | null;
  showGoalBanner: (scorer: string, team: string, score: string, minute: number) => void;
  hideGoalBanner: () => void;
  notifQueue: { id: string; type: 'success' | 'info' | 'warn'; title: string; body: string }[];
  pushNotif: (type: 'success' | 'info' | 'warn', title: string, body: string) => void;
  popNotif: (id: string) => void;
}

// ─── Full Store ───────────────────────────────────────────────────────────────

type Store = BetslipState & BetsState & MatchesState & WalletState & AuthState & UIState;

const genId = () => Math.random().toString(36).substring(2, 10).toUpperCase();

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      // ── BETSLIP ────────────────────────────────────────────────────────────
      picks: [],
      stake: 500,
      mode: 'single',
      selectedBook: 'oddsetaz',

      addPick: (pick) => {
        const current = get().picks;
        // Remove conflicting picks from same match
        const CONFLICTS: Record<MarketKey, MarketKey[]> = {
          h: ['d', 'a'], d: ['h', 'a'], a: ['h', 'd'],
          o25: ['u25'], u25: ['o25'], o35: ['u35'], u35: ['o35'],
          bttsY: ['bttsN'], bttsN: ['bttsY'],
          ahH: ['ahA'], ahA: ['ahH'],
        };
        const conflicts = CONFLICTS[pick.marketKey] || [];
        const filtered = current.filter(
          (p) => !(p.matchId === pick.matchId && (p.marketKey === pick.marketKey || conflicts.includes(p.marketKey as MarketKey)))
        );
        // Toggle off if same pick selected again
        const alreadyIn = current.find((p) => p.matchId === pick.matchId && p.marketKey === pick.marketKey);
        set({ picks: alreadyIn ? filtered : [...filtered, pick], betslipVisible: true });
      },

      removePick: (matchId, marketKey) => {
        set((s) => ({ picks: s.picks.filter((p) => !(p.matchId === matchId && p.marketKey === marketKey)) }));
      },

      clearSlip: () => set({ picks: [] }),
      setStake: (amount) => set({ stake: amount }),
      setMode: (mode) => set({ mode }),
      setBook: (book) => set({ selectedBook: book }),

      totalOdds: () => {
        const { picks, mode } = get();
        if (!picks.length) return 1;
        if (mode === 'acca') return picks.reduce((acc, p) => acc * p.odd, 1);
        return picks[0]?.odd ?? 1;
      },

      potentialWin: () => {
        const { stake, totalOdds } = get();
        return Math.round(stake * totalOdds());
      },

      // ── BETS ───────────────────────────────────────────────────────────────
      runningBets: [],
      historyBets: [],

      placeBet: (bet) => {
        const newBet: Bet = { ...bet, id: `BET-${genId()}`, createdAt: new Date().toISOString() };
        set((s) => ({
          runningBets: [newBet, ...s.runningBets],
          historyBets: [newBet, ...s.historyBets],
        }));
        return newBet;
      },

      settleBet: (betId, status, winAmount) => {
        set((s) => ({
          runningBets: s.runningBets.filter((b) => b.id !== betId),
          historyBets: s.historyBets.map((b) =>
            b.id === betId ? { ...b, status, settledAt: new Date().toISOString() } : b
          ),
        }));
        if (status === 'won' && winAmount) {
          get().credit(winAmount, `Bet won: ${betId}`);
        }
      },

      cashOutBet: (betId, cashoutValue) => {
        set((s) => ({
          runningBets: s.runningBets.filter((b) => b.id !== betId),
          historyBets: s.historyBets.map((b) =>
            b.id === betId ? { ...b, status: 'cashout', cashoutValue, settledAt: new Date().toISOString() } : b
          ),
        }));
        get().credit(cashoutValue, `Cash out: ${betId}`);
      },

      totalPnl: () => {
        const { historyBets } = get();
        return historyBets.reduce((acc, b) => {
          if (b.status === 'won') return acc + b.potentialWin - b.stake;
          if (b.status === 'lost') return acc - b.stake;
          if (b.status === 'cashout') return acc + (b.cashoutValue ?? 0) - b.stake;
          return acc;
        }, 0);
      },

      winRate: () => {
        const { historyBets } = get();
        const settled = historyBets.filter((b) => b.status === 'won' || b.status === 'lost');
        if (!settled.length) return 0;
        return Math.round((settled.filter((b) => b.status === 'won').length / settled.length) * 100);
      },

      // ── MATCHES ────────────────────────────────────────────────────────────
      matches: [],
      setMatches: (matches) => set({ matches }),
      updateOdds: (update) =>
        set((s) => ({
          matches: s.matches.map((m) =>
            m.id === update.matchId ? { ...m, odds: { ...m.odds, [update.market]: update.newOdd } } : m
          ),
        })),
      updateMatch: (matchId, patch) =>
        set((s) => ({
          matches: s.matches.map((m) => (m.id === matchId ? { ...m, ...patch } : m)),
        })),
      liveMatches: () => get().matches.filter((m) => m.isLive),
      upcomingMatches: () => get().matches.filter((m) => !m.isLive && m.status === 'upcoming'),

      // ── WALLET ────────────────────────────────────────────────────────────
      balance: SETAZ_CONFIG.startingBalance,
      transactions: [],
      setazRate: SETAZ_CONFIG.rateUSD,
      updateRate: (rate) => set({ setazRate: rate }),

      addTransaction: (tx) => {
        const newTx: WalletTransaction = { ...tx, id: genId(), createdAt: new Date().toISOString() };
        set((s) => ({ transactions: [newTx, ...s.transactions] }));
      },

      debit: (amount, description) => {
        const newBal = get().balance - amount;
        get().addTransaction({ type: 'bet', amount: -amount, balanceAfter: newBal, description });
        set({ balance: newBal });
      },

      credit: (amount, description) => {
        const newBal = get().balance + amount;
        get().addTransaction({ type: 'win', amount, balanceAfter: newBal, description });
        set({ balance: newBal });
      },

      usdValue: () => get().balance * get().setazRate,

      // ── AUTH ──────────────────────────────────────────────────────────────
      user: null,
      token: null,
      isAuthenticated: false,
      setUser: (user, token) => set({ user, token, isAuthenticated: true }),
      logout: () => set({ user: null, token: null, isAuthenticated: false, picks: [], runningBets: [] }),
      updateUser: (patch) => set((s) => ({ user: s.user ? { ...s.user, ...patch } : null })),

      // ── UI ────────────────────────────────────────────────────────────────
      betslipVisible: false,
      setBetslipVisible: (v) => set({ betslipVisible: v }),
      goalBanner: null,
      showGoalBanner: (scorer, team, score, minute) =>
        set({ goalBanner: { visible: true, scorer, team, score, minute } }),
      hideGoalBanner: () => set({ goalBanner: null }),
      notifQueue: [],
      pushNotif: (type, title, body) => {
        const id = genId();
        set((s) => ({ notifQueue: [...s.notifQueue, { id, type, title, body }] }));
        setTimeout(() => get().popNotif(id), 4500);
      },
      popNotif: (id) => set((s) => ({ notifQueue: s.notifQueue.filter((n) => n.id !== id) })),
    }),
    {
      name: 'oddsetaz-store',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({
        balance: s.balance,
        transactions: s.transactions.slice(0, 100),
        historyBets: s.historyBets.slice(0, 200),
        user: s.user,
        token: s.token,
        isAuthenticated: s.isAuthenticated,
        setazRate: s.setazRate,
      }),
    }
  )
);
