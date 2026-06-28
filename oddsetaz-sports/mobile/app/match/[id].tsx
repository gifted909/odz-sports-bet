import { useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useStore } from '../../store/useBettingStore';
import { socketService } from '../../services/socket';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import type { MarketKey } from '../../constants/types';

const MARKET_GROUPS = [
  {
    label: '1X2 — Match Result',
    markets: [
      { key: 'h' as MarketKey, label: '1 — Home Win' },
      { key: 'd' as MarketKey, label: 'X — Draw' },
      { key: 'a' as MarketKey, label: '2 — Away Win' },
    ],
  },
  {
    label: 'Goals — Over / Under',
    markets: [
      { key: 'o25' as MarketKey, label: 'Over 2.5' },
      { key: 'u25' as MarketKey, label: 'Under 2.5' },
      { key: 'o35' as MarketKey, label: 'Over 3.5' },
      { key: 'u35' as MarketKey, label: 'Under 3.5' },
    ],
  },
  {
    label: 'Both Teams to Score',
    markets: [
      { key: 'bttsY' as MarketKey, label: 'BTTS — Yes' },
      { key: 'bttsN' as MarketKey, label: 'BTTS — No' },
    ],
  },
  {
    label: 'Asian Handicap',
    markets: [
      { key: 'ahH' as MarketKey, label: 'Home AH' },
      { key: 'ahA' as MarketKey, label: 'Away AH' },
    ],
  },
];

const EVENT_ICONS: Record<string, string> = {
  goal: '⚽', yellow: '🟨', red: '🟥', sub: '🔄', var: '📺', penalty: '🎯',
};

export default function MatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { matches, picks, addPick } = useStore();
  const match = matches.find((m) => m.id === id);

  useEffect(() => {
    if (id) {
      socketService.subscribeToMatch(id);
      return () => socketService.unsubscribeFromMatch(id);
    }
  }, [id]);

  if (!match) {
    return (
      <View style={styles.center}>
        <Text style={{ color: Colors.muted }}>Match not found</Text>
      </View>
    );
  }

  const isSelected = (mk: MarketKey) => picks.some((p) => p.matchId === match.id && p.marketKey === mk);

  const handlePick = (mk: MarketKey, label: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    addPick({
      matchId: match.id,
      matchName: `${match.home.name} v ${match.away.name}`,
      marketKey: mk,
      selection: label,
      odd: match.odds[mk],
      leagueName: match.leagueName,
    });
  };

  const homeWinning = match.score[0] > match.score[1];
  const awayWinning = match.score[1] > match.score[0];

  return (
    <>
      <Stack.Screen options={{ title: `${match.home.shortName ?? match.home.name} v ${match.away.shortName ?? match.away.name}` }} />
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 100 }}>

        {/* Score Header */}
        <View style={styles.scoreHeader}>
          <View style={styles.teamCol}>
            <TeamLogo team={match.home} size={52} />
            <Text style={[styles.teamName, homeWinning && styles.winningName]}>{match.home.name}</Text>
          </View>

          <View style={styles.scoreCol}>
            {match.isLive ? (
              <>
                <View style={styles.liveChip}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>{match.minute}'</Text>
                </View>
                <Text style={styles.score}>{match.score[0]} – {match.score[1]}</Text>
                <Text style={styles.leagueBadge}>{match.leagueFlag} {match.leagueName}</Text>
              </>
            ) : (
              <>
                <Text style={styles.vsText}>VS</Text>
                <Text style={styles.kickoffTime}>{match.startTime ?? 'TBD'}</Text>
                <Text style={styles.leagueBadge}>{match.leagueFlag} {match.leagueName}</Text>
              </>
            )}
          </View>

          <View style={styles.teamCol}>
            <TeamLogo team={match.away} size={52} />
            <Text style={[styles.teamName, awayWinning && styles.winningName]}>{match.away.name}</Text>
          </View>
        </View>

        {/* In-Play Stats */}
        {match.isLive && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Match Statistics</Text>
            {renderStat('Possession', match.stats.possession[0], match.stats.possession[1], '%')}
            {renderStat('Shots', match.stats.shots[0], match.stats.shots[1])}
            {renderStat('On Target', match.stats.shotsOnTarget[0], match.stats.shotsOnTarget[1])}
            {renderStat('Corners', match.stats.corners[0], match.stats.corners[1])}
            {renderStat('Fouls', match.stats.fouls[0], match.stats.fouls[1])}
            {renderStat('Yellow Cards', match.stats.yellowCards[0], match.stats.yellowCards[1])}
          </View>
        )}

        {/* Markets */}
        {MARKET_GROUPS.map((group) => (
          <View key={group.label} style={styles.section}>
            <Text style={styles.sectionTitle}>{group.label}</Text>
            <View style={styles.marketsGrid}>
              {group.markets.map(({ key, label }) => {
                const odd = match.odds[key];
                const selected = isSelected(key);
                return (
                  <TouchableOpacity
                    key={key}
                    style={[styles.marketBtn, selected && styles.marketBtnSelected]}
                    onPress={() => handlePick(key, label)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.marketLabel}>{label}</Text>
                    <Text style={[styles.marketOdd, selected && styles.marketOddSelected]}>
                      {odd?.toFixed(2) ?? '—'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}

        {/* Match Timeline */}
        {match.events.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Match Timeline</Text>
            {[...match.events].reverse().map((event) => (
              <View key={event.id} style={styles.eventRow}>
                <Text style={styles.eventMinute}>{event.minute}'</Text>
                <Text style={styles.eventIcon}>{EVENT_ICONS[event.type] ?? '•'}</Text>
                <View style={styles.eventInfo}>
                  <Text style={styles.eventPlayer}>{event.player}</Text>
                  <Text style={styles.eventTeam}>{event.team === 'home' ? match.home.name : match.away.name}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

      </ScrollView>

      {/* Floating Betslip CTA */}
      {picks.filter((p) => p.matchId === match.id).length > 0 && (
        <View style={styles.floatBar}>
          <TouchableOpacity style={styles.floatBtn} onPress={() => router.push('/(tabs)/betslip')}>
            <Ionicons name="receipt-outline" size={16} color="#111" />
            <Text style={styles.floatBtnText}>
              View Betslip ({picks.filter((p) => p.matchId === match.id).length} from this match)
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </>
  );
}

function renderStat(label: string, home: number, away: number, unit = '') {
  const total = home + away || 1;
  const homePct = (home / total) * 100;
  const awayPct = (away / total) * 100;
  return (
    <View style={styles.statRow} key={label}>
      <Text style={styles.statNum}>{home}{unit}</Text>
      <View style={styles.statBarWrap}>
        <View style={[styles.statBarH, { width: `${Math.min(50, homePct / 2)}%` }]} />
        <View style={styles.statCenter} />
        <View style={[styles.statBarA, { width: `${Math.min(50, awayPct / 2)}%` }]} />
      </View>
      <Text style={[styles.statNum, { textAlign: 'right' }]}>{away}{unit}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function TeamLogo({ team, size }: { team: any; size: number }) {
  const src = team.espnId ? { uri: `https://a.espncdn.com/i/teamlogos/soccer/500/${team.espnId}.png` } : null;
  if (!src) {
    const abbr = (team.shortName ?? team.name).slice(0, 3).toUpperCase();
    return (
      <View style={[styles.logoFallback, { width: size, height: size, borderRadius: size / 6, backgroundColor: team.color ?? '#445' }]}>
        <Text style={{ color: '#fff', fontSize: size / 3.5, fontWeight: '800' }}>{abbr}</Text>
      </View>
    );
  }
  return <Image source={src} style={{ width: size, height: size }} resizeMode="contain" />;
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  scoreHeader: {
    backgroundColor: Colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  teamCol: { flex: 1, alignItems: 'center', gap: 8 },
  scoreCol: { flex: 0.8, alignItems: 'center', gap: 6 },
  teamName: { color: Colors.muted, fontSize: 13, fontWeight: '500', textAlign: 'center' },
  winningName: { color: '#fff', fontWeight: '700' },
  liveChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(255,68,68,0.12)', borderRadius: BorderRadius.full,
    paddingHorizontal: 10, paddingVertical: 3,
  },
  liveDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.live },
  liveText: { color: Colors.live, fontSize: 11, fontWeight: '700' },
  score: { color: '#fff', fontSize: 36, fontWeight: '800', letterSpacing: 4 },
  vsText: { color: Colors.muted, fontSize: 22, fontWeight: '700' },
  kickoffTime: { color: Colors.gold, fontSize: 18, fontWeight: '700' },
  leagueBadge: { color: Colors.muted, fontSize: 11, textAlign: 'center' },
  logoFallback: { alignItems: 'center', justifyContent: 'center' },
  section: {
    margin: Spacing.md,
    marginBottom: 0,
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: Spacing.sm,
  },
  sectionTitle: { color: Colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  statNum: { minWidth: 32, color: Colors.text, fontWeight: '600', fontSize: 12 },
  statBarWrap: { flex: 1, flexDirection: 'row', height: 4, backgroundColor: Colors.border, borderRadius: 2, overflow: 'hidden' },
  statBarH: { height: '100%', backgroundColor: Colors.blue, position: 'absolute', right: '50%', maxWidth: '50%' },
  statCenter: { position: 'absolute', left: '50%', width: 1, height: '100%', backgroundColor: 'rgba(255,255,255,0.15)' },
  statBarA: { height: '100%', backgroundColor: Colors.red, position: 'absolute', left: '50%', maxWidth: '50%' },
  statLabel: { minWidth: 80, color: Colors.muted, fontSize: 11, textAlign: 'center' },
  marketsGrid: { gap: 6 },
  marketBtn: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.card2, borderRadius: BorderRadius.sm,
    paddingVertical: 12, paddingHorizontal: Spacing.md,
    borderWidth: 1, borderColor: Colors.border,
  },
  marketBtnSelected: { borderColor: Colors.green, backgroundColor: 'rgba(0,201,110,0.1)' },
  marketLabel: { color: Colors.text, fontSize: 13 },
  marketOdd: { color: Colors.gold, fontWeight: '700', fontSize: 15 },
  marketOddSelected: { color: Colors.green },
  eventRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  eventMinute: { color: Colors.gold, fontWeight: '700', fontSize: 12, minWidth: 30 },
  eventIcon: { fontSize: 16 },
  eventInfo: { flex: 1 },
  eventPlayer: { color: Colors.text, fontSize: 13, fontWeight: '500' },
  eventTeam: { color: Colors.muted, fontSize: 11 },
  floatBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: Colors.surface, padding: Spacing.md,
    borderTopWidth: 1, borderTopColor: Colors.border,
  },
  floatBtn: {
    backgroundColor: Colors.gold, borderRadius: BorderRadius.md,
    paddingVertical: 14, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 8,
  },
  floatBtnText: { color: '#111', fontWeight: '700', fontSize: 14 },
});
