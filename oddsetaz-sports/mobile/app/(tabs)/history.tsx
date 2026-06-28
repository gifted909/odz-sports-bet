import { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useStore } from '../../store/useBettingStore';
import { betsApi } from '../../services/api';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import type { Bet, BetStatus } from '../../constants/types';

type Filter = 'all' | 'pending' | 'won' | 'lost' | 'cashout';

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  pending: { label: 'Live', color: Colors.blue, icon: 'time-outline' },
  won: { label: 'Won', color: Colors.green, icon: 'checkmark-circle' },
  lost: { label: 'Lost', color: Colors.red, icon: 'close-circle' },
  cashout: { label: 'Cashed Out', color: Colors.gold, icon: 'cash-outline' },
  void: { label: 'Void', color: Colors.muted, icon: 'remove-circle-outline' },
};

export default function HistoryScreen() {
  const { historyBets, runningBets, cashOutBet, totalPnl, winRate, pushNotif } = useStore();
  const [filter, setFilter] = useState<Filter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const [cashingOut, setCashingOut] = useState<string | null>(null);

  const pnl = totalPnl();
  const wr = winRate();

  const displayed = filter === 'all' ? historyBets : historyBets.filter((b) => b.status === filter);
  const pendingCount = historyBets.filter((b) => b.status === 'pending').length;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  }, []);

  const handleCashOut = async (bet: Bet) => {
    const cashoutValue = Math.round(bet.potentialWin * 0.72);
    Alert.alert(
      'Cash Out',
      `Cash out this bet now for ${cashoutValue.toLocaleString()} SETAZ?\n\nPotential win was ${bet.potentialWin.toLocaleString()} SETAZ`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Cash Out',
          style: 'destructive',
          onPress: async () => {
            try {
              setCashingOut(bet.id);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              await betsApi.cashOut(bet.id, cashoutValue);
              cashOutBet(bet.id, cashoutValue);
              pushNotif('success', '💰 Cashed Out!', `+${cashoutValue.toLocaleString()} SETAZ returned`);
            } catch {
              cashOutBet(bet.id, cashoutValue);
              pushNotif('success', '💰 Cashed Out!', `+${cashoutValue.toLocaleString()} SETAZ`);
            } finally {
              setCashingOut(null);
            }
          },
        },
      ]
    );
  };

  const FILTERS: { id: Filter; label: string; count?: number }[] = [
    { id: 'all', label: 'All', count: historyBets.length },
    { id: 'pending', label: 'Live', count: pendingCount },
    { id: 'won', label: 'Won' },
    { id: 'lost', label: 'Lost' },
    { id: 'cashout', label: 'Cashed Out' },
  ];

  return (
    <View style={styles.container}>
      {/* P&L Banner */}
      <View style={styles.pnlBanner}>
        <View style={styles.pnlStat}>
          <Text style={styles.pnlLabel}>Total P&L</Text>
          <Text style={[styles.pnlValue, { color: pnl >= 0 ? Colors.green : Colors.red }]}>
            {pnl >= 0 ? '+' : ''}{Math.round(pnl).toLocaleString()} SETAZ
          </Text>
        </View>
        <View style={styles.pnlDivider} />
        <View style={styles.pnlStat}>
          <Text style={styles.pnlLabel}>Win Rate</Text>
          <Text style={styles.pnlValue}>{wr}%</Text>
        </View>
        <View style={styles.pnlDivider} />
        <View style={styles.pnlStat}>
          <Text style={styles.pnlLabel}>Total Bets</Text>
          <Text style={styles.pnlValue}>{historyBets.length}</Text>
        </View>
        <View style={styles.pnlDivider} />
        <View style={styles.pnlStat}>
          <Text style={styles.pnlLabel}>Live</Text>
          <Text style={[styles.pnlValue, { color: Colors.blue }]}>{pendingCount}</Text>
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.id}
            style={[styles.filterTab, filter === f.id && styles.filterTabActive]}
            onPress={() => setFilter(f.id)}
          >
            <Text style={[styles.filterLabel, filter === f.id && styles.filterLabelActive]}>
              {f.label}{f.count !== undefined ? ` (${f.count})` : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Bet List */}
      <FlatList
        data={displayed}
        keyExtractor={(b) => b.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.gold} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={{ fontSize: 32 }}>📋</Text>
            <Text style={styles.emptyText}>No bets here yet</Text>
          </View>
        }
        renderItem={({ item: bet }) => {
          const cfg = STATUS_CONFIG[bet.status] ?? STATUS_CONFIG.pending;
          const isLive = bet.status === 'pending';
          const cashoutVal = Math.round(bet.potentialWin * 0.72);

          return (
            <View style={[styles.betCard, isLive && styles.betCardLive]}>
              {/* Header */}
              <View style={styles.betHeader}>
                <Text style={styles.betId}>{bet.id}</Text>
                <View style={[styles.statusChip, { backgroundColor: cfg.color + '20', borderColor: cfg.color + '40' }]}>
                  <Ionicons name={cfg.icon} size={12} color={cfg.color} />
                  <Text style={[styles.statusLabel, { color: cfg.color }]}>{cfg.label}</Text>
                  {isLive && <View style={styles.liveDot} />}
                </View>
              </View>

              {/* Mode */}
              <Text style={styles.betMode}>{bet.mode === 'acca' ? `Accumulator (${bet.picks.length} picks)` : 'Single'}</Text>

              {/* Picks */}
              <View style={styles.picksBlock}>
                {bet.picks.map((pick, i) => (
                  <View key={i} style={styles.pickRow}>
                    <Text style={styles.pickMatch} numberOfLines={1}>{pick.matchName}</Text>
                    <View style={styles.pickRight}>
                      <Text style={styles.pickSel}>{pick.selection}</Text>
                      <Text style={styles.pickOdd}>{pick.odd.toFixed(2)}</Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Amounts */}
              <View style={styles.amountRow}>
                <View>
                  <Text style={styles.amountLabel}>Staked</Text>
                  <Text style={styles.amountVal}>{bet.stake.toLocaleString()} SETAZ</Text>
                </View>
                <View style={styles.totalOddsBlock}>
                  <Text style={styles.amountLabel}>Total Odds</Text>
                  <Text style={[styles.amountVal, { color: Colors.gold }]}>{bet.totalOdds.toFixed(2)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.amountLabel}>{bet.status === 'won' ? 'Won' : bet.status === 'cashout' ? 'Cashout' : 'Potential'}</Text>
                  <Text style={[
                    styles.amountVal,
                    { color: bet.status === 'won' ? Colors.green : bet.status === 'lost' ? Colors.red : bet.status === 'cashout' ? Colors.gold : Colors.text },
                  ]}>
                    {bet.status === 'cashout' ? (bet.cashoutValue ?? 0).toLocaleString() : bet.potentialWin.toLocaleString()} SETAZ
                  </Text>
                </View>
              </View>

              {/* Cash Out Button (live bets only) */}
              {isLive && (
                <TouchableOpacity
                  style={styles.cashoutBtn}
                  onPress={() => handleCashOut(bet)}
                  disabled={cashingOut === bet.id}
                >
                  <Ionicons name="cash-outline" size={14} color="#111" />
                  <Text style={styles.cashoutBtnText}>
                    {cashingOut === bet.id ? 'Processing...' : `Cash Out — ${cashoutVal.toLocaleString()} SETAZ`}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  pnlBanner: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: 0,
  },
  pnlStat: { flex: 1, alignItems: 'center' },
  pnlLabel: { color: Colors.muted, fontSize: 10, marginBottom: 4 },
  pnlValue: { color: Colors.text, fontWeight: '700', fontSize: 14 },
  pnlDivider: { width: 1, height: 30, backgroundColor: Colors.border, alignSelf: 'center' },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  filterTab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  filterTabActive: { borderBottomColor: Colors.gold },
  filterLabel: { color: Colors.muted, fontSize: 10, fontWeight: '600' },
  filterLabelActive: { color: Colors.gold },
  empty: { padding: 48, alignItems: 'center', gap: 10 },
  emptyText: { color: Colors.muted, fontSize: 14 },
  betCard: {
    margin: Spacing.md,
    marginBottom: 0,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: Spacing.sm,
  },
  betCardLive: { borderColor: 'rgba(44,138,240,0.3)', backgroundColor: Colors.card2 },
  betHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  betId: { color: Colors.muted, fontSize: 10, fontFamily: 'monospace' },
  statusChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: BorderRadius.full, borderWidth: 1,
  },
  statusLabel: { fontSize: 10, fontWeight: '700' },
  liveDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.live, marginLeft: 2 },
  betMode: { color: Colors.muted, fontSize: 11, marginBottom: 8 },
  picksBlock: { marginBottom: 10 },
  pickRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: Colors.border },
  pickMatch: { color: Colors.muted, fontSize: 11, flex: 1 },
  pickRight: { alignItems: 'flex-end', gap: 2 },
  pickSel: { color: Colors.text, fontSize: 12, fontWeight: '500' },
  pickOdd: { color: Colors.gold, fontSize: 12, fontWeight: '700' },
  amountRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: 8 },
  amountLabel: { color: Colors.muted, fontSize: 10, marginBottom: 2 },
  amountVal: { color: Colors.text, fontWeight: '700', fontSize: 13 },
  totalOddsBlock: { alignItems: 'center' },
  cashoutBtn: {
    marginTop: 10,
    backgroundColor: Colors.gold,
    borderRadius: BorderRadius.md,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  cashoutBtnText: { color: '#111', fontWeight: '700', fontSize: 13 },
});
