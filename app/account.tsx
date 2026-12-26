import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';
import * as Linking from 'expo-linking';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  countFailedOutbox,
  countPendingOutbox,
  flushSyncOutbox,
  retryFailedOutbox,
} from '../src/lib/social-sync';
import {
  completeAuthFromUrl,
  getSupabaseClient,
  isSupabaseConfigured,
  MAGIC_LINK_REDIRECT_URL,
} from '../src/lib/supabase';
import { useAccount } from '../src/state/AccountState';
import { m3Shape } from '../src/theme/shape';
import { useTheme } from '../src/theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../src/theme/tokens';
import { Confirm } from '../src/components/logbook/formParts';
import { ElevatedCard } from '../src/components/ui/M3';
import { InstrumentButton, PrimaryButton } from '../src/components/ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../src/components/ui/SheetHeader';

/** Form sheet (see app/_layout.tsx). Open with /account. */
export default function AccountScreen() {
  const { colorScheme, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const sqlite = useSQLiteContext();
  const { profile, needsSetup, loadFailed, reload } = useAccount();

  const configured = isSupabaseConfigured();
  const client = useMemo(() => (configured ? getSupabaseClient(sqlite) : null), [configured, sqlite]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([countPendingOutbox(sqlite), countFailedOutbox(sqlite)])
      .then(([pending, failed]) => {
        if (!active) return;
        setPendingCount(pending);
        setFailedCount(failed);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [sqlite]);

  useEffect(() => {
    if (!client) return;
    let active = true;

    // Read cached local session first so signed-in climbers stay recognized while offline.
    void client.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSignedInEmail(data.session?.user?.email ?? null);
      })
      .catch(() => {});

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setSignedInEmail(session?.user?.email ?? null);
      // Credentials are not needed once signed in, and must not reappear after sign-out or deletion.
      if (session) {
        setEmail('');
        setPassword('');
      }
    });

    const handleUrl = async (url: string | null) => {
      if (!url) return;
      try {
        const handled = await completeAuthFromUrl(client, url);
        if (handled && active) showToast({ message: 'Signed in via magic link.' });
      } catch {
        if (active) showToast({ message: 'Could not complete magic link sign-in.' });
      }
    };
    void Linking.getInitialURL().then(handleUrl).catch(() => {});
    const linkSub = Linking.addEventListener('url', ({ url }) => {
      void handleUrl(url);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
      linkSub.remove();
    };
  }, [client, showToast]);

  // A link can open this sheet with no screen underneath to go back to.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Android Back would leave the app in that case.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (router.canGoBack()) return false;
        router.replace('/');
        return true;
      });
      return () => sub.remove();
    }, [router]),
  );

  const onSignIn = async () => {
    if (!client || busy) return;
    const trimmed = email.trim();
    if (!trimmed || !password) {
      showToast({ message: 'Enter your email and password.' });
      return;
    }
    setBusy(true);
    try {
      const { error } = await client.auth.signInWithPassword({ email: trimmed, password });
      if (error) showToast({ message: error.message });
      else showToast({ message: 'Signed in.' });
    } catch {
      showToast({ message: 'Could not reach server. Try again online.' });
    } finally {
      setBusy(false);
    }
  };

  const onSignUp = async () => {
    if (!client || busy) return;
    const trimmed = email.trim();
    if (!trimmed || password.length < 8) {
      showToast({ message: 'Enter your email and a password of 8+ characters.' });
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await client.auth.signUp({ email: trimmed, password });
      if (error) showToast({ message: error.message });
      else showToast({ message: data.session ? 'Account created.' : 'Check your email to confirm your account.' });
    } catch {
      showToast({ message: 'Could not reach server. Try again online.' });
    } finally {
      setBusy(false);
    }
  };

  const onMagicLink = async () => {
    if (!client || busy) return;
    const trimmed = email.trim();
    if (!trimmed) {
      showToast({ message: 'Enter your email first.' });
      return;
    }
    setBusy(true);
    try {
      const { error } = await client.auth.signInWithOtp({
        email: trimmed,
        options: { emailRedirectTo: MAGIC_LINK_REDIRECT_URL },
      });
      if (error) showToast({ message: error.message });
      else showToast({ message: 'Magic link sent. Open it on this device to sign in.' });
    } catch {
      showToast({ message: 'Could not reach server. Try again online.' });
    } finally {
      setBusy(false);
    }
  };

  const onSyncNow = async () => {
    if (!client || busy) return;
    setBusy(true);
    try {
      const res = await flushSyncOutbox(sqlite, client);
      setPendingCount(res.remaining);
      setFailedCount(res.deadLetter);
      showToast({
        message: res.failed
          ? `Synced ${res.synced}. ${res.failed} failed — will retry.`
          : `Synced ${res.synced}. ${res.remaining} pending.`,
      });
    } catch {
      showToast({ message: 'Sync failed. Your logs stay safe on this device.' });
    } finally {
      setBusy(false);
    }
  };

  const onRetryFailed = async () => {
    if (!client || busy) return;
    setBusy(true);
    try {
      await retryFailedOutbox(sqlite);
      const res = await flushSyncOutbox(sqlite, client);
      setPendingCount(res.remaining);
      setFailedCount(res.deadLetter);
      showToast({
        message: res.failed
          ? `Retried: synced ${res.synced}, ${res.deadLetter} still failing.`
          : `Synced ${res.synced}.`,
      });
    } catch {
      showToast({ message: 'Retry failed. Your logs stay safe on this device.' });
    } finally {
      setBusy(false);
    }
  };

  const onSignOut = async () => {
    if (!client || busy) return;
    setBusy(true);
    try {
      // This phone only: it works offline, where a global sign-out would leave the session in place.
      await client.auth.signOut({ scope: 'local' });
      setSignedInEmail(null);
      showToast({ message: 'Signed out. Local logs stay on this device.' });
    } finally {
      setBusy(false);
    }
  };

  const onConfirmDelete = async () => {
    if (!client || busy) return;
    setConfirmDelete(false);
    setBusy(true);
    try {
      const { error } = await client.functions.invoke('delete-account', { method: 'POST' });
      if (error) throw error;
      await client.auth.signOut({ scope: 'local' });
      setSignedInEmail(null);
      showToast({ message: 'Cloud account deleted.' });
    } catch {
      showToast({ message: 'Could not delete account right now. Try again online.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SheetHeader label="Account & Sync" onClose={close} />
      <ScrollView
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg,
            paddingBottom: Math.max(insets.bottom, primitives.spacing.xl) + primitives.spacing.lg,
          },
        ]}
      >
        {!configured ? (
          <ElevatedCard style={[styles.block, { backgroundColor: colorScheme.surfaceContainer }]}>
            <Text style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}>
              Offline-only build
            </Text>
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
              Cloud accounts and sync are not configured in this build. Your guidebook, topos, and outdoor/indoor logs stay 100% offline on this device.
            </Text>
            <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
              Pending outbox items: {pendingCount}
              {failedCount ? ` · ${failedCount} failed` : ''}
            </Text>
          </ElevatedCard>
        ) : signedInEmail ? (
          <ElevatedCard style={[styles.block, { backgroundColor: colorScheme.surfaceContainer }]}>
            <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
              Signed in as
            </Text>
            <Text style={[m3Typography.titleLarge, { color: colorScheme.onSurface }]}>
              {signedInEmail}
            </Text>
            {loadFailed ? (
              <InstrumentButton testID="account-reload-btn" label="Load profile again" onPress={reload} />
            ) : null}
            {needsSetup ? (
              <PrimaryButton
                testID="account-setup-btn"
                label="Finish profile setup"
                onPress={() => router.push('/setup')}
              />
            ) : profile?.acceptedTermsAt ? (
              <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
                @{profile.handle} · {profile.isPrivate ? 'Private' : 'Public'} account
              </Text>
            ) : null}
            <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
              Pending sync items: {pendingCount}
              {failedCount ? ` · ${failedCount} failed` : ''}
            </Text>
            <PrimaryButton
              testID="account-sync-btn"
              label={busy ? 'Working...' : 'Sync now'}
              disabled={busy}
              onPress={() => void onSyncNow()}
            />
            {failedCount > 0 ? (
              <InstrumentButton
                testID="account-retry-failed-btn"
                label={`Retry ${failedCount} failed`}
                disabled={busy}
                onPress={() => void onRetryFailed()}
              />
            ) : null}
            <InstrumentButton
              testID="account-signout-btn"
              label="Sign out"
              disabled={busy}
              onPress={() => void onSignOut()}
            />
            <InstrumentButton
              testID="account-delete-btn"
              label="Delete account"
              disabled={busy}
              onPress={() => setConfirmDelete(true)}
            />
            {confirmDelete ? (
              <Confirm
                testID="account-delete-confirm"
                question="Permanently delete your cloud account?"
                detail="Removes your profile, follows, cloud activities, comments, kudos, and uploaded photos. Local logs stay on this device."
                keep="Cancel"
                yes="Delete"
                onKeep={() => setConfirmDelete(false)}
                onYes={() => void onConfirmDelete()}
              />
            ) : null}
          </ElevatedCard>
        ) : (
          <ElevatedCard style={[styles.block, { backgroundColor: colorScheme.surfaceContainer }]}>
            <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
              An account is optional. Sharing, following and sync are not available yet. The guidebook and personal logging always work offline without signing in.
            </Text>
            <TextInput
              testID="account-email-input"
              accessibilityLabel="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="Email address"
              placeholderTextColor={colorScheme.onSurfaceVariant}
              autoCapitalize="none"
              keyboardType="email-address"
              underlineColorAndroid="transparent"
              cursorColor={colorScheme.primary}
              selectionColor={colorScheme.primary}
              style={[
                m3Typography.bodyLarge,
                styles.input,
                m3Shape.medium,
                {
                  borderColor: colorScheme.outlineVariant,
                  color: colorScheme.onSurface,
                  backgroundColor: colorScheme.surfaceContainerHigh,
                },
              ]}
            />
            <TextInput
              testID="account-password-input"
              accessibilityLabel="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Password (8+ characters for sign up)"
              placeholderTextColor={colorScheme.onSurfaceVariant}
              secureTextEntry
              autoCapitalize="none"
              underlineColorAndroid="transparent"
              cursorColor={colorScheme.primary}
              selectionColor={colorScheme.primary}
              style={[
                m3Typography.bodyLarge,
                styles.input,
                m3Shape.medium,
                {
                  borderColor: colorScheme.outlineVariant,
                  color: colorScheme.onSurface,
                  backgroundColor: colorScheme.surfaceContainerHigh,
                },
              ]}
            />
            <PrimaryButton
              testID="account-signin-btn"
              label={busy ? 'Working...' : 'Sign in'}
              disabled={busy}
              onPress={() => void onSignIn()}
            />
            <InstrumentButton
              testID="account-signup-btn"
              label="Create account"
              disabled={busy}
              onPress={() => void onSignUp()}
            />
            <InstrumentButton
              testID="account-magiclink-btn"
              label="Send magic link"
              disabled={busy}
              onPress={() => void onMagicLink()}
            />
            {/* An expired session offline shows this form, with the profile still on the phone. */}
            {profile ? (
              <InstrumentButton
                testID="account-forget-btn"
                label={`Sign out @${profile.handle}`}
                disabled={busy}
                onPress={() => void onSignOut()}
              />
            ) : null}
          </ElevatedCard>
        )}
        {configured ? (
          <InstrumentButton testID="account-legal-btn" label="Terms and privacy" onPress={() => router.push('/legal')} />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  content: { paddingHorizontal: primitives.spacing.lg, gap: primitives.spacing.md },
  block: { gap: primitives.spacing.md },
  input: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.lg,
  },
});
