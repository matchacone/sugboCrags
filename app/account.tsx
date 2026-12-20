import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { countPendingOutbox, flushSyncOutbox } from '../src/lib/social-sync';
import { createSupabaseClient, isSupabaseConfigured } from '../src/lib/supabase';
import { shape } from '../src/theme/shape';
import { useTheme } from '../src/theme/ThemeProvider';
import { fonts, primitives, typography } from '../src/theme/tokens';
import { Confirm } from '../src/components/logbook/formParts';
import { InstrumentButton, PrimaryButton } from '../src/components/ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../src/components/ui/SheetHeader';

/** Form sheet (see app/_layout.tsx). Open with /account. */
export default function AccountScreen() {
  const { tokens, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const sqlite = useSQLiteContext();

  const configured = isSupabaseConfigured();
  const client = useMemo(() => (configured ? createSupabaseClient(sqlite) : null), [configured, sqlite]);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    void countPendingOutbox(sqlite)
      .then(setPendingCount)
      .catch(() => {});
  }, [sqlite]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.auth.getUser().then(({ data }) => {
      if (active) setSignedInEmail(data.user?.email ?? null);
    });
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (active) setSignedInEmail(session?.user?.email ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [client]);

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
      const { error } = await client.auth.signUp({ email: trimmed, password });
      if (error) showToast({ message: error.message });
      else showToast({ message: 'Check your email to confirm your account.' });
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
      const { error } = await client.auth.signInWithOtp({ email: trimmed });
      if (error) showToast({ message: error.message });
      else showToast({ message: 'Magic link sent to your email.' });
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

  const onSignOut = async () => {
    if (!client || busy) return;
    setBusy(true);
    try {
      await client.auth.signOut();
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
      await client.auth.signOut();
      setSignedInEmail(null);
      showToast({ message: 'Cloud account deleted.' });
    } catch {
      showToast({ message: 'Could not delete account right now. Try again online.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.sheet, { backgroundColor: tokens.bg.surface }]}>
      <SheetHeader label="Account & Sync" onClose={() => router.dismiss()} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.md,
            paddingBottom: Math.max(insets.bottom, primitives.spacing.xl) + primitives.spacing.lg,
          },
        ]}
      >
        {!configured ? (
          <View style={styles.block}>
            <Text style={[typography.sectionHeader, { color: tokens.text.primary }]}>Offline-only build</Text>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              Cloud accounts and sync are not configured in this build. Your guidebook, topos, and outdoor/indoor logs stay 100% offline on this device.
            </Text>
            <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
              Pending outbox items: {pendingCount}
            </Text>
          </View>
        ) : signedInEmail ? (
          <View style={styles.block}>
            <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>Signed in as</Text>
            <Text style={[typography.sectionHeader, { color: tokens.text.primary }]}>{signedInEmail}</Text>
            <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
              Pending sync items: {pendingCount}
            </Text>
            <PrimaryButton testID="account-sync-btn" label="Sync now" onPress={() => void onSyncNow()} />
            <InstrumentButton testID="account-signout-btn" label="Sign out" onPress={() => void onSignOut()} />
            <InstrumentButton
              testID="account-delete-btn"
              label="Delete account"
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
          </View>
        ) : (
          <View style={styles.block}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              Optional account for following climbers, kudos, comments, and backup sync. The guidebook and personal logging always work offline without signing in.
            </Text>
            <TextInput
              testID="account-email-input"
              value={email}
              onChangeText={setEmail}
              placeholder="Email address"
              placeholderTextColor={tokens.text.secondary}
              autoCapitalize="none"
              keyboardType="email-address"
              style={[
                styles.input,
                shape.control,
                { borderColor: tokens.border.strong, color: tokens.text.primary, backgroundColor: tokens.bg.surfaceRaised },
              ]}
            />
            <TextInput
              testID="account-password-input"
              value={password}
              onChangeText={setPassword}
              placeholder="Password (8+ characters for sign up)"
              placeholderTextColor={tokens.text.secondary}
              secureTextEntry
              autoCapitalize="none"
              style={[
                styles.input,
                shape.control,
                { borderColor: tokens.border.strong, color: tokens.text.primary, backgroundColor: tokens.bg.surfaceRaised },
              ]}
            />
            <PrimaryButton testID="account-signin-btn" label="Sign in" onPress={() => void onSignIn()} />
            <InstrumentButton testID="account-signup-btn" label="Create account" onPress={() => void onSignUp()} />
            <InstrumentButton testID="account-magiclink-btn" label="Send magic link" onPress={() => void onMagicLink()} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  content: { paddingHorizontal: primitives.spacing.lg },
  block: { gap: primitives.spacing.md },
  input: {
    minHeight: 48,
    borderWidth: 1,
    paddingHorizontal: primitives.spacing.md,
    fontFamily: fonts.regular,
    fontSize: 15,
  },
});
