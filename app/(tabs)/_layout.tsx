import React from 'react';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookCheck, Compass, Mountain, Search } from 'lucide-react-native';
import { useTheme } from '../../src/theme/ThemeProvider';
import { fonts } from '../../src/theme/tokens';
import { TAB_BAR_HEIGHT } from '../../src/theme/layout';

export default function TabsLayout() {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: tokens.accent.primary,
        tabBarInactiveTintColor: tokens.text.secondary,
        tabBarStyle: {
          backgroundColor: tokens.bg.canvas,
          borderTopWidth: 1,
          borderTopColor: tokens.border.hairline,
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          elevation: 0,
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
          title: 'Crags',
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
          title: 'Logbook',
          tabBarIcon: ({ color }) => (
            <BookCheck size={20} strokeWidth={1.5} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="field"
        options={{
          title: 'Field',
          tabBarIcon: ({ color }) => (
            <Compass size={20} strokeWidth={1.5} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
