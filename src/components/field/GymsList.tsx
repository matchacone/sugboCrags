import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Gym, GymStatus } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography, type ThemeTokens } from '../../theme/tokens';
import { shape } from '../../theme/shape';
import { LinkChip, instagramUrl, mapsUrl } from './parts';

export const GYM_STATUS_LABEL: Record<GymStatus, string> = {
  open: 'Open',
  'coming-soon': 'Coming soon',
  unverified: 'Unverified',
  closed: 'Closed',
};

const statusColor = (status: GymStatus, tokens: ThemeTokens): string =>
  status === 'open' ? tokens.accent.sent : status === 'coming-soon' ? tokens.accent.season : tokens.accent.alert;

const isUrl = (s: string) => /^https?:\/\//.test(s);
const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] ?? url;

/** Every gym in gyms.json with its status and links. No hours or prices: those go stale. */
export function GymsList({ gyms }: { gyms: Gym[] }) {
  const { tokens } = useTheme();

  return (
    <View>
      {gyms.map((g) => (
        <View key={g.id} testID={`gym-${g.id}`} style={[styles.gym, { borderTopColor: tokens.border.hairline }]}>
          <View style={styles.head}>
            <Text style={[typography.routeTitle, styles.name, { color: tokens.text.primary }]}>{g.name}</Text>
            <View style={[styles.badge, { borderColor: statusColor(g.status, tokens) }]}>
              <Text testID={`gym-status-${g.id}`} style={[typography.microLabel, { color: statusColor(g.status, tokens) }]}>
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
            {g.websiteUrl ? <LinkChip label={host(g.websiteUrl)} url={g.websiteUrl} /> : null}
          </View>
          <View style={styles.sources}>
            <Text style={[typography.microLabel, styles.sourceLabel, { color: tokens.text.secondary }]}>Sources</Text>
            {g.sources.map((s) =>
              isUrl(s) ? (
                <LinkChip key={s} label={host(s)} url={s} accessibilityLabel={`Source: ${host(s)}`} />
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
