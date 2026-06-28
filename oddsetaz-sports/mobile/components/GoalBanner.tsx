import { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { useStore } from '../store/useBettingStore';
import { Colors, BorderRadius } from '../constants/theme';

const { width } = Dimensions.get('window');

export default function GoalBanner() {
  const { goalBanner, hideGoalBanner } = useStore();
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-40)).current;

  useEffect(() => {
    if (goalBanner?.visible) {
      // Entrance animation
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, tension: 120, friction: 7, useNativeDriver: true }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
        Animated.spring(translateY, { toValue: 0, tension: 100, friction: 7, useNativeDriver: true }),
      ]).start();

      // Auto-hide after 3.5s
      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(scaleAnim, { toValue: 0.8, duration: 300, useNativeDriver: true }),
          Animated.timing(opacityAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
          Animated.timing(translateY, { toValue: -30, duration: 300, useNativeDriver: true }),
        ]).start(hideGoalBanner);
      }, 3500);

      return () => clearTimeout(timer);
    } else {
      scaleAnim.setValue(0);
      opacityAnim.setValue(0);
      translateY.setValue(-40);
    }
  }, [goalBanner?.visible]);

  if (!goalBanner) return null;

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Animated.View
        style={[
          styles.banner,
          { transform: [{ scale: scaleAnim }, { translateY }], opacity: opacityAnim },
        ]}
      >
        <Text style={styles.emoji}>⚽</Text>
        <Text style={styles.goalTitle}>GOAL!</Text>
        <Text style={styles.scorer}>{goalBanner.scorer}</Text>
        <Text style={styles.team}>{goalBanner.team} • {goalBanner.minute}'</Text>
        <View style={styles.scoreLine}>
          <Text style={styles.score}>{goalBanner.score}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 80,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 999,
    pointerEvents: 'none',
  },
  banner: {
    backgroundColor: '#061a06',
    borderWidth: 2,
    borderColor: Colors.green,
    borderRadius: BorderRadius.xl,
    paddingHorizontal: 36,
    paddingVertical: 20,
    alignItems: 'center',
    width: width * 0.75,
    shadowColor: Colors.green,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
  },
  emoji: { fontSize: 40, marginBottom: 6 },
  goalTitle: {
    color: Colors.green,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 4,
    marginBottom: 6,
  },
  scorer: { color: Colors.text, fontSize: 16, fontWeight: '600', marginBottom: 2 },
  team: { color: Colors.muted, fontSize: 13, marginBottom: 10 },
  scoreLine: {
    backgroundColor: 'rgba(0,201,110,0.1)',
    borderRadius: BorderRadius.md,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,201,110,0.25)',
  },
  score: { color: '#fff', fontSize: 22, fontWeight: '800', letterSpacing: 4 },
});
