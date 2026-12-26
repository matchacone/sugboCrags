import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives } from '../../theme/tokens';
import { GlassSurface } from '../ui/Glass';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SheetHeader } from '../ui/SheetHeader';

interface FilterSheetProps {
  title: string;
  matchCount: number;
  /** Shown only when this sheet has something to clear. */
  onReset?: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

/** Bottom sheet shared by the Crag, Grade and Filters controls. Choices apply at once, behind it. */
export function FilterModal({ visible, ...sheet }: FilterSheetProps & { visible: boolean }) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={sheet.onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* The modal is its own window and can reach behind the navigation bar when the screen does not. */}
      <SafeAreaProvider>
        <FilterSheet {...sheet} />
      </SafeAreaProvider>
    </Modal>
  );
}

function FilterSheet({
  title,
  matchCount,
  onReset,
  onClose,
  children,
}: FilterSheetProps) {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <Pressable
        testID="filters-scrim"
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close filters"
        style={[styles.scrim, { backgroundColor: tokens.bg.scrimTop }]}
      />
      {/* The whole sheet is one sheet of glass over the list, so its header stays plain. */}
      <GlassSurface testID="filters-sheet" edge="top" thick style={styles.sheet}>
        <SheetHeader
          showHandle
          glass={false}
          label={title}
          onClose={onClose}
          closeLabel="Close filters"
          action={onReset ? <InstrumentButton label="Clear" onPress={onReset} compact testID="sheet-reset" /> : null}
        />
        <ScrollView contentContainerStyle={styles.panel}>{children}</ScrollView>
        <View
          style={[
            styles.footer,
            { borderTopColor: tokens.border.hairline, paddingBottom: insets.bottom + primitives.spacing.md },
          ]}
        >
          <PrimaryButton
            testID="filters-show"
            label={matchCount === 1 ? 'Show 1 route' : `Show ${matchCount} routes`}
            onPress={onClose}
          />
        </View>
      </GlassSurface>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  // Runs behind the sheet too, so the glass and its rounded corners sit on the dimmed list.
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: { maxHeight: '72%', ...shape.sheetTop },
  panel: {
    gap: primitives.spacing.lg,
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.xs,
    paddingBottom: primitives.spacing.lg,
  },
  footer: { paddingHorizontal: primitives.spacing.lg, paddingTop: primitives.spacing.md, borderTopWidth: 1 },
});
