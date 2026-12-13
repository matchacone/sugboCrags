import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { GYMS, PHILIPPINES } from '../../data';
import { ISLAND_GROUPS, PH_REGIONS, islandGroupOf } from '../../data/regions';
import type { Gym, IslandGroup, PhRegion, SourceConfidence } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { GymsList } from './GymsList';

/** A gym from either dataset. Cebu entries (gyms.json) record no source confidence. */
export type DirectoryGym = Gym & { region: PhRegion; confidence?: SourceConfidence };

/** Cebu's gyms.json and the nationwide philippines.json as one list. The files stay separate. */
export const ALL_GYMS: readonly DirectoryGym[] = [
  ...GYMS.gyms.map((g) => ({ ...g, region: 'Central Visayas' as const })),
  ...PHILIPPINES.gyms,
];

/** The older of the two review dates, so the section never claims to be fresher than either list. */
export const GYMS_CHECKED = [GYMS.lastReviewed, PHILIPPINES.lastReviewed].sort()[0] ?? GYMS.lastReviewed;

/** Gyms per island group, ordered by region then name. Empty groups are left out. */
export function groupGymsByIsland(gyms: readonly DirectoryGym[]): { islandGroup: IslandGroup; gyms: DirectoryGym[] }[] {
  return ISLAND_GROUPS.map((islandGroup) => ({
    islandGroup,
    gyms: gyms
      .filter((g) => islandGroupOf(g.region) === islandGroup)
      .sort((a, b) => PH_REGIONS.indexOf(a.region) - PH_REGIONS.indexOf(b.region) || a.name.localeCompare(b.name)),
  })).filter((group) => group.gyms.length > 0);
}

const GYM_GROUPS = groupGymsByIsland(ALL_GYMS);

/** Every catalogued gym, grouped by island group. Groups start closed. */
export function NationwideGyms() {
  const { tokens } = useTheme();

  return (
    <View testID="nationwide-gyms" style={styles.wrap}>
      <Text style={[typography.bodyEditorial, styles.intro, { color: tokens.text.secondary }]}>
        Unverified gyms come from undated listings. Check before you travel.
      </Text>
      {GYM_GROUPS.map((group) => (
        <Group key={group.islandGroup} {...group} />
      ))}
    </View>
  );
}

function Group({ islandGroup, gyms }: { islandGroup: IslandGroup; gyms: DirectoryGym[] }) {
  const { tokens } = useTheme();
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <View testID={`gym-group-${islandGroup}`}>
      <Pressable
        testID={`gym-group-${islandGroup}-toggle`}
        onPress={() => setOpen((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={`${islandGroup}, ${gyms.length} ${gyms.length === 1 ? 'gym' : 'gyms'}`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => [
          styles.toggle,
          { borderTopColor: tokens.border.hairline },
          pressed && { backgroundColor: tokens.bg.surfaceRaised },
        ]}
      >
        <Text style={[typography.routeTitle, styles.flex, { color: tokens.text.primary }]}>
          {`${islandGroup} · ${gyms.length}`}
        </Text>
        <Chevron size={20} strokeWidth={1.5} color={tokens.text.secondary} />
      </Pressable>

      {open
        ? gyms.map((g) => (
            <View key={g.id}>
              {/* The shared row as it is, one gym at a time, with its city, region and any source confidence under it. */}
              <GymsList gyms={[g]} />
              <Text testID={`gym-detail-${g.id}`} style={[typography.specMono, styles.detail, { color: tokens.text.secondary }]}>
                {[g.city, g.region, g.confidence ? `Source confidence: ${g.confidence}` : '']
                  .filter(Boolean)
                  .join(' · ')
                  .toUpperCase()}
              </Text>
            </View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: primitives.spacing.sm },
  flex: { flex: 1 },
  intro: {
    paddingHorizontal: primitives.spacing.lg,
    marginBottom: primitives.spacing.md,
    fontSize: 13,
    lineHeight: 19,
  },
  toggle: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    borderTopWidth: 1,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
  },
  // Pulls the line up into the row's bottom padding so it reads as part of that gym.
  detail: {
    marginTop: primitives.spacing.sm - primitives.spacing.lg,
    paddingHorizontal: primitives.spacing.lg,
    paddingBottom: primitives.spacing.lg,
  },
});
