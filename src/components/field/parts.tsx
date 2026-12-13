import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import * as Linking from 'expo-linking';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { shape } from '../../theme/shape';

/** Open a tel:, mailto: or https: link in the system handler. Returns false if nothing could open it. */
export async function openLink(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

export const isHttpUrl = (s: string) => /^https?:\/\//.test(s);
export const urlHost = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] ?? url;
export const mapsUrl = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
export const instagramUrl = (handle: string) => `https://www.instagram.com/${handle.replace(/^@/, '')}/`;

/**
 * Titled block on the Field screen. `collapsible` sections start closed behind a tappable header
 * unless `defaultOpen` is set.
 * `onLayout` reports where the section sits so the screen can scroll to it.
 */
export function Section({
  title,
  note,
  children,
  collapsible = false,
  defaultOpen = false,
  onLayout,
  testID,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
  testID?: string;
}) {
  const { tokens } = useTheme();
  const [open, setOpen] = useState(!collapsible || defaultOpen);
  const Chevron = open ? ChevronUp : ChevronDown;

  const heading = (
    <Text
      accessibilityRole={collapsible ? undefined : 'header'}
      style={[typography.sectionHeader, styles.sectionTitle, { color: tokens.text.primary }]}
    >
      {title}
    </Text>
  );

  return (
    <View style={styles.section} onLayout={onLayout} testID={testID}>
      {collapsible ? (
        <Pressable
          testID={testID ? `${testID}-toggle` : undefined}
          onPress={() => setOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={note ? `${title}, ${note}` : title}
          accessibilityState={{ expanded: open }}
          style={({ pressed }) => [
            styles.sectionHead,
            styles.sectionToggle,
            !open && styles.sectionClosed,
            pressed && { backgroundColor: tokens.bg.surfaceRaised },
          ]}
        >
          {heading}
          {note ? <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>{note}</Text> : null}
          <Chevron size={20} strokeWidth={1.5} color={tokens.text.secondary} />
        </Pressable>
      ) : (
        <View style={styles.sectionHead}>
          {heading}
          {note ? <Text style={[typography.microLabel, { color: tokens.text.secondary }]}>{note}</Text> : null}
        </View>
      )}
      {open ? children : null}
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
  sectionToggle: { minHeight: 48, alignItems: 'center' },
  sectionClosed: { marginBottom: 0 },
  sectionTitle: { flex: 1, paddingTop: 2 },
  body: { paddingHorizontal: primitives.spacing.lg },
  link: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    ...shape.control,
    paddingHorizontal: primitives.spacing.md,
  },
});
