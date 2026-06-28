import { useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { socketService } from '../services/socket';
import { useStore } from '../store/useBettingStore';

/**
 * Manages Socket.io lifecycle with the app's foreground/background state.
 * Call once in the root layout — not in individual screens.
 */
export function useSocketLifecycle() {
  const { token } = useStore();
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    socketService.connect(token ?? undefined);

    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextState === 'active') {
        // App came to foreground — reconnect if needed
        if (!socketService.isConnected()) {
          socketService.connect(token ?? undefined);
        }
      } else if (nextState === 'background') {
        // Optionally disconnect when fully backgrounded to save battery
        // socketService.disconnect();
      }
      appState.current = nextState;
    });

    return () => {
      sub.remove();
      socketService.disconnect();
    };
  }, [token]);
}

/**
 * Subscribe to a specific match room when a screen mounts.
 */
export function useMatchSubscription(matchId: string | undefined) {
  useEffect(() => {
    if (!matchId) return;
    socketService.subscribeToMatch(matchId);
    return () => socketService.unsubscribeFromMatch(matchId);
  }, [matchId]);
}

/**
 * Returns the live match by ID, auto-updating on socket events.
 */
export function useLiveMatch(matchId: string | undefined) {
  const { matches } = useStore();
  useMatchSubscription(matchId);
  return matches.find((m) => m.id === matchId) ?? null;
}
