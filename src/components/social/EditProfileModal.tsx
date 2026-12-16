import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PH_REGIONS } from '../../data/regions';
import type { PhRegion } from '../../data/schema';
import type { ClimberProfile } from '../../lib/social-types';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives } from '../../theme/tokens';
import { ChipWrap, Field, Input } from '../logbook/formParts';
import { Chip } from '../routes/Chip';
import { PrimaryButton } from '../ui/Primitives';
import { SheetHeader } from '../ui/SheetHeader';

export function EditProfileModal({
  visible,
  profile,
  onClose,
  onSave,
}: {
  visible: boolean;
  profile: ClimberProfile;
  onClose: () => void;
  onSave: (patch: { displayName: string; handle: string; bio: string; homeRegion?: PhRegion }) => void;
}) {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [bio, setBio] = useState(profile.bio ?? '');
  const [homeRegion, setHomeRegion] = useState<PhRegion | undefined>(profile.homeRegion);

  const handleSave = () => {
    onSave({
      displayName: displayName.trim() || profile.displayName,
      handle: handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, '') || profile.handle,
      bio: bio.trim(),
      homeRegion,
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
        <SheetHeader label="Edit profile" onClose={onClose} />
        <ScrollView contentContainerStyle={styles.body}>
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
            <ChipWrap>
              {PH_REGIONS.map((region) => (
                <Chip
                  key={region}
                  label={region}
                  selected={homeRegion === region}
                  onPress={() => setHomeRegion(homeRegion === region ? undefined : region)}
                />
              ))}
            </ChipWrap>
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
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  body: {
    paddingHorizontal: primitives.spacing.md,
    paddingBottom: primitives.spacing.xl,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: primitives.spacing.md,
    paddingTop: primitives.spacing.sm,
  },
});
