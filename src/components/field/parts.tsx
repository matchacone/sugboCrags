import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Linking from 'expo-linking';
import { ExternalLink } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';

/** Open a tel:, mailto: or https: link in the system handler. Returns false if nothing could open it. */
export async function openLink(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

export const mapsUrl = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
export const instagramUrl = (handle: string) => `https://www.instagram.com/${handle.replace(/^@/, '')}/`;

export function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  const { tokens } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text accessibilityRole="header" style={[typography.sectionHeader, styles.sectionTitle, { color: tokens.text.primary }]}>
          {title}
        </Text>
        {note ? <Text style={[typography.microLabel, { color: tokens.text.muted }]}>{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function Body({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  const { tokens } = useTheme();
  return (
    <Text style={[typography.bodyEditorial, styles.body, { color: muted ? tokens.text.secondary : tokens.text.primary }]}>
      {children}
    </Text>
  );
}

/** Small outlined link that leaves the app (needs signal). */
export function LinkChip({ label, url, accessibilityLabel }: { label: string; url: string; accessibilityLabel?: string }) {
  const { tokens, showToast } = useTheme();
  return (
    <Pressable
      onPress={async () => {
        if (!(await openLink(url))) showToast({ message: 'Could not open that link.' });
      }}
      hitSlop={LINK_SLOP}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.link,
        { borderColor: tokens.border.strong, backgroundColor: pressed ? tokens.bg.surfaceRaised : 'transparent' },
      ]}
    >
      <Text style={[typography.microLabel, { color: tokens.text.secondary }]} numberOfLines={1}>
        {label}
      </Text>
      <ExternalLink size={12} strokeWidth={1.5} color={tokens.text.secondary} />
    </Pressable>
  );
}

const LINK_SLOP = { top: 4, bottom: 4 };

const styles = StyleSheet.create({
  section: { marginTop: primitives.spacing.xxl + primitives.spacing.sm },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    marginBottom: primitives.spacing.md,
  },
  sectionTitle: { flex: 1, paddingTop: 2 },
  body: { paddingHorizontal: primitives.spacing.lg },
  link: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: primitives.radius.instrument,
    paddingHorizontal: primitives.spacing.md,
  },
});
