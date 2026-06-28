import { io, Socket } from 'socket.io-client';
import { useStore } from '../store/useBettingStore';
import type { OddsUpdate, MatchEventUpdate, BetSettlement, Match } from '../constants/types';

const WS_URL = process.env.EXPO_PUBLIC_WS_URL ?? 'ws://localhost:4000';

class SocketService {
  private socket: Socket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;

  connect(token?: string) {
    if (this.socket?.connected) return;

    this.socket = io(WS_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionDelay: 2000,
      reconnectionAttempts: 10,
    });

    this.socket.on('connect', () => {
      console.log('[Socket] Connected:', this.socket?.id);
      this.startPing();
    });

    this.socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
      this.stopPing();
    });

    this.socket.on('connect_error', (err) => {
      console.warn('[Socket] Error:', err.message);
    });

    // ── Match List (initial load) ────────────────────────────────────────────
    this.socket.on('matches:init', (matches: Match[]) => {
      useStore.getState().setMatches(matches);
    });

    // ── Live Odds Changes ────────────────────────────────────────────────────
    this.socket.on('odds:update', (updates: OddsUpdate[]) => {
      const { updateOdds, picks, addPick } = useStore.getState();
      updates.forEach((u) => {
        updateOdds(u);
        // Update odds in betslip if pick is affected
        const affectedPick = picks.find((p) => p.matchId === u.matchId && p.marketKey === u.market);
        if (affectedPick) {
          addPick({ ...affectedPick, odd: u.newOdd });
        }
      });
    });

    // ── Match Events (goals, cards, etc.) ───────────────────────────────────
    this.socket.on('match:event', (data: MatchEventUpdate) => {
      const { updateMatch, showGoalBanner, pushNotif, runningBets } = useStore.getState();

      updateMatch(data.matchId, {
        score: data.newScore,
        odds: { ...data.updatedOdds } as any,
        events: (useStore.getState().matches.find((m) => m.id === data.matchId)?.events ?? []).concat(data.event),
        minute: data.event.minute,
      });

      if (data.event.type === 'goal') {
        const match = useStore.getState().matches.find((m) => m.id === data.matchId);
        showGoalBanner(
          data.event.player,
          data.event.team === 'home' ? match?.home.name ?? '' : match?.away.name ?? '',
          `${data.newScore[0]} - ${data.newScore[1]}`,
          data.event.minute
        );

        // Check if user has an active bet on this match
        const hasBet = runningBets.some((b) => b.picks.some((p) => p.matchId === data.matchId));
        if (hasBet) {
          pushNotif('info', '⚽ Goal! Bet in play', `${data.event.player} scores! ${data.newScore[0]}-${data.newScore[1]}`);
        }
      }
    });

    // ── Match Minute Ticker ───────────────────────────────────────────────────
    this.socket.on('match:minute', ({ matchId, minute }: { matchId: string; minute: number }) => {
      useStore.getState().updateMatch(matchId, { minute });
    });

    // ── Match Finished ────────────────────────────────────────────────────────
    this.socket.on('match:finished', ({ matchId }: { matchId: string }) => {
      useStore.getState().updateMatch(matchId, { isLive: false, status: 'finished' });
      const m = useStore.getState().matches.find((x) => x.id === matchId);
      if (m) {
        useStore.getState().pushNotif('info', '⏱ Full Time', `${m.home.name} ${m.score[0]}–${m.score[1]} ${m.away.name}`);
      }
    });

    // ── Bet Settlement ────────────────────────────────────────────────────────
    this.socket.on('bet:settled', (settlement: BetSettlement) => {
      const { settleBet, pushNotif } = useStore.getState();
      settleBet(settlement.betId, settlement.status, settlement.winAmount);
      if (settlement.status === 'won') {
        pushNotif('success', '🎉 Bet Won!', `+${settlement.winAmount?.toLocaleString()} SETAZ credited!`);
      } else if (settlement.status === 'lost') {
        pushNotif('info', 'Bet Settled', `Bet ${settlement.betId} lost.`);
      }
    });

    // ── SETAZ Rate Update ─────────────────────────────────────────────────────
    this.socket.on('setaz:rate', ({ rate }: { rate: number }) => {
      useStore.getState().updateRate(rate);
    });
  }

  private startPing() {
    this.pingInterval = setInterval(() => {
      this.socket?.emit('ping');
    }, 25000);
  }

  private stopPing() {
    if (this.pingInterval) clearInterval(this.pingInterval);
  }

  placeBetOnServer(betId: string) {
    this.socket?.emit('bet:placed', { betId });
  }

  cashOutOnServer(betId: string) {
    this.socket?.emit('bet:cashout', { betId });
  }

  subscribeToMatch(matchId: string) {
    this.socket?.emit('match:subscribe', { matchId });
  }

  unsubscribeFromMatch(matchId: string) {
    this.socket?.emit('match:unsubscribe', { matchId });
  }

  disconnect() {
    this.stopPing();
    this.socket?.disconnect();
    this.socket = null;
  }

  isConnected() {
    return this.socket?.connected ?? false;
  }
}

export const socketService = new SocketService();
