import React, { useCallback, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EditProfileForm, type ProfileFormValues } from '../src/components/social/EditProfileModal';
import { StateView } from '../src/components/ui/M3';
import { SheetHeader } from '../src/components/ui/SheetHeader';
import { useAccount } from '../src/state/AccountState';
import { useSocial } from '../src/state/SocialState';
import { useTheme } from '../src/theme/ThemeProvider';
import { primitives } from '../src/theme/tokens';

/** First-time profile setup. Open with /setup. */
export default function SetupScreen() {
  const { colorScheme, showToast } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { userId, profile, needsSetup, loadFailed, reload, saveProfile } = useAccount();
  const { viewer } = useSocial();
  const dismissPickerRef = useRef<(() => boolean) | null>(null);
  // Stays true while saving finishes the setup, so the form does not give way before it closes.
  const [started, setStarted] = useState(false);
  if (needsSetup && !started) setStarted(true);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Android Back leaves an open picker before it leaves the screen.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (dismissPickerRef.current?.()) return true;
        // A link can open this with no screen underneath; Back would leave the app.
        if (router.canGoBack()) return false;
        router.replace('/');
        return true;
      });
      return () => sub.remove();
    }, [router]),
  );

  if (!userId || !profile || !(needsSetup || started)) {
    const state = profile?.acceptedTermsAt
      ? { title: 'Your profile is set up', description: 'Change it with Edit on your Profile.' }
      : loadFailed
        ? { title: 'Could not load your profile', description: 'Check your connection and try again.' }
        : userId
          ? { title: 'Loading your profile', description: 'This needs a connection.' }
          : { title: 'Sign in first', description: 'Sign in from Settings, then Account & Sync, while online.' };
    return (
      <View style={[styles.screen, { backgroundColor: colorScheme.surface, paddingTop: insets.top }]}>
        <SheetHeader label="Set up your profile" onClose={close} showHandle={false} glass={false} />
        <View style={styles.empty}>
          <StateView
            variant="empty"
            {...state}
            actionLabel={loadFailed ? 'Try again' : undefined}
            onAction={loadFailed ? reload : undefined}
          />
        </View>
      </View>
    );
  }

  // Start from what was typed on this phone, then the server, leaving its placeholders blank.
  const initial = {
    ...viewer,
    displayName:
      viewer.displayName !== 'You' ? viewer.displayName : profile.displayName === 'Climber' ? '' : profile.displayName,
    handle: viewer.handle !== 'you' ? viewer.handle : profile.handle.startsWith('climber_') ? '' : profile.handle,
    bio: viewer.bio ?? profile.bio,
    homeRegion: viewer.homeRegion ?? profile.homeRegion,
    homeGymId: viewer.homeGymId ?? profile.homeGymId,
    homeCragId: viewer.homeCragId ?? profile.homeCragId,
  };

  const onSave = async ({ isPrivate = false, ...values }: ProfileFormValues) => {
    const message = await saveProfile({ ...values, isPrivate }, true);
    if (!message) showToast({ message: 'Profile saved.' });
    return message;
  };

  return (
    <EditProfileForm
      profile={initial}
      account={{ isPrivate: profile.isPrivate }}
      setup={{ onReadTerms: () => router.push('/legal') }}
      dismissPickerRef={dismissPickerRef}
      onClose={close}
      onSave={onSave}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  empty: { padding: primitives.spacing.lg },
});
