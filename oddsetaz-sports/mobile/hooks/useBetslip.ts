import { useCallback } from 'react';
import * as Haptics from 'expo-haptics';
import { useStore } from '../store/useBettingStore';
import type { MarketKey } from '../constants/types';
import { SETAZ_CONFIG } from '../constants/affiliates';

/**
 * Exposes betslip helpers with haptic feedback baked in.
 */
export function useBetslip(matchId: string, matchName: string, leagueName: string) {
  const { picks, addPick, removePick } = useStore();

  const isSelected = useCallback(
    (mk: MarketKey) => picks.some((p) => p.matchId === matchId && p.marketKey === mk),
    [picks, matchId]
  );

  const togglePick = useCallback(
    (mk: MarketKey, selection: string, odd: number) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (isSelected(mk)) {
        removePick(matchId, mk);
      } else {
        addPick({ matchId, matchName, marketKey: mk, selection, odd, leagueName });
      }
    },
    [matchId, matchName, leagueName, isSelected, addPick, removePick]
  );

  const picksForMatch = picks.filter((p) => p.matchId === matchId);

  return { isSelected, togglePick, picksForMatch };
}

/**
 * Validates stake amount.
 */
export function validateStake(stake: number, balance: number): string | null {
  if (isNaN(stake) || stake <= 0) return 'Please enter a valid stake amount.';
  if (stake < SETAZ_CONFIG.minBet) return `Minimum bet is ${SETAZ_CONFIG.minBet} SETAZ.`;
  if (stake > SETAZ_CONFIG.maxBet) return `Maximum bet is ${SETAZ_CONFIG.maxBet.toLocaleString()} SETAZ.`;
  if (stake > balance) return 'Insufficient SETAZ balance. Top up your wallet.';
  return null;
}

/**
 * Returns cash out value for a pending bet (72% of potential win).
 */
export function getCashoutValue(potentialWin: number, minutesElapsed?: number): number {
  // Reduce cashout value the closer to match end
  const factor = minutesElapsed ? Math.max(0.55, 0.80 - (minutesElapsed / 90) * 0.15) : 0.72;
  return Math.round(potentialWin * factor);
}

/**
 * Formats odds display (e.g. 2.10 → "2.10")
 */
export function formatOdd(odd: number): string {
  return odd.toFixed(2);
}

/**
 * Maps market key to a human-readable label.
 */
export function marketLabel(mk: MarketKey, home: string, away: string): string {
  const MAP: Record<MarketKey, string> = {
    h: `${home} Win`, d: 'Draw', a: `${away} Win`,
    o25: 'Over 2.5 Goals', u25: 'Under 2.5 Goals',
    o35: 'Over 3.5 Goals', u35: 'Under 3.5 Goals',
    bttsY: 'BTTS — Yes', bttsN: 'BTTS — No',
    ahH: `${home} AH`, ahA: `${away} AH`,
  };
  return MAP[mk] ?? mk;
}
