import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAccount } from '../../state/AccountState';
import { useSharing } from '../../state/SharingState';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { Confirm } from '../logbook/formParts';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';

type Asking = 'start' | 'past' | 'stop' | null;

/** The sharing switch in Account & Sync. */
export function SharingSection() {
  const { colorScheme } = useTheme();
  const { available, sharing, includesPast, removing, sharedCount, waiting, start, sharePast, stop } = useSharing();
  const { profile } = useAccount();
  const [asking, setAsking] = useState<Asking>(null);

  if (!available) return null;

  const muted = [m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }];
  const answer = (action: () => Promise<void>) => () => {
    setAsking(null);
    void action();
  };

  return (
    <View style={styles.root}>
      <Text accessibilityRole="header" style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>
        Sharing from this phone
      </Text>
      <Text testID="sharing-status" style={muted}>
        {sharing
          ? `On. ${sharedCount} ${sharedCount === 1 ? 'log' : 'logs'} shared${waiting ? `, ${waiting} still to send` : ''}.`
          : `Off. Your logs stay on this phone.${removing ? ' Shared copies will be removed when you are online.' : ''}`}
      </Text>

      {sharing ? (
        <>
          <Text style={muted}>
            Public and Followers logs you save are uploaded. Private ones never are.{' '}
            {profile?.isPrivate
              ? 'Your account is private, so only your followers see them. You can remove any in Climbers.'
              : 'Signed-in climbers can see your Public ones, and your followers your Followers ones.'}
          </Text>
          {includesPast ? null : (
            <InstrumentButton testID="sharing-past-btn" label="Share earlier logs too" onPress={() => setAsking('past')} />
          )}
          <InstrumentButton testID="sharing-stop-btn" label="Stop sharing" onPress={() => setAsking('stop')} />
        </>
      ) : (
        <>
          <PrimaryButton testID="sharing-start-btn" label="Start sharing" onPress={() => setAsking('start')} />
          {/* For copies left by an earlier sign-in, another phone or a reinstall. */}
          <InstrumentButton testID="sharing-remove-btn" label="Remove shared logs" onPress={() => setAsking('stop')} />
        </>
      )}

      {asking === 'start' ? (
        <Confirm
          testID="sharing-start-confirm"
          question="Share your new logs?"
          detail="From now on, logs marked Public or Followers are uploaded with their date, place, title, notes and climbs. New logs are marked Followers unless you change it. Private logs stay on this phone."
          keep="Cancel"
          yes="Share"
          onKeep={() => setAsking(null)}
          onYes={answer(start)}
        />
      ) : null}
      {asking === 'past' ? (
        <Confirm
          testID="sharing-past-confirm"
          question="Share earlier logs too?"
          detail="Every log marked Public or Followers is uploaded, including older ones and their notes. Logs never marked count as Followers."
          keep="Cancel"
          yes="Share all"
          onKeep={() => setAsking(null)}
          onYes={answer(sharePast)}
        />
      ) : null}
      {asking === 'stop' ? (
        <Confirm
          testID="sharing-stop-confirm"
          question={sharing ? 'Stop sharing?' : 'Remove shared logs?'}
          detail="Removes all your shared logs from the server, including any sent from another phone. A phone with sharing still on keeps uploading its new logs. The logs on this phone stay."
          keep="Cancel"
          yes={sharing ? 'Stop' : 'Remove'}
          onKeep={() => setAsking(null)}
          onYes={answer(stop)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: primitives.spacing.sm },
});
