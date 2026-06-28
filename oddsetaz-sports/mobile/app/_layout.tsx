import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import * as SplashScreen from 'expo-splash-screen';
import Toast from 'react-native-toast-message';
import { StyleSheet } from 'react-native';
import { socketService } from '../services/socket';
import { useStore } from '../store/useBettingStore';
import GoalBanner from '../components/GoalBanner';
import NotifToast from '../components/NotifToast';
import { Colors } from '../constants/theme';
import { matchesApi } from '../services/api';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { token, setMatches } = useStore();

  useEffect(() => {
    // Connect WebSocket
    socketService.connect(token ?? undefined);

    // Load initial matches
    matchesApi.getAll()
      .then((res) => setMatches(res.data))
      .catch(() => {
        // Fallback: load mock data if backend not running
        import('../constants/mockData').then((m) => setMatches(m.MOCK_MATCHES));
      });

    SplashScreen.hideAsync();

    return () => socketService.disconnect();
  }, [token]);

  return (
    <GestureHandlerRootView style={styles.root}>
      <BottomSheetModalProvider>
        <StatusBar style="light" backgroundColor={Colors.bg} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: Colors.surface },
            headerTintColor: Colors.text,
            headerTitleStyle: { fontWeight: '700', color: Colors.text },
            contentStyle: { backgroundColor: Colors.bg },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="auth/login" options={{ headerShown: false }} />
          <Stack.Screen name="auth/register" options={{ headerShown: false }} />
          <Stack.Screen
            name="match/[id]"
            options={{ title: 'Match Details', headerBackTitle: '' }}
          />
        </Stack>
        <GoalBanner />
        <NotifToast />
        <Toast />
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
