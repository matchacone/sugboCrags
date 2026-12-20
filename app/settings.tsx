import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Copy } from 'lucide-react-native';
import { COMMUNITY } from '../src/data';
import { useTheme } from '../src/theme/ThemeProvider';
import { primitives, typography } from '../src/theme/tokens';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../src/components/ui/SheetHeader';
import { EmergencyContacts } from '../src/components/field/EmergencyContacts';
import { BackupActions } from '../src/components/logbook/BackupActions';
import { GradeConverter } from '../src/components/field/GradeConverter';
import { TopAnchorDiagrams } from '../src/components/field/TopAnchorDiagrams';
import { Body, LinkChip, Section, instagramUrl } from '../src/components/field/parts';
import { InstrumentButton } from '../src/components/ui/Primitives';

/** Form sheet (see app/_layout.tsx). Open with /settings. */
export default function SettingsScreen() {
  const { scrollRate, tokens, showToast } = useTheme();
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
    <View style={[styles.sheet, { backgroundColor: tokens.bg.surface }]}>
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
            <Body muted>Sign in to sync logs and follow climbers, or manage account deletion. Offline guidebook always works without an account.</Body>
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
            <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>
              {attr.title} ({attr.edition})
            </Text>
            <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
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

            <View style={[styles.channels, { borderBottomColor: tokens.border.hairline }]}>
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
                      borderTopColor: tokens.border.hairline,
                      backgroundColor: pressed ? tokens.bg.surfaceRaised : 'transparent',
                    },
                  ]}
                >
                  <View style={styles.channelMain}>
                    <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>
                      {ch.provider}
                    </Text>
                    <Text style={[typography.specMono, { color: tokens.text.primary }]}>
                      {ch.accountIdentifier}
                    </Text>
                  </View>
                  <Copy size={16} strokeWidth={1.6} color={tokens.text.secondary} />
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
  channels: { marginTop: primitives.spacing.sm, borderBottomWidth: 1 },
  channelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingVertical: primitives.spacing.sm,
    borderTopWidth: 1,
    gap: primitives.spacing.md,
  },
  channelMain: { flex: 1, gap: 2 },
});
