import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useStore } from '../../store/useBettingStore';
import { AFFILIATES } from '../../constants/affiliates';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';

export default function ProfileScreen() {
  const { user, logout, historyBets, totalPnl, winRate } = useStore();
  const pnl = totalPnl();

  const handleLogout = () => {
    Alert.alert('Log Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log Out', style: 'destructive', onPress: () => { logout(); router.replace('/auth/login'); } },
    ]);
  };

  const won = historyBets.filter((b) => b.status === 'won').length;
  const lost = historyBets.filter((b) => b.status === 'lost').length;

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>

      {/* Profile Header */}
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{user?.username?.[0]?.toUpperCase() ?? 'U'}</Text>
        </View>
        <Text style={styles.username}>{user?.username ?? 'Guest User'}</Text>
        <Text style={styles.email}>{user?.email ?? 'Log in to save your bets'}</Text>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statVal}>{historyBets.length}</Text>
          <Text style={styles.statLabel}>Bets</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={[styles.statVal, { color: Colors.green }]}>{won}</Text>
          <Text style={styles.statLabel}>Won</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={[styles.statVal, { color: Colors.red }]}>{lost}</Text>
          <Text style={styles.statLabel}>Lost</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={[styles.statVal, { color: pnl >= 0 ? Colors.green : Colors.red }]}>
            {pnl >= 0 ? '+' : ''}{Math.round(pnl / 1000)}K
          </Text>
          <Text style={styles.statLabel}>P&L</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <Text style={styles.statVal}>{winRate()}%</Text>
          <Text style={styles.statLabel}>Win%</Text>
        </View>
      </View>

      {/* Account */}
      {!user && (
        <View style={styles.authCard}>
          <Text style={styles.authTitle}>Create an account</Text>
          <Text style={styles.authSub}>Save your bets, history and wallet across devices</Text>
          <View style={styles.authBtns}>
            <TouchableOpacity style={[styles.authBtn, { backgroundColor: Colors.gold }]} onPress={() => router.push('/auth/register')}>
              <Text style={[styles.authBtnText, { color: '#111' }]}>Register</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.authBtn, { backgroundColor: Colors.card2, borderWidth: 1, borderColor: Colors.border }]} onPress={() => router.push('/auth/login')}>
              <Text style={styles.authBtnText}>Log In</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Settings */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        <MenuItem icon="person-outline" label="Edit Profile" onPress={() => Alert.alert('Coming soon')} />
        <MenuItem icon="lock-closed-outline" label="Change Password" onPress={() => Alert.alert('Coming soon')} />
        <MenuItem icon="notifications-outline" label="Push Notifications" onPress={() => Alert.alert('Coming soon')} />
        <MenuItem icon="shield-checkmark-outline" label="KYC Verification" onPress={() => Alert.alert('Contact support@oddsetazsports.pro')} />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Platform</Text>
        <MenuItem icon="football-outline" label="Sportsbook" onPress={() => router.push('/(tabs)')} />
        <MenuItem icon="wallet-outline" label="SETAZ Wallet" onPress={() => router.push('/(tabs)/wallet')} />
        <MenuItem icon="time-outline" label="Bet History" onPress={() => router.push('/(tabs)/history')} />
        <MenuItem icon="bar-chart-outline" label="P&L Stats" onPress={() => router.push('/(tabs)/history')} />
      </View>

      {/* Affiliate Partners */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Our Bookmaker Partners</Text>
        <Text style={styles.sectionSub}>Stake real money with our trusted partners</Text>
        {AFFILIATES.map((a) => (
          <TouchableOpacity key={a.id} style={styles.affiliateRow} onPress={() => Linking.openURL(a.url)}>
            <View style={[styles.affiliateDot, { backgroundColor: a.logoColor }]}>
              <Text style={{ color: a.textColor, fontWeight: '800', fontSize: 10 }}>{a.shortName.slice(0, 2).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.affiliateName}>{a.name}</Text>
              <Text style={styles.affiliateRegion}>{a.region} {a.popular ? '• Most Popular' : ''}</Text>
            </View>
            <Ionicons name="open-outline" size={16} color={Colors.blue} />
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Support</Text>
        <MenuItem icon="mail-outline" label="Email Support" onPress={() => Linking.openURL('mailto:support@oddsetazsports.pro')} />
        <MenuItem icon="logo-whatsapp" label="WhatsApp" onPress={() => Linking.openURL('https://wa.me/234000000000')} />
        <MenuItem icon="globe-outline" label="Website" onPress={() => Linking.openURL('https://oddsetazsports.pro')} />
        <MenuItem icon="document-text-outline" label="Terms & Conditions" onPress={() => Alert.alert('Coming soon')} />
        <MenuItem icon="shield-outline" label="Privacy Policy" onPress={() => Alert.alert('Coming soon')} />
      </View>

      {/* App Info */}
      <View style={styles.appInfo}>
        <Text style={styles.appName}>⚽ ODDSETAZ SPORTS</Text>
        <Text style={styles.appVersion}>v1.0.0 — Powered by SETAZ Coin</Text>
        <Text style={styles.appRegion}>🇳🇬 Built for Nigeria & West Africa</Text>
        <Text style={styles.disclaimer}>
          Gambling involves risk. Only bet what you can afford to lose. Must be 18+ to use this platform.
        </Text>
      </View>

      {user && (
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={18} color={Colors.red} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

function MenuItem({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress}>
      <Ionicons name={icon} size={18} color={Colors.muted} />
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={14} color={Colors.muted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { backgroundColor: Colors.surface, alignItems: 'center', paddingVertical: 28, paddingHorizontal: Spacing.lg, borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: Colors.gold, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: '#111', fontSize: 28, fontWeight: '800' },
  username: { color: Colors.text, fontSize: 18, fontWeight: '700', marginBottom: 4 },
  email: { color: Colors.muted, fontSize: 13 },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  stat: { flex: 1, alignItems: 'center' },
  statVal: { color: Colors.text, fontWeight: '700', fontSize: 16 },
  statLabel: { color: Colors.muted, fontSize: 10, marginTop: 3 },
  statDivider: { width: 1, height: 28, backgroundColor: Colors.border, alignSelf: 'center' },
  authCard: { margin: Spacing.md, backgroundColor: Colors.card, borderRadius: BorderRadius.lg, padding: Spacing.lg, borderWidth: 1, borderColor: Colors.border, alignItems: 'center' },
  authTitle: { color: Colors.text, fontWeight: '700', fontSize: 16, marginBottom: 6 },
  authSub: { color: Colors.muted, fontSize: 12, textAlign: 'center', marginBottom: 16 },
  authBtns: { flexDirection: 'row', gap: 10 },
  authBtn: { flex: 1, paddingVertical: 12, borderRadius: BorderRadius.md, alignItems: 'center' },
  authBtnText: { color: Colors.text, fontWeight: '700', fontSize: 14 },
  section: { marginTop: Spacing.md, backgroundColor: Colors.card, marginHorizontal: Spacing.md, borderRadius: BorderRadius.lg, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border },
  sectionTitle: { color: Colors.text, fontWeight: '700', fontSize: 14, marginBottom: 4 },
  sectionSub: { color: Colors.muted, fontSize: 11, marginBottom: 12 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  menuLabel: { flex: 1, color: Colors.text, fontSize: 14 },
  affiliateRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.border },
  affiliateDot: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  affiliateName: { color: Colors.text, fontWeight: '600', fontSize: 13 },
  affiliateRegion: { color: Colors.muted, fontSize: 11 },
  appInfo: { alignItems: 'center', padding: Spacing.xl, gap: 6 },
  appName: { color: Colors.gold, fontWeight: '800', fontSize: 16 },
  appVersion: { color: Colors.muted, fontSize: 11 },
  appRegion: { color: Colors.muted, fontSize: 11 },
  disclaimer: { color: Colors.muted, fontSize: 10, textAlign: 'center', lineHeight: 16, marginTop: 8 },
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, margin: Spacing.md, padding: 14, borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.red + '40', backgroundColor: Colors.red + '10' },
  logoutText: { color: Colors.red, fontWeight: '700', fontSize: 15 },
});
