import React from 'react';
import { StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mountain, Rss, Search, User } from 'lucide-react-native';
import { useTheme } from '../../src/theme/ThemeProvider';
import { fonts } from '../../src/theme/tokens';
import { TAB_BAR_HEIGHT, TAB_BAR_MARGIN, tabBarBottom } from '../../src/theme/layout';
import { shape } from '../../src/theme/shape';
import { GlassSurface } from '../../src/components/ui/Glass';

export const unstable_settings = {
  anchor: 'index',
};

/** Glass pill behind the tab items. */
const renderTabBarBackground = () => <GlassSurface style={[StyleSheet.absoluteFill, shape.pill]} />;

export default function TabsLayout() {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.accent.primary,
        tabBarInactiveTintColor: tokens.text.secondary,
        // Floating glass pill: screens run under it and pad their own scroll content (tabBarSpace).
        tabBarBackground: renderTabBarBackground,
        tabBarStyle: {
          position: 'absolute',
          start: TAB_BAR_MARGIN,
          end: TAB_BAR_MARGIN,
          bottom: tabBarBottom(insets.bottom),
          height: TAB_BAR_HEIGHT,
          paddingTop: 2,
          paddingBottom: 12,
          paddingHorizontal: 4,
          borderTopWidth: 0,
          backgroundColor: 'transparent',
          elevation: 0,
          ...shape.pill,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.semiBold,
          fontSize: 11,
          letterSpacing: 0.7,
          textTransform: 'uppercase',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Feed',
          tabBarIcon: ({ color }) => (
            <Rss size={20} strokeWidth={1.5} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          tabBarIcon: ({ color }) => (
            <Mountain size={20} strokeWidth={1.5} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="routes"
        options={{
          title: 'Routes',
          tabBarIcon: ({ color }) => (
            <Search size={20} strokeWidth={1.5} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="logbook"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => (
            <User size={20} strokeWidth={1.5} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
