import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Check } from 'lucide-react-native';
import { SAMPLE_ACTIVITY_PHOTOS, SAMPLE_PHOTO_SOURCES } from '../../data/mock-social';
import type { ActivityPhoto } from '../../lib/social-types';
import { newTickId } from '../../lib/ticks';
import { shape } from '../../theme/shape';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';

export function SamplePhotoPicker({
  value,
  onChange,
  max = 3,
}: {
  value: ActivityPhoto[];
  onChange: (next: ActivityPhoto[]) => void;
  max?: number;
}) {
  const { tokens } = useTheme();
  const selectedKeys = new Set(value.map((p) => p.photoKey).filter(Boolean));

  const toggle = (photo: ActivityPhoto) => {
    if (photo.photoKey && selectedKeys.has(photo.photoKey)) {
      onChange(value.filter((p) => p.photoKey !== photo.photoKey));
    } else if (value.length < max) {
      onChange([...value, { ...photo, id: newTickId() }]);
    }
  };

  return (
    <View style={styles.root}>
      <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
        MVP sample photos (bundled offline; up to {max}).
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {SAMPLE_ACTIVITY_PHOTOS.map(({ key, label, photo }) => {
          const selected = selectedKeys.has(key);
          return (
            <Pressable
              key={key}
              testID={`sample-photo-${key}`}
              onPress={() => toggle(photo)}
              accessibilityRole="button"
              accessibilityLabel={`${label} sample photo`}
              accessibilityState={{ selected }}
              style={[
                styles.tile,
                shape.card,
                {
                  borderColor: selected ? tokens.accent.primary : tokens.border.strong,
                  backgroundColor: tokens.bg.surfaceRaised,
                },
              ]}
            >
              <Image source={SAMPLE_PHOTO_SOURCES[key]} style={styles.image} contentFit="cover" />
              <View style={[styles.overlay, { backgroundColor: tokens.bg.scrimTop }]}>
                <Text style={[typography.microLabel, { color: primitives.chalk[100] }]} numberOfLines={1}>
                  {label}
                </Text>
                {selected ? (
                  <View style={[styles.check, { backgroundColor: tokens.accent.primary }]}>
                    <Check size={12} strokeWidth={2.5} color={tokens.accent.onPrimary} />
                  </View>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: primitives.spacing.xs,
  },
  strip: {
    gap: primitives.spacing.xs,
  },
  tile: {
    width: 96,
    height: 72,
    borderWidth: 1,
    overflow: 'hidden',
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    padding: 6,
    justifyContent: 'space-between',
  },
  check: {
    alignSelf: 'flex-end',
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
