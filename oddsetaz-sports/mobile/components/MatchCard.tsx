import { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Animated } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useStore } from '../store/useBettingStore';
import { Colors, BorderRadius, Spacing } from '../constants/theme';
import type { Match, MarketKey } from '../constants/types';

// ESPN team logo CDN
const espnLogo = (espnId?: number) =>
  espnId ? { uri: `https://a.espncdn.com/i/teamlogos/soccer/500/${espnId}.png` } : null;

interface Props {
  match: Match;
  onPress?: () => void;
  compact?: boolean;
}

const MARKET_LABELS: Partial<Record<MarketKey, string>> = {
  h: '1', d: 'X', a: '2',
};

export default function MatchCard({ match, onPress, compact }: Props) {
  const { picks, addPick, setazRate } = useStore();
  const [oddsFlash, setOddsFlash] = useState<Record<string, 'up' | 'down' | null>>({});
  const prevOdds = useRef<Partial<Record<MarketKey, number>>>({});
  const flashAnims = useRef<Record<string, Animated.Value>>({
    h: new Animated.Value(0),
    d: new Animated.Value(0),
    a: new Animated.Value(0),
  });

  // Detect odds changes and flash
  useEffect(() => {
    const markets: MarketKey[] = ['h', 'd', 'a'];
    markets.forEach((mk) => {
      const prev = prevOdds.current[mk];
      const curr = match.odds[mk];
      if (prev !== undefined && prev !== curr) {
        const dir = curr > prev ? 'up' : 'down';
        setOddsFlash((f) => ({ ...f, [mk]: dir }));
        Animated.sequence([
          Animated.timing(flashAnims.current[mk], { toValue: 1, duration: 200, useNativeDriver: false }),
          Animated.timing(flashAnims.current[mk], { toValue: 0, duration: 600, useNativeDriver: false }),
        ]).start(() => setOddsFlash((f) => ({ ...f, [mk]: null })));
      }
      prevOdds.current[mk] = curr;
    });
  }, [match.odds.h, match.odds.d, match.odds.a]);

  const isPickSelected = (mk: MarketKey) => picks.some((p) => p.matchId === match.id && p.marketKey === mk);

  const handlePick = (mk: MarketKey, odd: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const selectionMap: Partial<Record<MarketKey, string>> = {
      h: `${match.home.name} Win`,
      d: 'Draw',
      a: `${match.away.name} Win`,
      o25: 'Over 2.5 Goals',
      u25: 'Under 2.5 Goals',
      bttsY: 'BTTS - Yes',
      bttsN: 'BTTS - No',
    };
    addPick({
      matchId: match.id,
      matchName: `${match.home.name} v ${match.away.name}`,
      marketKey: mk,
      selection: selectionMap[mk] ?? mk,
      odd,
      leagueName: match.leagueName,
    });
  };

  const homeWinning = match.score[0] > match.score[1];
  const awayWinning = match.score[1] > match.score[0];

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
      {/* Header row */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {match.isLive ? (
            <View style={styles.liveChip}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>{match.minute}'</Text>
            </View>
          ) : (
            <Text style={styles.timeText}>{match.startTime ?? 'TBD'}</Text>
          )}
        </View>
        <Text style={styles.leagueName}>{match.leagueFlag} {match.leagueName}</Text>
      </View>

      {/* Teams & Score */}
      <View style={styles.teamsRow}>
        <View style={styles.teamBlock}>
          <TeamLogo team={match.home} />
          <Text style={[styles.teamName, homeWinning && styles.teamNameWinning]} numberOfLines={1}>
            {match.home.name}
          </Text>
        </View>
        <View style={styles.scoreBlock}>
          {match.isLive ? (
            <>
              <Text style={[styles.scoreNum, homeWinning && styles.scoreWinning]}>{match.score[0]}</Text>
              <Text style={styles.scoreSep}>-</Text>
              <Text style={[styles.scoreNum, awayWinning && styles.scoreWinning]}>{match.score[1]}</Text>
            </>
          ) : (
            <Text style={styles.vsText}>VS</Text>
          )}
        </View>
        <View style={[styles.teamBlock, styles.teamBlockRight]}>
          <TeamLogo team={match.away} />
          <Text style={[styles.teamName, styles.teamNameRight, awayWinning && styles.teamNameWinning]} numberOfLines={1}>
            {match.away.name}
          </Text>
        </View>
      </View>

      {/* 1X2 Odds */}
      <View style={styles.oddsRow}>
        {(['h', 'd', 'a'] as MarketKey[]).map((mk) => {
          const odd = match.odds[mk];
          const selected = isPickSelected(mk);
          const flash = oddsFlash[mk];
          const bgColor = flashAnims.current[mk].interpolate({
            inputRange: [0, 1],
            outputRange: ['transparent', flash === 'up' ? 'rgba(0,201,110,0.25)' : 'rgba(232,70,70,0.25)'],
          });
          return (
            <TouchableOpacity
              key={mk}
              style={[styles.oddBtn, selected && styles.oddBtnSelected]}
              onPress={() => handlePick(mk, odd)}
              activeOpacity={0.7}
            >
              <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: bgColor, borderRadius: BorderRadius.sm }]} />
              <Text style={styles.oddLabel}>{MARKET_LABELS[mk]}</Text>
              <Text style={[
                styles.oddValue,
                selected && styles.oddValueSelected,
                flash === 'up' && styles.oddUp,
                flash === 'down' && styles.oddDown,
              ]}>
                {odd.toFixed(2)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* More markets hint */}
      <TouchableOpacity style={styles.moreMarketsRow} onPress={onPress}>
        <Text style={styles.moreMarketsText}>+12 more markets</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

function TeamLogo({ team }: { team: Match['home'] }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = espnLogo(team.espnId);

  if (!src || imgFailed) {
    const abbr = team.shortName?.slice(0, 3).toUpperCase() ?? team.name.slice(0, 3).toUpperCase();
    return (
      <View style={[styles.logoFallback, { backgroundColor: team.color }]}>
        <Text style={styles.logoFallbackText}>{abbr}</Text>
      </View>
    );
  }

  return (
    <Image
      source={src}
      style={styles.logo}
      resizeMode="contain"
      onError={() => setImgFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,68,68,0.12)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 8, paddingVertical: 3,
    borderWidth: 1, borderColor: 'rgba(255,68,68,0.25)',
  },
  liveDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.live },
  liveText: { color: Colors.live, fontSize: 11, fontWeight: '700' },
  timeText: { color: Colors.muted, fontSize: 11 },
  leagueName: { color: Colors.muted, fontSize: 10, fontWeight: '500' },
  teamsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  teamBlock: { flex: 1, alignItems: 'center', gap: 6 },
  teamBlockRight: { alignItems: 'center' },
  logo: { width: 32, height: 32 },
  logoFallback: { width: 32, height: 32, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  logoFallbackText: { color: '#fff', fontSize: 9, fontWeight: '800' },
  teamName: { color: Colors.muted, fontSize: 12, fontWeight: '500', textAlign: 'center' },
  teamNameRight: { textAlign: 'center' },
  teamNameWinning: { color: Colors.text, fontWeight: '700' },
  scoreBlock: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
  scoreNum: { color: Colors.muted, fontSize: 22, fontWeight: '800', minWidth: 20, textAlign: 'center' },
  scoreWinning: { color: '#fff' },
  scoreSep: { color: Colors.muted, fontSize: 18 },
  vsText: { color: Colors.muted, fontSize: 14, fontWeight: '500' },
  oddsRow: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  oddBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: BorderRadius.sm,
    borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.card2,
    overflow: 'hidden', position: 'relative',
  },
  oddBtnSelected: { borderColor: Colors.green, backgroundColor: 'rgba(0,201,110,0.1)' },
  oddLabel: { color: Colors.muted, fontSize: 9, marginBottom: 2 },
  oddValue: { color: Colors.text, fontSize: 14, fontWeight: '700' },
  oddValueSelected: { color: Colors.green },
  oddUp: { color: Colors.green },
  oddDown: { color: Colors.red },
  moreMarketsRow: { alignItems: 'flex-end' },
  moreMarketsText: { color: Colors.blue, fontSize: 10 },
});
