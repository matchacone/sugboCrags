import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight } from 'lucide-react-native';
import { getListedRoute, referenceGrade, referenceSpecs } from '../../lib/route-list';
import { useTheme } from '../../theme/ThemeProvider';
import { m3Typography, primitives, typography } from '../../theme/tokens';
import { LinkChip } from '../field/parts';
import { FilledButton, OutlinedButton } from '../ui/M3';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { GradeBadge } from './GradeBadge';

/** Route sheet for a reference route (SPEC §5.6.2): what theCrag states, and nothing we have not got. */
export function RegionalRouteSheet({
  routeId,
  onLog,
  onOpenCrag,
  onClose,
}: {
  routeId: string;
  onLog: () => void;
  /** Left out when the sheet was opened from the crag page. */
  onOpenCrag?: (cragId: string, wallId: string) => void;
  onClose: () => void;
}) {
  const { colorScheme, gradeSystem } = useTheme();
  const insets = useSafeAreaInsets();
  const listed = getListedRoute(routeId);
  const route = listed?.reference;

  if (!listed || !route) {
    return (
      <View style={styles.sheet}>
        <SheetHeader label="Route" onClose={onClose} />
        <Text style={[m3Typography.bodyMedium, styles.missing, { color: colorScheme.onSurfaceVariant }]}>
          Route not found.
        </Text>
      </View>
    );
  }

  const grade = referenceGrade(route, gradeSystem);
  const specs = [grade ? '' : 'Grade not listed', referenceSpecs(route)].filter(Boolean).join(' · ');

  return (
    <View style={styles.sheet}>
      <SheetHeader label={[listed.cragName, listed.wallName].filter(Boolean).join(' · ')} onClose={onClose} />
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={styles.content}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      >
        <Text accessibilityRole="header" style={[typography.sectionHeader, { color: colorScheme.onSurface }]}>
          {listed.name}
        </Text>
        <View style={styles.gradeRow}>
          <GradeBadge label={grade} band={listed.band} large />
          <Text style={[typography.specMono, styles.flex, { color: colorScheme.onSurfaceVariant }]}>{specs}</Text>
        </View>
        <Text style={[m3Typography.bodyMedium, { color: colorScheme.onSurfaceVariant }]}>
          Listed on theCrag, not checked by SugboCrags. Look there for hazard notes, and ask local climbers before you
          climb.
        </Text>
        <View style={styles.links}>
          <LinkChip label="View on theCrag" url={route.url} />
        </View>
        {onOpenCrag ? (
          <OutlinedButton
            testID="regional-open-crag"
            label={`About ${listed.cragName}`}
            icon={<ChevronRight size={16} strokeWidth={2} color={colorScheme.onSurface} />}
            onPress={() => onOpenCrag(listed.cragId, listed.wallId)}
          />
        ) : null}
      </ScrollView>
      <View
        style={[
          styles.footer,
          {
            borderTopColor: colorScheme.outlineVariant,
            paddingBottom: Math.max(insets.bottom, primitives.spacing.md),
          },
        ]}
      >
        <FilledButton testID="regional-log" label="Log climb" onPress={onLog} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  flex: { flex: 1 },
  missing: { padding: primitives.spacing.xl, paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xl },
  content: {
    gap: primitives.spacing.lg,
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs,
    paddingHorizontal: primitives.spacing.lg,
    paddingBottom: primitives.spacing.xl,
  },
  gradeRow: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.md },
  links: { flexDirection: 'row' },
  footer: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.md,
    borderTopWidth: 1,
  },
});
