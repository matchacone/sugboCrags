import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ReportReason } from '../../lib/social-types';
import { useCommunity } from '../../state/CommunityState';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { ChipWrap, Confirm, Input } from '../logbook/formParts';
import { FilterChip } from '../ui/M3';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';

const REASONS: Record<ReportReason, string> = {
  spam: 'Spam',
  harassment: 'Harassment',
  inappropriate: 'Inappropriate',
  misleading: 'Misleading',
  other: 'Other',
};

/** Report and block, for another climber's post or page. */
export function ModerationActions({
  target,
  climber,
  onBlocked,
}: {
  target: { type: 'activity' | 'profile'; id: string };
  climber: { id: string; handle: string };
  onBlocked: () => void;
}) {
  const { colorScheme, showToast } = useTheme();
  const { report, block } = useCommunity();
  const [open, setOpen] = useState<'report' | 'block' | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const onSend = async () => {
    if (!reason || busy) return;
    setBusy(true);
    const sent = await report(target, reason, details);
    setBusy(false);
    if (sent) {
      setOpen(null);
      setReason(null);
      setDetails('');
    }
    showToast({ message: sent ? 'Report sent.' : 'Could not send. Check your connection.' });
  };

  const onBlock = async () => {
    setOpen(null);
    if (await block(climber.id)) {
      showToast({ message: `Blocked @${climber.handle}` });
      onBlocked();
    } else {
      showToast({ message: 'Could not block. Check your connection.' });
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <InstrumentButton
          testID="report-btn"
          label="Report"
          compact
          active={open === 'report'}
          onPress={() => setOpen(open === 'report' ? null : 'report')}
        />
        <InstrumentButton testID="block-btn" label={`Block @${climber.handle}`} compact onPress={() => setOpen('block')} />
      </View>

      {open === 'report' ? (
        <View testID="report-panel" style={styles.root}>
          <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>Why are you reporting this?</Text>
          <ChipWrap>
            {(Object.keys(REASONS) as ReportReason[]).map((key) => (
              <FilterChip
                key={key}
                testID={`report-reason-${key}`}
                label={REASONS[key]}
                selected={reason === key}
                onPress={() => setReason(key)}
              />
            ))}
          </ChipWrap>
          <Input label="Details (optional)" placeholder="Details (optional)" value={details} onChangeText={setDetails} maxLength={500} multiline />
          <PrimaryButton testID="report-send" label={busy ? 'Sending…' : 'Send report'} disabled={!reason || busy} onPress={() => void onSend()} />
        </View>
      ) : null}

      {open === 'block' ? (
        <Confirm
          testID="block-confirm"
          question={`Block @${climber.handle}?`}
          detail="Neither of you will see the other. You can unblock in Account & Sync."
          keep="Cancel"
          yes="Block"
          onKeep={() => setOpen(null)}
          onYes={() => void onBlock()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: primitives.spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm },
});
