import { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useStore } from '../../store/useBettingStore';
import { walletApi } from '../../services/api';
import { Colors, Spacing, BorderRadius, Shadow } from '../../constants/theme';
import { SETAZ_CONFIG } from '../../constants/affiliates';

type TabType = 'overview' | 'topup' | 'withdraw' | 'history';

export default function WalletScreen() {
  const { balance, setazRate, transactions, credit, debit, totalPnl, winRate, historyBets } = useStore();
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [topupAmount, setTopupAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const pnl = totalPnl();
  const usd = balance * setazRate;

  const TOPUP_PRESETS = [1000, 5000, 10000, 25000, 50000];

  const handleTopup = async () => {
    const amount = parseInt(topupAmount);
    if (!amount || amount < 1000) { Alert.alert('Minimum top-up is 1,000 SETAZ'); return; }
    try {
      setLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      await walletApi.topUp(amount, 'bank_transfer');
      credit(amount, 'Top up via bank transfer');
      Alert.alert('Success', `${amount.toLocaleString()} SETAZ added to your wallet!`);
      setTopupAmount('');
      setActiveTab('overview');
    } catch {
      // Offline mode
      credit(amount, 'Top up (offline mode)');
      Alert.alert('Top-up submitted', `${amount.toLocaleString()} SETAZ added. (Note: confirm with support)`);
      setTopupAmount('');
      setActiveTab('overview');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Balance Card */}
      <LinearGradient colors={['#1a3a1a', '#0c2610', '#0c1626']} style={styles.balanceCard}>
        <Text style={styles.balanceTitle}>🪙 SETAZ Balance</Text>
        <Text style={styles.balanceAmount}>{Math.round(balance).toLocaleString()}</Text>
        <Text style={styles.balanceSETAZ}>SETAZ</Text>
        <View style={styles.usdRow}>
          <Text style={styles.usdValue}>≈ ${usd.toFixed(2)} USD</Text>
          <View style={styles.rateChip}>
            <Text style={styles.rateText}>1 SETAZ = ${setazRate.toFixed(5)}</Text>
          </View>
        </View>
        <View style={styles.statRow}>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>P&L</Text>
            <Text style={[styles.statVal, { color: pnl >= 0 ? Colors.green : Colors.red }]}>
              {pnl >= 0 ? '+' : ''}{Math.round(pnl).toLocaleString()}
            </Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Win Rate</Text>
            <Text style={styles.statVal}>{winRate()}%</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Total Bets</Text>
            <Text style={styles.statVal}>{historyBets.length}</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Tabs */}
      <View style={styles.tabs}>
        {([
          { id: 'overview', label: 'Overview', icon: 'pie-chart-outline' },
          { id: 'topup', label: 'Top Up', icon: 'add-circle-outline' },
          { id: 'withdraw', label: 'Withdraw', icon: 'arrow-up-outline' },
          { id: 'history', label: 'Txns', icon: 'list-outline' },
        ] as const).map((t) => (
          <TouchableOpacity key={t.id} style={[styles.tab, activeTab === t.id && styles.tabActive]} onPress={() => setActiveTab(t.id)}>
            <Ionicons name={t.icon} size={16} color={activeTab === t.id ? Colors.gold : Colors.muted} />
            <Text style={[styles.tabLabel, activeTab === t.id && styles.tabLabelActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About SETAZ Coin</Text>
            <View style={styles.infoCard}>
              <InfoRow label="Symbol" value={SETAZ_CONFIG.symbol} />
              <InfoRow label="Rate" value={`$${setazRate.toFixed(5)} USD`} />
              <InfoRow label="Your Balance" value={`${Math.round(balance).toLocaleString()} SETAZ`} />
              <InfoRow label="USD Value" value={`$${usd.toFixed(2)}`} highlight />
              <InfoRow label="Min Bet" value={`${SETAZ_CONFIG.minBet} SETAZ`} />
              <InfoRow label="Max Bet" value={`${SETAZ_CONFIG.maxBet.toLocaleString()} SETAZ`} />
            </View>
            <View style={styles.actionBtns}>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: Colors.green }]} onPress={() => setActiveTab('topup')}>
                <Ionicons name="add-circle-outline" size={18} color="#fff" />
                <Text style={styles.actionBtnText}>Top Up</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: Colors.blue }]} onPress={() => setActiveTab('withdraw')}>
                <Ionicons name="arrow-up-outline" size={18} color="#fff" />
                <Text style={styles.actionBtnText}>Withdraw</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* TOP UP */}
        {activeTab === 'topup' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Top Up SETAZ</Text>
            <View style={styles.presetRow}>
              {TOPUP_PRESETS.map((p) => (
                <TouchableOpacity key={p} style={styles.preset} onPress={() => setTopupAmount(String(p))}>
                  <Text style={styles.presetText}>{p >= 1000 ? `${p / 1000}K` : p}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Enter SETAZ amount"
              placeholderTextColor={Colors.muted}
              keyboardType="numeric"
              value={topupAmount}
              onChangeText={setTopupAmount}
            />
            {!!topupAmount && (
              <Text style={styles.topupUSD}>≈ ${(parseInt(topupAmount || '0') * setazRate).toFixed(2)} USD</Text>
            )}
            <Text style={styles.paymentNote}>Payment Methods: Bank Transfer • USDT • PayPal</Text>
            <TouchableOpacity style={[styles.submitBtn, loading && { opacity: 0.5 }]} onPress={handleTopup} disabled={loading}>
              <Text style={styles.submitBtnText}>{loading ? 'Processing...' : 'Proceed to Payment'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* WITHDRAW */}
        {activeTab === 'withdraw' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Withdraw SETAZ</Text>
            <View style={styles.infoCard}>
              <Text style={styles.withdrawNote}>
                Withdrawals are processed within 24 hours. Minimum withdrawal is 5,000 SETAZ. Contact support@oddsetazsports.pro for assistance.
              </Text>
            </View>
            <TouchableOpacity
              style={styles.submitBtn}
              onPress={() => Alert.alert('Contact Support', 'Email: support@oddsetazsports.pro\nWhatsApp: +234 XXX XXXX XXX')}
            >
              <Text style={styles.submitBtnText}>Contact Support</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* TRANSACTIONS */}
        {activeTab === 'history' && (
          <View>
            {transactions.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No transactions yet</Text>
              </View>
            ) : (
              transactions.map((tx) => (
                <View key={tx.id} style={styles.txRow}>
                  <View style={[styles.txIcon, { backgroundColor: tx.amount > 0 ? 'rgba(0,201,110,0.1)' : 'rgba(232,70,70,0.1)' }]}>
                    <Ionicons name={tx.amount > 0 ? 'arrow-down' : 'arrow-up'} size={16} color={tx.amount > 0 ? Colors.green : Colors.red} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txDesc}>{tx.description}</Text>
                    <Text style={styles.txDate}>{new Date(tx.createdAt).toLocaleDateString()}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.txAmount, { color: tx.amount > 0 ? Colors.green : Colors.red }]}>
                      {tx.amount > 0 ? '+' : ''}{tx.amount.toLocaleString()} SETAZ
                    </Text>
                    <Text style={styles.txBalance}>Bal: {tx.balanceAfter.toLocaleString()}</Text>
                  </View>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.border }}>
      <Text style={{ color: Colors.muted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: highlight ? Colors.gold : Colors.text, fontWeight: '600', fontSize: 13 }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  balanceCard: { padding: 24, alignItems: 'center', paddingTop: 32 },
  balanceTitle: { color: Colors.muted, fontSize: 13, marginBottom: 8 },
  balanceAmount: { color: '#fff', fontSize: 42, fontWeight: '800' },
  balanceSETAZ: { color: Colors.gold, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  usdRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 20 },
  usdValue: { color: Colors.muted, fontSize: 16 },
  rateChip: { backgroundColor: 'rgba(245,166,35,0.1)', borderRadius: BorderRadius.full, paddingHorizontal: 10, paddingVertical: 3, borderWidth: 1, borderColor: 'rgba(245,166,35,0.25)' },
  rateText: { color: Colors.gold, fontSize: 11 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 0 },
  stat: { flex: 1, alignItems: 'center' },
  statLabel: { color: Colors.muted, fontSize: 11, marginBottom: 4 },
  statVal: { color: Colors.text, fontWeight: '700', fontSize: 16 },
  statDivider: { width: 1, height: 28, backgroundColor: Colors.border },
  tabs: { flexDirection: 'row', backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center', gap: 3, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: Colors.gold },
  tabLabel: { color: Colors.muted, fontSize: 10, fontWeight: '600' },
  tabLabelActive: { color: Colors.gold },
  section: { padding: Spacing.lg },
  sectionTitle: { color: Colors.text, fontWeight: '700', fontSize: 16, marginBottom: 12 },
  infoCard: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, marginBottom: 16 },
  actionBtns: { flexDirection: 'row', gap: 10 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: BorderRadius.md },
  actionBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  preset: { backgroundColor: Colors.card2, borderRadius: BorderRadius.sm, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: Colors.border },
  presetText: { color: Colors.muted, fontWeight: '600', fontSize: 12 },
  input: { backgroundColor: Colors.card, borderRadius: BorderRadius.md, padding: 14, color: Colors.text, fontSize: 16, borderWidth: 1, borderColor: Colors.border, marginBottom: 8 },
  topupUSD: { color: Colors.muted, fontSize: 12, marginBottom: 12 },
  paymentNote: { color: Colors.muted, fontSize: 12, textAlign: 'center', marginBottom: 16 },
  withdrawNote: { color: Colors.muted, fontSize: 13, lineHeight: 20 },
  submitBtn: { backgroundColor: Colors.green, borderRadius: BorderRadius.md, paddingVertical: 14, alignItems: 'center' },
  submitBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: Spacing.md, borderBottomWidth: 1, borderBottomColor: Colors.border },
  txIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  txDesc: { color: Colors.text, fontSize: 13, fontWeight: '500' },
  txDate: { color: Colors.muted, fontSize: 11, marginTop: 2 },
  txAmount: { fontWeight: '700', fontSize: 13 },
  txBalance: { color: Colors.muted, fontSize: 10 },
  emptyState: { padding: 40, alignItems: 'center' },
  emptyText: { color: Colors.muted, fontSize: 14 },
});
