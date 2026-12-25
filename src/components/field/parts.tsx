import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import * as Linking from 'expo-linking';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives } from '../../theme/tokens';
import { m3Shape } from '../../theme/shape';
import { TOUCH_TARGET_MIN } from '../../theme/layout';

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

/** Open native maps (Apple Maps on iOS, geo: on Android, Google Maps web fallback). */
export async function openDirections(
  query: string,
  showToast: (payload: { message: string }) => void,
): Promise<void> {
  if (Platform.OS === 'ios' && (await openLink('https://maps.apple.com/?q=' + encodeURIComponent(query)))) return;
  if (Platform.OS === 'android' && (await openLink('geo:0,0?q=' + encodeURIComponent(query)))) return;
  if (!(await openLink(mapsUrl(query)))) {
    showToast({ message: 'Could not open maps. Search for ' + query });
  }
}

/**
 * Titled M3 section block. `collapsible` sections start closed behind a 48dp tappable header
 * unless `defaultOpen` is set.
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
  const { colorScheme } = useTheme();
  const [open, setOpen] = useState(!collapsible || defaultOpen);
  const Chevron = open ? ChevronUp : ChevronDown;

  const heading = (
    <Text
      accessibilityRole={collapsible ? undefined : 'header'}
      style={[m3Typography.titleLarge, styles.sectionTitle, { color: colorScheme.onSurface }]}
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
            pressed && { backgroundColor: colorScheme.surfaceContainerHigh },
          ]}
        >
          {heading}
          {note ? (
            <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
              {note}
            </Text>
          ) : null}
          <Chevron size={20} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
        </Pressable>
      ) : (
        <View style={styles.sectionHead}>
          {heading}
          {note ? (
            <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurfaceVariant }]}>
              {note}
            </Text>
          ) : null}
        </View>
      )}
      {open ? children : null}
    </View>
  );
}

export function Body({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  const { colorScheme } = useTheme();
  return (
    <Text
      style={[
        m3Typography.bodyMedium,
        styles.body,
        { color: muted ? colorScheme.onSurfaceVariant : colorScheme.onSurface },
      ]}
    >
      {children}
    </Text>
  );
}

/** M3 AssistChip link that leaves the app (needs signal). 40dp + 4dp vertical hitSlop = 48dp target. */
export function LinkChip({ label, url, accessibilityLabel }: { label: string; url: string; accessibilityLabel?: string }) {
  const { colorScheme, showToast } = useTheme();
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
        {
          borderColor: colorScheme.outlineVariant,
          backgroundColor: pressed
            ? colorScheme.surfaceContainerHighest
            : colorScheme.surfaceContainerHigh,
        },
      ]}
    >
      <Text style={[m3Typography.labelMedium, { color: colorScheme.onSurface }]} numberOfLines={1}>
        {label}
      </Text>
      <ExternalLink size={13} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
    </Pressable>
  );
}

/** Compact, low-emphasis citation link for source footers (distinct from primary action pills). */
export function SourceLink({
  label,
  url,
  accessibilityLabel,
}: {
  label: string;
  url: string;
  accessibilityLabel?: string;
}) {
  const { colorScheme, showToast } = useTheme();
  return (
    <Pressable
      onPress={async () => {
        if (!(await openLink(url))) showToast({ message: 'Could not open that link.' });
      }}
      hitSlop={SOURCE_SLOP}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.sourceLink,
        {
          borderColor: colorScheme.outlineVariant,
          backgroundColor: pressed ? colorScheme.surfaceContainerHigh : 'transparent',
        },
      ]}
    >
      <Text style={[m3Typography.labelSmall, { color: colorScheme.onSurfaceVariant }]} numberOfLines={1}>
        {label}
      </Text>
      <ExternalLink size={11} strokeWidth={1.75} color={colorScheme.onSurfaceVariant} />
    </Pressable>
  );
}

const LINK_SLOP = { top: 4, bottom: 4 };
const SOURCE_SLOP = { top: 8, bottom: 8 };

const styles = StyleSheet.create({
  section: { marginTop: primitives.spacing.xl },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    marginBottom: primitives.spacing.md,
  },
  sectionToggle: { minHeight: TOUCH_TARGET_MIN, alignItems: 'center' },
  sectionClosed: { marginBottom: 0 },
  sectionTitle: { flex: 1 },
  body: { paddingHorizontal: primitives.spacing.lg },
  link: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    ...m3Shape.full,
    paddingHorizontal: primitives.spacing.md,
  },
  sourceLink: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    ...m3Shape.small,
    paddingHorizontal: primitives.spacing.sm + 2,
  },
});
