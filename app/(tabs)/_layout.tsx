import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mountain, Rss, Search, User } from 'lucide-react-native';
import { useTheme } from '../../src/theme/ThemeProvider';
import { m3Typography, primitives } from '../../src/theme/tokens';
import { TAB_BAR_HEIGHT, tabBarBottom } from '../../src/theme/layout';
import { m3Shape } from '../../src/theme/shape';

export const unstable_settings = {
  anchor: 'index',
};

function NavPillIcon({
  focused,
  children,
}: {
  focused: boolean;
  children: React.ReactNode;
}) {
  const { colorScheme } = useTheme();
  return (
    <View
      style={[
        styles.indicator,
        focused && { backgroundColor: colorScheme.primaryContainer },
      ]}
    >
      {children}
    </View>
  );
}

/**
 * Material Design 3 edge-to-edge NavigationBar with 64x32dp active indicator pills,
 * tonal surfaceContainer background, outlineVariant hairline, and safe-area insets.
 */
export default function TabsLayout() {
  const { colorScheme } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = tabBarBottom(insets.bottom);

  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colorScheme.onSurface,
        tabBarInactiveTintColor: colorScheme.onSurfaceVariant,
        tabBarStyle: {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: TAB_BAR_HEIGHT + bottomInset,
          paddingTop: primitives.spacing.sm,
          paddingBottom: bottomInset,
          paddingHorizontal: primitives.spacing.sm,
          backgroundColor: colorScheme.surfaceContainer,
          borderTopWidth: 1,
          borderTopColor: colorScheme.outlineVariant,
          elevation: 0,
        },
        tabBarItemStyle: {
          minHeight: 56,
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          ...m3Typography.labelMedium,
          marginTop: 4,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Feed',
          tabBarAccessibilityLabel: 'Feed tab',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon focused={focused}>
              <Rss
                size={20}
                strokeWidth={focused ? 2.1 : 1.75}
                color={focused ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant}
              />
            </NavPillIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explore',
          tabBarAccessibilityLabel: 'Explore tab',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon focused={focused}>
              <Mountain
                size={20}
                strokeWidth={focused ? 2.1 : 1.75}
                color={focused ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant}
              />
            </NavPillIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="routes"
        options={{
          title: 'Routes',
          tabBarAccessibilityLabel: 'Routes tab',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon focused={focused}>
              <Search
                size={20}
                strokeWidth={focused ? 2.1 : 1.75}
                color={focused ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant}
              />
            </NavPillIcon>
          ),
        }}
      />
      <Tabs.Screen
        name="logbook"
        options={{
          title: 'Profile',
          tabBarAccessibilityLabel: 'Profile tab',
          tabBarIcon: ({ focused }) => (
            <NavPillIcon focused={focused}>
              <User
                size={20}
                strokeWidth={focused ? 2.1 : 1.75}
                color={focused ? colorScheme.onPrimaryContainer : colorScheme.onSurfaceVariant}
              />
            </NavPillIcon>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  indicator: {
    width: 64,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    ...m3Shape.full,
  },
});
