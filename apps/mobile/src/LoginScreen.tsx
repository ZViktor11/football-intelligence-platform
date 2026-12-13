import { colors } from './theme';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { login, registerAccount, type LoginResponse } from './auth';

type LoginScreenProps = {
  onLogin: (session: LoginResponse) => void;
  onCancel: () => void;
};

export function LoginScreen({
  onLogin,
  onCancel,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [register, setRegister] = useState(false);

  async function handleLogin() {
    if (loading) return;

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (register) await registerAccount(email, password);
      const session = await login(email, password);
      onLogin(session);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not sign in.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="light" />

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.form}>
          <Text style={styles.eyebrow}>
            FOOTBALL INTELLIGENCE
          </Text>

          <Text style={styles.title}>{register ? 'Create account' : 'Sign in'}</Text>

          <Text style={styles.subtitle}>
            Sign in to follow favorites or manage assigned matches.
          </Text>

          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="admin@example.com"
            placeholderTextColor={colors.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={colors.muted}
            secureTextEntry
            editable={!loading}
          />

          {error ? (
            <Text style={styles.error}>{error}</Text>
          ) : null}

          <Pressable
            style={[
              styles.loginButton,
              loading && styles.disabledButton,
            ]}
            onPress={() => void handleLogin()}
            disabled={loading}
            accessibilityRole="button"
          >
            {loading ? (
              <ActivityIndicator color={colors.background} />
            ) : (
              <Text style={styles.loginButtonText}>
                {register ? 'Register' : 'Sign in'}
              </Text>
            )}
          </Pressable>

          <Pressable onPress={() => { setRegister(!register); setError(null); }} disabled={loading} style={styles.cancelButton}>
            <Text style={styles.cancelText}>{register ? 'Already have an account?' : 'Create viewer account'}</Text>
          </Pressable>

          <Pressable
            onPress={onCancel}
            disabled={loading}
            accessibilityRole="button"
            style={styles.cancelButton}
          >
            <Text style={styles.cancelText}>
              Back to matches
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  form: {
    gap: 12,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
  },
  title: {
    color: colors.text,
    fontSize: 30,
    fontWeight: '800',
    marginTop: 8,
  },
  subtitle: {
    color: colors.muted,
    marginBottom: 18,
  },
  label: {
    color: colors.mutedLight,
    fontWeight: '600',
  },
  input: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: 10,
    padding: 14,
    color: colors.text,
    borderWidth: 1,
    borderColor: colors.cardMuted,
  },
  error: {
    color: colors.error,
    marginTop: 6,
  },
  loginButton: {
    backgroundColor: colors.accent,
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  disabledButton: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: colors.background,
    fontWeight: '800',
    fontSize: 16,
  },
  cancelButton: {
    alignItems: 'center',
    padding: 14,
  },
  cancelText: {
    color: colors.muted,
  },
});
