import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Search } from 'lucide-react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { shape } from '../../theme/shape';
import { GlassSurface } from '../ui/Glass';

/** Opens PlaceSearch. Sits beside the Map / List switch and matches its height. */
export function HomeSearchButton({ onPress }: { onPress: () => void }) {
  const { tokens } = useTheme();
  return (
    <GlassSurface style={shape.control}>
      <Pressable
        testID="home-search"
        onPress={onPress}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Search crags, gyms and routes"
        style={styles.button}
      >
        <Search size={16} strokeWidth={1.6} color={tokens.text.primary} />
      </Pressable>
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  button: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
});
