import { Tabs } from 'expo-router';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/theme';
import { useStore } from '../../store/useBettingStore';

function TabIcon({ name, color, label, badge }: {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  badge?: number;
}) {
  return (
    <View style={styles.iconWrap}>
      <Ionicons name={name} size={22} color={color} />
      {!!badge && badge > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      )}
      <Text style={[styles.label, { color }]}>{label}</Text>
    </View>
  );
}

export default function TabLayout() {
  const { picks, runningBets } = useStore();
  const pendingBets = runningBets.filter((b) => b.status === 'pending').length;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: Colors.surface },
        headerTintColor: Colors.text,
        headerTitleStyle: { fontWeight: '700', fontSize: 16 },
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: Colors.gold,
        tabBarInactiveTintColor: Colors.muted,
        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'ODDSETAZ SPORTS',
          headerTitle: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: Colors.gold }}>ODDSETAZ</Text>
              <Text style={{ fontSize: 16, fontWeight: '600', color: Colors.text }}>SPORTS</Text>
            </View>
          ),
          tabBarIcon: ({ color }) => (
            <TabIcon name="football" color={color} label="Matches" />
          ),
        }}
      />
      <Tabs.Screen
        name="betslip"
        options={{
          title: 'Bet Slip',
          tabBarIcon: ({ color }) => (
            <TabIcon name="receipt-outline" color={color} label="Slip" badge={picks.length} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: 'My Bets',
          tabBarIcon: ({ color }) => (
            <TabIcon name="time-outline" color={color} label="History" badge={pendingBets} />
          ),
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'SETAZ Wallet',
          tabBarIcon: ({ color }) => (
            <TabIcon name="wallet-outline" color={color} label="Wallet" />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => (
            <TabIcon name="person-outline" color={color} label="Profile" />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.surface,
    borderTopColor: Colors.border,
    borderTopWidth: 1,
    height: 64,
    paddingBottom: 8,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    paddingTop: 4,
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: -10,
    backgroundColor: Colors.red,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },
  label: {
    fontSize: 10,
    marginTop: 2,
    fontWeight: '500',
  },
});
