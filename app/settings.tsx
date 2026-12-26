import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Copy } from 'lucide-react-native';
import { COMMUNITY } from '../src/data';
import { useTheme } from '../src/theme/ThemeProvider';
import { m3Shape } from '../src/theme/shape';
import { m3Typography, primitives, typography } from '../src/theme/tokens';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../src/components/ui/SheetHeader';
import { EmergencyContacts } from '../src/components/field/EmergencyContacts';
import { BackupActions } from '../src/components/logbook/BackupActions';
import { GradeConverter } from '../src/components/field/GradeConverter';
import { TopAnchorDiagrams } from '../src/components/field/TopAnchorDiagrams';
import { Body, LinkChip, Section, instagramUrl } from '../src/components/field/parts';
import { InstrumentButton } from '../src/components/ui/Primitives';

/** Form sheet (see app/_layout.tsx). Open with /settings. */
export default function SettingsScreen() {
  const { scrollRate, colorScheme, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const attr = COMMUNITY.guidebookAttribution;
  const anchors = COMMUNITY.topAnchorSetup;

  const copyChannel = async (label: string, value: string) => {
    try {
      const copied = await Clipboard.setStringAsync(value);
      if (!copied) {
        showToast({ message: `Could not copy ${label}` });
        return;
      }
    } catch {
      showToast({ message: `Could not copy ${label}` });
      return;
    }
    void Haptics.selectionAsync().catch(() => {});
    showToast({ message: `Copied ${label}` });
  };

  return (
    <View style={[styles.sheet, { backgroundColor: colorScheme.surfaceContainerLow }]}>
      <SheetHeader label="Settings & Safety" onClose={() => router.dismiss()} />
      <ScrollView
        decelerationRate={scrollRate}
        nestedScrollEnabled
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs,
            paddingBottom: Math.max(insets.bottom, primitives.spacing.xl) + primitives.spacing.lg,
          },
        ]}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      >
        <Section title="Preferences & Grades">
          <GradeConverter />
        </Section>

        <Section title="Logbook backup">
          <BackupActions />
        </Section>

        <Section title="Account & Sync" note="Optional">
          <View style={styles.anchorsBlock}>
            <Body muted>Sign in to share your logs, or manage your account. Following is not available yet. Offline guidebook always works without an account.</Body>
            <View style={styles.boltRow}>
              <InstrumentButton
                testID="open-account"
                label="Account & sync"
                onPress={() => router.push('/account')}
              />
            </View>
          </View>
        </Section>

        <Section
          title="Emergency"
          note="Tap to dial"
          collapsible
          defaultOpen
          testID="settings-emergency"
        >
          <EmergencyContacts contacts={COMMUNITY.emergencyContacts} />
        </Section>

        <Section
          title="Top Anchors"
          collapsible
          testID="settings-anchors"
        >
          <View style={styles.anchorsBlock}>
            <Body>{anchors.summary}</Body>
            <TopAnchorDiagrams setupTypes={anchors.setupTypes} />
            {anchors.guidance.map((g) => (
              <Body key={g}>{g}</Body>
            ))}
            <View style={styles.boltRow}>
              <LinkChip label={anchors.badBoltReport.label} url={anchors.badBoltReport.url} />
            </View>
          </View>
        </Section>

        <Section
          title="Credits & Support"
          collapsible
          testID="settings-credits"
        >
          <View style={styles.creditsBlock}>
            <Text style={[m3Typography.titleMedium, { color: colorScheme.onSurface }]}>
              {attr.title} ({attr.edition})
            </Text>
            <Text style={[typography.specMono, { color: colorScheme.onSurfaceVariant }]}>
              {attr.author} · {attr.organization}
            </Text>
            <Body muted>{COMMUNITY.donations.summary}</Body>
            <Body muted>{COMMUNITY.donations.purpose}</Body>

            <View style={styles.linksRow}>
              <LinkChip label="CRCC Website" url={attr.website} />
              {attr.instagram.map((handle) => (
                <LinkChip key={handle} label={handle} url={instagramUrl(handle)} />
              ))}
            </View>

            <View style={styles.channels}>
              {COMMUNITY.donations.channels.map((ch) => (
                <Pressable
                  key={ch.label}
                  testID={`copy-${ch.label.toLowerCase().replace(/\s+/g, '-')}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Copy ${ch.label}: ${ch.accountIdentifier}`}
                  onPress={() => void copyChannel(ch.label, ch.accountIdentifier)}
                  style={({ pressed }) => [
                    styles.channelRow,
                    {
                      borderColor: colorScheme.outlineVariant,
                      backgroundColor: pressed
                        ? colorScheme.surfaceContainerHigh
                        : colorScheme.surfaceContainer,
                    },
                  ]}
                >
                  <View style={styles.channelMain}>
                    <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]}>
                      {ch.provider}
                    </Text>
                    <Text style={[typography.specMono, { color: colorScheme.onSurface }]}>
                      {ch.accountIdentifier}
                    </Text>
                  </View>
                  <Copy size={18} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
                </Pressable>
              ))}
            </View>
          </View>
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  content: { gap: primitives.spacing.xs },
  anchorsBlock: { gap: primitives.spacing.md },
  boltRow: { flexDirection: 'row', paddingHorizontal: primitives.spacing.lg },
  creditsBlock: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg },
  linksRow: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.xs, marginTop: primitives.spacing.xs },
  channels: { marginTop: primitives.spacing.sm, gap: primitives.spacing.sm },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
    borderWidth: 1,
    ...m3Shape.large,
    gap: primitives.spacing.md,
  },
  channelMain: { flex: 1, gap: 2 },
});
