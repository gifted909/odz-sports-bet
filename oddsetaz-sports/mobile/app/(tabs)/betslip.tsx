import { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, Alert, Linking,
} from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useStore } from '../../store/useBettingStore';
import { betsApi } from '../../services/api';
import { socketService } from '../../services/socket';
import { AFFILIATES, SETAZ_CONFIG } from '../../constants/affiliates';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';
import type { BookId } from '../../constants/types';

type SlipMode = 'single' | 'acca';

export default function BetslipScreen() {
  const { picks, stake, setStake, mode, setMode, removePick, clearSlip, totalOdds, potentialWin,
    balance, debit, placeBet, selectedBook, setBook, pushNotif, setazRate } = useStore();
  const [loading, setLoading] = useState(false);
  const [stakeStr, setStakeStr] = useState(String(stake));

  const effectiveOdds = mode === 'acca' ? picks.reduce((a, p) => a * p.odd, 1) : (picks[0]?.odd ?? 1);
  const effectiveWin = Math.round(Number(stakeStr || 0) * effectiveOdds);
  const stakeNum = Number(stakeStr) || 0;

  const QUICK_STAKES = [500, 1000, 2500, 5000, 10000];

  const handlePlaceBet = async () => {
    if (!picks.length) return;
    if (stakeNum < SETAZ_CONFIG.minBet) {
      Alert.alert('Min Bet', `Minimum bet is ${SETAZ_CONFIG.minBet} SETAZ`);
      return;
    }
    if (stakeNum > balance) {
      Alert.alert('Insufficient Balance', 'You do not have enough SETAZ. Visit the Wallet to top up.');
      return;
    }
    try {
      setLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Call backend
      const res = await betsApi.place({
        picks: picks.map((p) => ({ matchId: p.matchId, marketKey: p.marketKey, odd: p.odd })),
        stake: stakeNum,
        mode,
        book: selectedBook,
      });

      const newBet = placeBet({
        picks,
        stake: stakeNum,
        potentialWin: effectiveWin,
        totalOdds: effectiveOdds,
        mode,
        status: 'pending',
        book: selectedBook as BookId,
        userId: '',
      });

      debit(stakeNum, `Bet placed: ${newBet.id}`);
      socketService.placeBetOnServer(newBet.id);

      clearSlip();
      setStakeStr('500');
      pushNotif('success', '🎉 Bet Placed!', `${newBet.id} — ${picks.length} pick(s) @ ${effectiveOdds.toFixed(2)}`);
      router.push('/(tabs)/history');
    } catch (err: any) {
      // If backend offline, use local state
      const newBet = placeBet({
        picks,
        stake: stakeNum,
        potentialWin: effectiveWin,
        totalOdds: effectiveOdds,
        mode,
        status: 'pending',
        book: selectedBook as BookId,
        userId: 'local',
      });
      debit(stakeNum, `Bet placed: ${newBet.id}`);
      clearSlip();
      setStakeStr('500');
      pushNotif('success', '🎉 Bet Placed!', `${newBet.id} — ${effectiveOdds.toFixed(2)} odds`);
      router.push('/(tabs)/history');
    } finally {
      setLoading(false);
    }
  };

  const openAffiliate = (bookId: string) => {
    const affiliate = AFFILIATES.find((a) => a.id === bookId);
    if (affiliate) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      Linking.openURL(affiliate.url);
    }
  };

  return (
    <View style={styles.container}>
      {/* Mode Selector */}
      <View style={styles.modeTabs}>
        {(['single', 'acca'] as SlipMode[]).map((m) => (
          <TouchableOpacity key={m} style={[styles.modeTab, mode === m && styles.modeTabActive]} onPress={() => setMode(m)}>
            <Text style={[styles.modeLabel, mode === m && styles.modeLabelActive]}>
              {m === 'single' ? 'Singles' : `Accumulator ${picks.length > 1 ? `(${picks.length})` : ''}`}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        {/* Picks */}
        {picks.length === 0 ? (
          <View style={styles.emptySlip}>
            <Text style={{ fontSize: 32, marginBottom: 8 }}>🎯</Text>
            <Text style={styles.emptyTitle}>Betslip is empty</Text>
            <Text style={styles.emptySubtitle}>Go to Matches and tap any odds to add picks</Text>
            <TouchableOpacity style={styles.browseBtn} onPress={() => router.push('/(tabs)')}>
              <Text style={styles.browseBtnText}>Browse Matches</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <View style={styles.picksSection}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{picks.length} Selection{picks.length > 1 ? 's' : ''}</Text>
                <TouchableOpacity onPress={clearSlip}>
                  <Text style={styles.clearBtn}>Clear all</Text>
                </TouchableOpacity>
              </View>

              {picks.map((pick, i) => (
                <View key={`${pick.matchId}-${pick.marketKey}`} style={styles.pickCard}>
                  <View style={styles.pickInfo}>
                    <Text style={styles.pickLeague}>{pick.leagueName}</Text>
                    <Text style={styles.pickMatch}>{pick.matchName}</Text>
                    <Text style={styles.pickSel}>{pick.selection}</Text>
                  </View>
                  <View style={styles.pickRight}>
                    <Text style={styles.pickOdd}>{pick.odd.toFixed(2)}</Text>
                    <TouchableOpacity onPress={() => removePick(pick.matchId, pick.marketKey)} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                      <Ionicons name="close-circle" size={18} color={Colors.muted} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {mode === 'acca' && picks.length > 1 && (
                <View style={styles.accaTotal}>
                  <Text style={styles.accaTotalLabel}>Combined Odds</Text>
                  <Text style={styles.accaTotalOdd}>{effectiveOdds.toFixed(2)}</Text>
                </View>
              )}
            </View>

            {/* Stake Section */}
            <View style={styles.stakeSection}>
              <Text style={styles.stakeLabel}>Stake (SETAZ)</Text>
              <View style={styles.quickStakes}>
                {QUICK_STAKES.map((qs) => (
                  <TouchableOpacity key={qs} style={styles.qsBtn} onPress={() => { setStakeStr(String(qs)); setStake(qs); }}>
                    <Text style={styles.qsBtnText}>{qs >= 1000 ? `${qs / 1000}K` : qs}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={styles.stakeInputRow}>
                <TextInput
                  style={styles.stakeInput}
                  keyboardType="numeric"
                  value={stakeStr}
                  onChangeText={(t) => { setStakeStr(t); setStake(Number(t) || 0); }}
                  placeholder="Min 100"
                  placeholderTextColor={Colors.muted}
                />
                <Text style={styles.stakeUSD}>≈ ${(stakeNum * setazRate).toFixed(2)}</Text>
              </View>

              {/* Payout Info */}
              <View style={styles.payoutCard}>
                {(mode === 'single' ? picks : [picks[0]]).map((pick) => (
                  <View key={pick.matchId + pick.marketKey}>
                    <View style={styles.payoutRow}>
                      <Text style={styles.payoutLabel}>Stake</Text>
                      <Text style={styles.payoutVal}>{stakeNum.toLocaleString()} SETAZ</Text>
                    </View>
                    <View style={styles.payoutRow}>
                      <Text style={styles.payoutLabel}>Odds</Text>
                      <Text style={[styles.payoutVal, { color: Colors.gold }]}>{effectiveOdds.toFixed(2)}</Text>
                    </View>
                    <View style={styles.payoutRow}>
                      <Text style={styles.payoutLabel}>Potential Win</Text>
                      <Text style={[styles.payoutVal, { color: Colors.green }]}>{effectiveWin.toLocaleString()} SETAZ</Text>
                    </View>
                    <View style={styles.payoutRow}>
                      <Text style={styles.payoutLabel}>≈ USD</Text>
                      <Text style={[styles.payoutVal, { color: Colors.muted, fontSize: 12 }]}>${(effectiveWin * setazRate).toFixed(2)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* Bookmaker Selector */}
            <View style={styles.bookSection}>
              <Text style={styles.stakeLabel}>Stake via:</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bookRow}>
                {/* ODDSETAZ Platform */}
                <TouchableOpacity
                  style={[styles.bookChip, styles.bookChipPlatform, selectedBook === 'oddsetaz' && styles.bookChipActive]}
                  onPress={() => setBook('oddsetaz')}
                >
                  <Text style={styles.bookChipIcon}>🪙</Text>
                  <Text style={[styles.bookChipText, selectedBook === 'oddsetaz' && { color: '#111' }]}>ODDSETAZ</Text>
                </TouchableOpacity>
                {/* Affiliate Partners */}
                {AFFILIATES.map((a) => (
                  <TouchableOpacity
                    key={a.id}
                    style={[styles.bookChip, selectedBook === a.id && styles.bookChipActiveGreen]}
                    onPress={() => setBook(a.id as BookId)}
                  >
                    <Text style={[styles.bookChipText, selectedBook === a.id && { color: '#fff' }]}>{a.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Action Buttons */}
            <View style={styles.actionSection}>
              {selectedBook === 'oddsetaz' ? (
                <TouchableOpacity
                  style={[styles.placeBtn, loading && styles.placeBtnDisabled]}
                  onPress={handlePlaceBet}
                  disabled={loading}
                >
                  <LinearGradient colors={['#f5a623', '#d4891a']} style={styles.placeBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    <Text style={styles.placeBtnText}>{loading ? '⏳ Placing...' : `🪙 Place Bet — ${stakeNum.toLocaleString()} SETAZ`}</Text>
                  </LinearGradient>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.placeBtn}
                  onPress={() => openAffiliate(selectedBook)}
                >
                  <LinearGradient colors={['#00c96e', '#009b54']} style={styles.placeBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                    <Text style={styles.placeBtnText}>
                      Stake on {AFFILIATES.find((a) => a.id === selectedBook)?.name} ↗
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  modeTabs: { flexDirection: 'row', backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modeTab: { flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  modeTabActive: { borderBottomColor: Colors.gold },
  modeLabel: { color: Colors.muted, fontWeight: '600', fontSize: 13 },
  modeLabelActive: { color: Colors.gold },
  emptySlip: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  emptySubtitle: { color: Colors.muted, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  browseBtn: { marginTop: 16, backgroundColor: Colors.gold, borderRadius: BorderRadius.lg, paddingHorizontal: 24, paddingVertical: 12 },
  browseBtnText: { color: '#111', fontWeight: '700', fontSize: 14 },
  picksSection: { padding: Spacing.md },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { color: Colors.text, fontWeight: '700', fontSize: 14 },
  clearBtn: { color: Colors.muted, fontSize: 12 },
  pickCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pickInfo: { flex: 1 },
  pickLeague: { color: Colors.muted, fontSize: 10, marginBottom: 2 },
  pickMatch: { color: Colors.muted, fontSize: 11, marginBottom: 3 },
  pickSel: { color: Colors.text, fontWeight: '600', fontSize: 13 },
  pickRight: { alignItems: 'flex-end', gap: 6 },
  pickOdd: { color: Colors.gold, fontWeight: '700', fontSize: 16 },
  accaTotal: {
    backgroundColor: Colors.card2,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  accaTotalLabel: { color: Colors.muted, fontSize: 12, fontWeight: '600' },
  accaTotalOdd: { color: Colors.green, fontWeight: '800', fontSize: 18 },
  stakeSection: { paddingHorizontal: Spacing.md },
  stakeLabel: { color: Colors.muted, fontSize: 12, fontWeight: '600', marginBottom: 8 },
  quickStakes: { flexDirection: 'row', gap: 6, marginBottom: 8 },
  qsBtn: { flex: 1, backgroundColor: Colors.card2, borderRadius: BorderRadius.sm, paddingVertical: 7, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  qsBtnText: { color: Colors.muted, fontSize: 11, fontWeight: '600' },
  stakeInputRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  stakeInput: { flex: 1, backgroundColor: Colors.card, borderRadius: BorderRadius.md, color: Colors.text, padding: 12, fontSize: 16, fontWeight: '600', borderWidth: 1, borderColor: Colors.border },
  stakeUSD: { color: Colors.muted, fontSize: 12 },
  payoutCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: 12, borderWidth: 1, borderColor: Colors.border },
  payoutRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  payoutLabel: { color: Colors.muted, fontSize: 12 },
  payoutVal: { color: Colors.text, fontWeight: '700', fontSize: 13 },
  bookSection: { paddingHorizontal: Spacing.md, marginBottom: 12 },
  bookRow: { gap: 6, paddingVertical: 6 },
  bookChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: BorderRadius.full, borderWidth: 1, borderColor: Colors.border, flexDirection: 'row', alignItems: 'center', gap: 5 },
  bookChipPlatform: { borderColor: Colors.gold },
  bookChipActive: { backgroundColor: Colors.gold },
  bookChipActiveGreen: { backgroundColor: Colors.green },
  bookChipIcon: { fontSize: 13 },
  bookChipText: { color: Colors.muted, fontSize: 12, fontWeight: '600' },
  actionSection: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.xl },
  placeBtn: { borderRadius: BorderRadius.lg, overflow: 'hidden' },
  placeBtnGrad: { paddingVertical: 16, alignItems: 'center', justifyContent: 'center' },
  placeBtnDisabled: { opacity: 0.5 },
  placeBtnText: { color: '#111', fontWeight: '800', fontSize: 15 },
});
