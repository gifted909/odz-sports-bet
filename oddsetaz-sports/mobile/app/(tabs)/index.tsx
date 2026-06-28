import { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, RefreshControl, FlatList, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../../store/useBettingStore';
import { matchesApi } from '../../services/api';
import MatchCard from '../../components/MatchCard';
import BetslipSheet from '../../components/BetslipSheet';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import type { LeagueId, Match } from '../../constants/types';

const LEAGUES: { id: LeagueId | 'all'; label: string; flag: string }[] = [
  { id: 'all', label: 'All', flag: '🌍' },
  { id: 'pl', label: 'EPL', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  { id: 'ucl', label: 'UCL', flag: '⭐' },
  { id: 'll', label: 'La Liga', flag: '🇪🇸' },
  { id: 'bl', label: 'Bundesliga', flag: '🇩🇪' },
  { id: 'sa', label: 'Serie A', flag: '🇮🇹' },
  { id: 'l1', label: 'Ligue 1', flag: '🇫🇷' },
];

export default function MatchesScreen() {
  const { matches, picks, balance, setazRate, setMatches } = useStore();
  const [activeLeague, setActiveLeague] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [liveOnly, setLiveOnly] = useState(false);

  const filtered = useMemo(() => {
    return matches.filter((m) => {
      const leagueOk = activeLeague === 'all' || m.leagueId === activeLeague;
      const searchOk = !search || m.home.name.toLowerCase().includes(search.toLowerCase()) || m.away.name.toLowerCase().includes(search.toLowerCase());
      const liveOk = !liveOnly || m.isLive;
      return leagueOk && searchOk && liveOk;
    });
  }, [matches, activeLeague, search, liveOnly]);

  const grouped = useMemo(() => {
    const map: Record<string, { flag: string; name: string; matches: Match[] }> = {};
    filtered.forEach((m) => {
      if (!map[m.leagueId]) map[m.leagueId] = { flag: m.leagueFlag, name: m.leagueName, matches: [] };
      map[m.leagueId].matches.push(m);
    });
    return Object.values(map);
  }, [filtered]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await matchesApi.getAll();
      setMatches(res.data);
    } catch {
      /* use cached data */
    } finally {
      setRefreshing(false);
    }
  }, []);

  const liveCount = matches.filter((m) => m.isLive).length;

  return (
    <View style={styles.container}>
      {/* Wallet Quick View */}
      <View style={styles.walletBar}>
        <TouchableOpacity style={styles.walletPill} onPress={() => router.push('/(tabs)/wallet')}>
          <Text style={styles.walletIcon}>🪙</Text>
          <Text style={styles.walletBal}>{balance.toLocaleString()}</Text>
          <Text style={styles.walletSETAZ}>SETAZ</Text>
          <Text style={styles.walletUSD}>≈${(balance * setazRate).toFixed(2)}</Text>
        </TouchableOpacity>
        {liveCount > 0 && (
          <TouchableOpacity style={styles.livePill} onPress={() => setLiveOnly(!liveOnly)}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>{liveCount} LIVE</Text>
          </TouchableOpacity>
        )}
        {picks.length > 0 && (
          <TouchableOpacity style={styles.slipPill} onPress={() => router.push('/(tabs)/betslip')}>
            <Ionicons name="receipt-outline" size={14} color={Colors.gold} />
            <Text style={styles.slipText}>{picks.length} pick{picks.length > 1 ? 's' : ''}</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={16} color={Colors.muted} style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search team or league..."
            placeholderTextColor={Colors.muted}
            value={search}
            onChangeText={setSearch}
          />
          {!!search && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color={Colors.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* League Filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.leagueScroll} contentContainerStyle={styles.leagueRow}>
        {LEAGUES.map((l) => (
          <TouchableOpacity
            key={l.id}
            style={[styles.leagueTab, activeLeague === l.id && styles.leagueTabActive]}
            onPress={() => setActiveLeague(l.id)}
          >
            <Text style={styles.leagueFlag}>{l.flag}</Text>
            <Text style={[styles.leagueLabel, activeLeague === l.id && styles.leagueLabelActive]}>{l.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Match List */}
      <FlatList
        data={grouped}
        keyExtractor={(item) => item.name}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.gold} />}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={{ fontSize: 32 }}>⚽</Text>
            <Text style={styles.emptyText}>No matches found</Text>
          </View>
        }
        renderItem={({ item }) => (
          <View>
            <View style={styles.leagueHeader}>
              <Text style={styles.leagueHeaderFlag}>{item.flag}</Text>
              <Text style={styles.leagueHeaderName}>{item.name}</Text>
              <Text style={styles.leagueHeaderCount}>{item.matches.length}</Text>
            </View>
            {item.matches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                onPress={() => router.push({ pathname: '/match/[id]', params: { id: match.id } })}
              />
            ))}
          </View>
        )}
      />

      {/* Floating Betslip Button */}
      {picks.length > 0 && (
        <TouchableOpacity style={styles.floatBtn} onPress={() => router.push('/(tabs)/betslip')}>
          <Text style={styles.floatBtnText}>View Betslip ({picks.length})</Text>
          <Ionicons name="arrow-forward" size={16} color="#111" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  walletBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    backgroundColor: Colors.surface,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  walletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.card2,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flex: 1,
  },
  walletIcon: { fontSize: 14 },
  walletBal: { color: Colors.gold, fontWeight: '700', fontSize: 14 },
  walletSETAZ: { color: Colors.muted, fontSize: 11 },
  walletUSD: { color: Colors.muted, fontSize: 11, marginLeft: 2 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,68,68,0.15)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,68,68,0.3)',
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.live },
  liveText: { color: Colors.live, fontSize: 11, fontWeight: '700' },
  slipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(245,166,35,0.15)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(245,166,35,0.3)',
  },
  slipText: { color: Colors.gold, fontSize: 11, fontWeight: '700' },
  searchRow: { paddingHorizontal: Spacing.md, paddingVertical: 8, backgroundColor: Colors.surface },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card2,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: { flex: 1, color: Colors.text, fontSize: 13 },
  leagueScroll: { backgroundColor: Colors.surface, maxHeight: 48, borderBottomWidth: 1, borderBottomColor: Colors.border },
  leagueRow: { paddingHorizontal: Spacing.md, paddingVertical: 8, gap: 8 },
  leagueTab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: 'transparent',
  },
  leagueTabActive: { backgroundColor: Colors.card2, borderColor: Colors.borderLight },
  leagueFlag: { fontSize: 13 },
  leagueLabel: { color: Colors.muted, fontSize: 11, fontWeight: '500' },
  leagueLabelActive: { color: Colors.text },
  leagueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  leagueHeaderFlag: { fontSize: 14 },
  leagueHeaderName: { color: Colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, flex: 1 },
  leagueHeaderCount: { color: Colors.muted, fontSize: 11 },
  emptyState: { alignItems: 'center', paddingVertical: 48, gap: 12 },
  emptyText: { color: Colors.muted, fontSize: 14 },
  floatBtn: {
    position: 'absolute',
    bottom: 16,
    left: Spacing.lg,
    right: Spacing.lg,
    backgroundColor: Colors.gold,
    borderRadius: BorderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  floatBtnText: { color: '#111', fontWeight: '700', fontSize: 14 },
});
