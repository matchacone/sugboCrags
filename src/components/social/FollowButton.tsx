import React, { useState } from 'react';
import type { ClimberProfile } from '../../lib/social-types';
import { useCommunity } from '../../state/CommunityState';
import { useTheme } from '../../theme/ThemeProvider';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';

/** Follow, ask to follow, or end it. */
export function FollowButton({ climber }: { climber: ClimberProfile }) {
  const { showToast } = useTheme();
  const { followStatus, followsLoaded, loading, refresh, follow, unfollow } = useCommunity();
  const [busy, setBusy] = useState(false);
  const status = followStatus(climber.id);
  const testID = `follow-${climber.handle}`;

  const onPress = async () => {
    setBusy(true);
    const done = await (status ? unfollow(climber.id) : follow(climber));
    setBusy(false);
    if (!done) showToast({ message: 'Could not update. Check your connection.' });
  };

  // Not knowing whether they are followed already, offer only to look again.
  if (!followsLoaded) {
    return loading ? null : (
      <InstrumentButton testID={`${testID}-retry`} label="Could not load. Try again" compact onPress={refresh} />
    );
  }

  if (status) {
    return (
      <InstrumentButton
        testID={testID}
        label={status === 'pending' ? 'Requested' : 'Following'}
        accessibilityLabel={status === 'pending' ? `Cancel request to @${climber.handle}` : `Unfollow @${climber.handle}`}
        compact
        disabled={busy}
        onPress={() => void onPress()}
      />
    );
  }
  return (
    <PrimaryButton
      testID={testID}
      label={climber.isPrivate ? 'Ask to follow' : 'Follow'}
      disabled={busy}
      onPress={() => void onPress()}
    />
  );
}
