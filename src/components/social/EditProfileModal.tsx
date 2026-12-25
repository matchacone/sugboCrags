import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISLAND_GROUPS, PH_REGIONS, islandGroupOf } from '../../data/regions';
import type { PhRegion } from '../../data/schema';
import { getCragName, getGymName } from '../../lib/places';
import { createSearch } from '../../lib/search';
import type { ClimberProfile } from '../../lib/social-types';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { CragPicker } from '../logbook/CragPicker';
import { Field, Input, PickerField } from '../logbook/formParts';
import { InstrumentButton, PrimaryButton } from '../ui/Primitives';
import { SearchField } from '../ui/SearchField';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../ui/SheetHeader';
import { GymPicker } from './GymPicker';

type PickerStep = 'region' | 'gym' | 'crag' | null;

const REGION_ITEMS = PH_REGIONS.map((region) => ({
  region,
  islandGroup: islandGroupOf(region),
}));

const searchRegions = createSearch(REGION_ITEMS, (item) => ({
  names: [item.region],
  places: [item.islandGroup],
}));

interface EditProfileProps {
  profile: ClimberProfile;
  onClose: () => void;
  onSave: (patch: {
    displayName: string;
    handle: string;
    bio: string;
    homeRegion?: PhRegion;
    homeGymId?: string;
    homeCragId?: string;
  }) => void;
}

function RegionPicker({
  selected,
  onSelect,
  keyboardHeight,
}: {
  selected?: PhRegion;
  onSelect: (region: PhRegion) => void;
  keyboardHeight: number;
}) {
  const { scrollRate, tokens } = useTheme();
  const [query, setQuery] = useState('');
  const { items, similar } = useMemo(() => searchRegions(query), [query]);

  const groups = useMemo(
    () =>
      ISLAND_GROUPS.map((islandGroup) => ({
        islandGroup,
        regions: items.filter((item) => item.islandGroup === islandGroup),
      })).filter((g) => g.regions.length > 0),
    [items],
  );

  return (
    <ScrollView
      decelerationRate={scrollRate}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
      contentContainerStyle={[
        styles.pickerContent,
        { paddingBottom: primitives.spacing.xxl + keyboardHeight },
      ]}
    >
      <View style={styles.pickerPad}>
        <SearchField
          testID="region-search"
          label="Search regions"
          placeholder="Region or island group"
          value={query}
          onChangeText={setQuery}
        />
        {similar ? (
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            No exact match. Similar names:
          </Text>
        ) : null}
      </View>

      {groups.map((group) => (
        <View key={group.islandGroup}>
          <Text
            accessibilityRole="header"
            style={[typography.microLabel, styles.groupHeader, { color: tokens.text.secondary }]}
          >
            {group.islandGroup}
          </Text>
          {group.regions.map(({ region }) => {
            const isSelected = region === selected;
            return (
              <Pressable
                key={region}
                testID={`pick-region-${region}`}
                onPress={() => onSelect(region)}
                accessibilityRole="button"
                accessibilityLabel={region}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [
                  styles.pickerRow,
                  { borderBottomColor: tokens.border.hairline },
                  (isSelected || pressed) && { backgroundColor: tokens.bg.surfaceRaised },
                ]}
              >
                <Text style={[typography.routeTitle, styles.pickerRowLabel, { color: tokens.text.primary }]}>
                  {region}
                </Text>
                {isSelected ? <Check size={18} strokeWidth={2} color={tokens.text.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}

      {groups.length === 0 ? (
        <Text style={[typography.bodyEditorial, styles.pickerPad, { color: tokens.text.secondary }]}>
          No region matches.
        </Text>
      ) : null}
    </ScrollView>
  );
}

function EditProfileForm({
  profile,
  onClose,
  onSave,
  dismissPickerRef,
}: EditProfileProps & {
  dismissPickerRef: React.MutableRefObject<(() => boolean) | null>;
}) {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const [picker, setPicker] = useState<PickerStep>(null);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [homeRegion, setHomeRegion] = useState<PhRegion | undefined>(profile.homeRegion);
  const [homeGymId, setHomeGymId] = useState<string | undefined>(profile.homeGymId);
  const [homeCragId, setHomeCragId] = useState<string | undefined>(profile.homeCragId);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    dismissPickerRef.current = () => {
      if (!picker) return false;
      setPicker(null);
      return true;
    };
    return () => {
      dismissPickerRef.current = null;
    };
  }, [dismissPickerRef, picker]);

  const homeGymName = getGymName(homeGymId);
  const homeCragName = getCragName(homeCragId);

  const handleSave = () => {
    onSave({
      displayName: displayName.trim() || profile.displayName,
      handle: handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || profile.handle,
      bio: bio.trim(),
      homeRegion,
      homeGymId,
      homeCragId,
    });
    onClose();
  };

  const clearButton = (testID: string, onClear: () => void) => (
    <InstrumentButton
      testID={testID}
      label="Clear"
      compact
      onPress={() => {
        onClear();
        setPicker(null);
      }}
    />
  );

  const renderPickerScreen = (
    label: string,
    clear: { testID: string; onClear: () => void } | undefined,
    content: React.ReactNode,
  ) => (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      <View style={styles.pickerBody}>
        <SheetHeader
          label={label}
          onClose={() => setPicker(null)}
          action={clear ? clearButton(clear.testID, clear.onClear) : undefined}
        />
        {content}
      </View>
    </View>
  );

  if (picker === 'region') {
    return renderPickerScreen(
      'Home region',
      homeRegion ? { testID: 'clear-region-btn', onClear: () => setHomeRegion(undefined) } : undefined,
      <RegionPicker
        selected={homeRegion}
        keyboardHeight={keyboardHeight}
        onSelect={(region) => {
          setHomeRegion(region);
          setPicker(null);
        }}
      />,
    );
  }

  if (picker === 'gym') {
    return renderPickerScreen(
      'Home gym',
      homeGymId ? { testID: 'clear-gym-btn', onClear: () => setHomeGymId(undefined) } : undefined,
      <GymPicker
        selectedId={homeGymId}
        allowCustom={false}
        keyboardHeight={keyboardHeight}
        onSelect={(choice) => {
          setHomeGymId(choice.gymId);
          setPicker(null);
        }}
      />,
    );
  }

  if (picker === 'crag') {
    return renderPickerScreen(
      'Home crag',
      homeCragId ? { testID: 'clear-crag-btn', onClear: () => setHomeCragId(undefined) } : undefined,
      <CragPicker
        selectedId={homeCragId ?? ''}
        keyboardHeight={keyboardHeight}
        emptyMessage="No crag matches."
        onSelect={(cragId) => {
          setHomeCragId(cragId);
          setPicker(null);
        }}
      />,
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      <SheetHeader label="Edit profile" onClose={onClose} glass={false} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.body, { paddingBottom: primitives.spacing.xl + keyboardHeight }]}
      >
        <Field label="Display name">
          <Input
            testID="edit-profile-name"
            label="Display name"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Your name"
          />
        </Field>
        <Field label="Handle">
          <Input
            testID="edit-profile-handle"
            label="Handle"
            value={handle}
            onChangeText={setHandle}
            autoCapitalize="none"
            placeholder="your_handle"
          />
        </Field>
        <Field label="Bio">
          <Input
            testID="edit-profile-bio"
            label="Bio"
            value={bio}
            onChangeText={setBio}
            placeholder="Where you climb, goals, favorite crag..."
            multiline
          />
        </Field>
        <Field label="Home region">
          <PickerField
            testID="edit-profile-region"
            label="Home region"
            value={homeRegion}
            placeholder="Select a region"
            onPress={() => {
              Keyboard.dismiss();
              setPicker('region');
            }}
          />
        </Field>
        <Field label="Home gym">
          <PickerField
            testID="edit-profile-gym"
            label="Home gym"
            value={homeGymName}
            placeholder="Select a gym"
            onPress={() => {
              Keyboard.dismiss();
              setPicker('gym');
            }}
          />
        </Field>
        <Field label="Home crag">
          <PickerField
            testID="edit-profile-crag"
            label="Home crag"
            value={homeCragName}
            placeholder="Select a crag"
            onPress={() => {
              Keyboard.dismiss();
              setPicker('crag');
            }}
          />
        </Field>
      </ScrollView>
      <View
        style={[
          styles.footer,
          {
            borderTopColor: tokens.border.hairline,
            backgroundColor: tokens.bg.surface,
            paddingBottom: insets.bottom + primitives.spacing.sm,
          },
        ]}
      >
        <PrimaryButton testID="save-profile-btn" label="Save profile" onPress={handleSave} />
      </View>
    </View>
  );
}

export function EditProfileModal({
  visible,
  profile,
  onClose,
  onSave,
}: EditProfileProps & { visible: boolean }) {
  const dismissPickerRef = useRef<(() => boolean) | null>(null);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        if (!dismissPickerRef.current?.()) onClose();
      }}
    >
      {visible ? (
        <EditProfileForm
          profile={profile}
          dismissPickerRef={dismissPickerRef}
          onClose={onClose}
          onSave={onSave}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  pickerBody: {
    flex: 1,
  },
  body: {
    paddingHorizontal: primitives.spacing.md,
    paddingTop: primitives.spacing.sm,
    paddingBottom: primitives.spacing.xl,
  },
  pickerContent: {
    paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.sm,
  },
  pickerPad: {
    paddingHorizontal: primitives.spacing.lg,
    gap: primitives.spacing.md,
  },
  groupHeader: {
    paddingHorizontal: primitives.spacing.lg,
    paddingTop: primitives.spacing.lg,
    paddingBottom: primitives.spacing.sm,
  },
  pickerRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pickerRowLabel: {
    flex: 1,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: primitives.spacing.md,
    paddingTop: primitives.spacing.sm,
  },
});
