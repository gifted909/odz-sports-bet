import { useState } from 'react';
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, Alert,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useStore } from '../../store/useBettingStore';
import { authApi } from '../../services/api';
import { Colors, Spacing, BorderRadius } from '../../constants/theme';

export default function RegisterScreen() {
  const { setUser, credit, pushNotif } = useStore();
  const [form, setForm] = useState({ username: '', email: '', password: '', phone: '' });
  const [showPass, setShowPass] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);

  const update = (key: keyof typeof form) => (val: string) => setForm((f) => ({ ...f, [key]: val }));

  const handleRegister = async () => {
    if (!form.username.trim() || !form.email.trim() || !form.password) {
      Alert.alert('Missing Fields', 'Please fill in all required fields.');
      return;
    }
    if (form.password.length < 8) {
      Alert.alert('Weak Password', 'Password must be at least 8 characters.');
      return;
    }
    if (!agreed) {
      Alert.alert('Terms Required', 'You must accept the Terms & Conditions to continue.');
      return;
    }
    try {
      setLoading(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const res = await authApi.register({
        username: form.username.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        phone: form.phone.trim() || undefined,
      });
      await SecureStore.setItemAsync('auth_token', res.data.token);
      setUser(res.data.user, res.data.token);
      pushNotif('success', '🎉 Welcome to ODDSETAZ!', '15,000 SETAZ welcome bonus added to your wallet!');
      router.replace('/(tabs)');
    } catch (err: any) {
      // Allow offline registration for demo
      if (err.code === 'ERR_NETWORK' || err.code === 'ECONNREFUSED') {
        const mockUser = {
          id: 'local-' + Date.now(),
          username: form.username.trim(),
          email: form.email.trim(),
          balance: 15000,
          totalBets: 0, totalWon: 0, totalLost: 0,
          createdAt: new Date().toISOString(),
        };
        setUser(mockUser as any, 'local-token');
        pushNotif('success', '🎉 Welcome!', '15,000 SETAZ welcome bonus credited!');
        router.replace('/(tabs)');
        return;
      }
      const msg = err.response?.data?.error ?? 'Registration failed. Please try again.';
      Alert.alert('Registration Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <LinearGradient colors={['#0c1626', '#111f38', '#0c1626']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">

          <View style={styles.logoBlock}>
            <Text style={styles.logoEmoji}>⚽</Text>
            <Text style={styles.logoName}>
              <Text style={styles.logoAccent}>ODDSETAZ</Text> SPORTS
            </Text>
          </View>

          <View style={styles.bonusBanner}>
            <Text style={styles.bonusEmoji}>🪙</Text>
            <View>
              <Text style={styles.bonusTitle}>Welcome Bonus</Text>
              <Text style={styles.bonusVal}>15,000 SETAZ ≈ $67.50</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Create Account</Text>
            <Text style={styles.cardSub}>Join ODDSETAZ SPORTS today</Text>

            {[
              { key: 'username', label: 'Username *', placeholder: 'e.g. SuperBettor', icon: 'person-outline', type: 'default' },
              { key: 'email', label: 'Email Address *', placeholder: 'you@example.com', icon: 'mail-outline', type: 'email-address' },
              { key: 'phone', label: 'Phone (optional)', placeholder: '+234 XXX XXXX XXX', icon: 'call-outline', type: 'phone-pad' },
            ].map(({ key, label, placeholder, icon, type }) => (
              <View key={key} style={styles.field}>
                <Text style={styles.fieldLabel}>{label}</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name={icon as any} size={16} color={Colors.muted} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    placeholder={placeholder}
                    placeholderTextColor={Colors.muted}
                    value={(form as any)[key]}
                    onChangeText={update(key as keyof typeof form)}
                    keyboardType={type as any}
                    autoCapitalize={key === 'email' ? 'none' : key === 'username' ? 'none' : 'words'}
                    autoCorrect={false}
                  />
                </View>
              </View>
            ))}

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Password *</Text>
              <View style={styles.inputWrap}>
                <Ionicons name="lock-closed-outline" size={16} color={Colors.muted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Min. 8 characters"
                  placeholderTextColor={Colors.muted}
                  value={form.password}
                  onChangeText={update('password')}
                  secureTextEntry={!showPass}
                />
                <TouchableOpacity onPress={() => setShowPass(!showPass)} style={styles.eyeBtn}>
                  <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={16} color={Colors.muted} />
                </TouchableOpacity>
              </View>
              {form.password.length > 0 && form.password.length < 8 && (
                <Text style={styles.passWarn}>⚠ Password too short</Text>
              )}
            </View>

            {/* Terms */}
            <TouchableOpacity style={styles.termsRow} onPress={() => setAgreed(!agreed)}>
              <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
                {agreed && <Ionicons name="checkmark" size={12} color="#111" />}
              </View>
              <Text style={styles.termsText}>
                I am 18+ and agree to the{' '}
                <Text style={styles.termsLink}>Terms & Conditions</Text>
                {' '}and{' '}
                <Text style={styles.termsLink}>Privacy Policy</Text>
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.registerBtn, loading && styles.registerBtnDisabled]}
              onPress={handleRegister}
              disabled={loading}
            >
              <LinearGradient colors={['#f5a623', '#d4891a']} style={styles.registerBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={styles.registerBtnText}>
                  {loading ? 'Creating account...' : '🪙 Create Account & Claim Bonus'}
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.push('/auth/login')}>
              <Text style={styles.footerLink}>Log In</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.disclaimer}>
            Must be 18+ to register. Gambling can be addictive. Please play responsibly.
          </Text>
        </ScrollView>
      </LinearGradient>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingHorizontal: Spacing.lg, paddingVertical: 36 },
  logoBlock: { alignItems: 'center', marginBottom: 20 },
  logoEmoji: { fontSize: 40, marginBottom: 8 },
  logoName: { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: 1 },
  logoAccent: { color: Colors.gold },
  bonusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(245,166,35,0.12)',
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: 'rgba(245,166,35,0.3)',
    marginBottom: 20,
  },
  bonusEmoji: { fontSize: 28 },
  bonusTitle: { color: Colors.gold, fontWeight: '700', fontSize: 13 },
  bonusVal: { color: '#fff', fontWeight: '800', fontSize: 17 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.xl,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardTitle: { color: '#fff', fontSize: 20, fontWeight: '800', marginBottom: 4 },
  cardSub: { color: Colors.muted, fontSize: 13, marginBottom: 20 },
  field: { marginBottom: 14 },
  fieldLabel: { color: Colors.muted, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card2,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, color: Colors.text, fontSize: 14, paddingVertical: 13 },
  eyeBtn: { padding: 4 },
  passWarn: { color: Colors.red, fontSize: 11, marginTop: 4 },
  termsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 20, marginTop: 4 },
  checkbox: {
    width: 20, height: 20, borderRadius: 5,
    borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.card2,
    alignItems: 'center', justifyContent: 'center',
    marginTop: 1, flexShrink: 0,
  },
  checkboxChecked: { backgroundColor: Colors.gold, borderColor: Colors.gold },
  termsText: { color: Colors.muted, fontSize: 12, flex: 1, lineHeight: 18 },
  termsLink: { color: Colors.blue },
  registerBtn: { borderRadius: BorderRadius.lg, overflow: 'hidden' },
  registerBtnGrad: { paddingVertical: 16, alignItems: 'center' },
  registerBtnDisabled: { opacity: 0.6 },
  registerBtnText: { color: '#111', fontWeight: '800', fontSize: 14 },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 20 },
  footerText: { color: Colors.muted, fontSize: 13 },
  footerLink: { color: Colors.gold, fontSize: 13, fontWeight: '700' },
  disclaimer: { color: Colors.muted, fontSize: 10, textAlign: 'center', marginTop: 16, lineHeight: 16, paddingHorizontal: 16 },
});
