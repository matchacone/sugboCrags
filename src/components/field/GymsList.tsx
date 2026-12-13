import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Gym, GymStatus } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography, type ThemeTokens } from '../../theme/tokens';
import { shape } from '../../theme/shape';
import { LinkChip, instagramUrl, isHttpUrl, mapsUrl, urlHost } from './parts';

export const GYM_STATUS_LABEL: Record<GymStatus, string> = {
  open: 'Open',
  'coming-soon': 'Coming soon',
  unverified: 'Unverified',
  closed: 'Closed',
};

export const gymStatusColor = (status: GymStatus, tokens: ThemeTokens): string =>
  status === 'open' ? tokens.accent.sent : status === 'coming-soon' ? tokens.accent.season : tokens.accent.alert;

/** Every gym in gyms.json with its status and links. No hours or prices: those go stale. */
export function GymsList({ gyms }: { gyms: Gym[] }) {
  const { tokens } = useTheme();

  return (
    <View>
      {gyms.map((g) => (
        <View key={g.id} testID={`gym-${g.id}`} style={[styles.gym, { borderTopColor: tokens.border.hairline }]}>
          <View style={styles.head}>
            <Text style={[typography.routeTitle, styles.name, { color: tokens.text.primary }]}>{g.name}</Text>
            <View style={[styles.badge, { borderColor: gymStatusColor(g.status, tokens) }]}>
              <Text testID={`gym-status-${g.id}`} style={[typography.microLabel, { color: gymStatusColor(g.status, tokens) }]}>
                {GYM_STATUS_LABEL[g.status]}
              </Text>
            </View>
          </View>
          <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
            {[...g.disciplines, g.locationSummary].join(' · ').toUpperCase()}
          </Text>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>{g.description}</Text>
          <Text style={[typography.bodyEditorial, styles.small, { color: tokens.text.secondary }]}>{g.address}</Text>
          <View style={styles.links}>
            <LinkChip label="Maps" url={mapsUrl(g.googleMapsQuery)} accessibilityLabel={`${g.name} in Maps`} />
            {g.instagramHandle ? <LinkChip label={g.instagramHandle} url={instagramUrl(g.instagramHandle)} /> : null}
            {g.websiteUrl ? <LinkChip label={urlHost(g.websiteUrl)} url={g.websiteUrl} /> : null}
          </View>
          <View style={styles.sources}>
            <Text style={[typography.microLabel, styles.sourceLabel, { color: tokens.text.secondary }]}>Sources</Text>
            {g.sources.map((s) =>
              isHttpUrl(s) ? (
                <LinkChip key={s} label={urlHost(s)} url={s} accessibilityLabel={`Source: ${urlHost(s)}`} />
              ) : (
                <Text key={s} style={[typography.bodyEditorial, styles.small, { color: tokens.text.secondary }]}>
                  {s}
                </Text>
              ),
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gym: {
    gap: primitives.spacing.sm,
    borderTopWidth: 1,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.lg,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.md },
  name: { flex: 1 },
  badge: { borderWidth: 1, ...shape.tag, paddingHorizontal: 6, paddingVertical: 3 },
  small: { fontSize: 12, lineHeight: 17 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, rowGap: primitives.spacing.md, marginTop: 4 },
  sources: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: primitives.spacing.sm,
    rowGap: primitives.spacing.md,
    marginTop: 4,
  },
  sourceLabel: { marginRight: 4 },
});
