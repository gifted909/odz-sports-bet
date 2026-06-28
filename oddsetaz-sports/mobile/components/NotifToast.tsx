// components/NotifToast.tsx
import { useEffect } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { useStore } from '../store/useBettingStore';
import { Colors, BorderRadius, Spacing } from '../constants/theme';

const TYPE_COLORS = { success: Colors.green, info: Colors.blue, warn: Colors.gold };
const TYPE_ICONS = { success: '✓', info: 'ℹ', warn: '⚠' };

function NotifItem({ notif }: { notif: { id: string; type: 'success' | 'info' | 'warn'; title: string; body: string } }) {
  const opacity = new Animated.Value(0);

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, []);

  const color = TYPE_COLORS[notif.type];
  return (
    <Animated.View style={[styles.notif, { borderLeftColor: color, opacity }]}>
      <Text style={[styles.notifIcon, { color }]}>{TYPE_ICONS[notif.type]}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.notifTitle}>{notif.title}</Text>
        <Text style={styles.notifBody} numberOfLines={2}>{notif.body}</Text>
      </View>
    </Animated.View>
  );
}

export default function NotifToast() {
  const { notifQueue } = useStore();
  if (!notifQueue.length) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      {notifQueue.slice(-3).map((n) => <NotifItem key={n.id} notif={n} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 90,
    right: 12,
    left: 12,
    zIndex: 998,
    gap: 6,
    pointerEvents: 'none',
  },
  notif: {
    backgroundColor: Colors.card2,
    borderRadius: BorderRadius.md,
    padding: 10,
    borderLeftWidth: 3,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  notifIcon: { fontSize: 14, fontWeight: '700', marginTop: 1 },
  notifTitle: { color: '#fff', fontSize: 12, fontWeight: '700', marginBottom: 2 },
  notifBody: { color: Colors.muted, fontSize: 11, lineHeight: 15 },
});
