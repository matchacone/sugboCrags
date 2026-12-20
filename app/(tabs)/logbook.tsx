import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, Settings } from 'lucide-react-native';
import { useSocial } from '../../src/state/SocialState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, fonts } from '../../src/theme/tokens';
import { SectionTabs } from '../../src/components/social/SectionTabs';
import { NO_FILTER, type LogFilter } from '../../src/components/logbook/journalView';
import { MyLogView, type LogView } from '../../src/components/logbook/MyLogView';
import { RouteTicksView } from '../../src/components/logbook/RouteTicksView';
import { EditProfileModal } from '../../src/components/social/EditProfileModal';
import { GymSessionsView } from '../../src/components/social/GymSessionsView';
import { ProfileActivityView } from '../../src/components/social/ProfileActivityView';
import { ProfileHeader } from '../../src/components/social/ProfileHeader';

export default function LogbookScreen() {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { viewer, viewerStats, updateViewerProfile } = useSocial();
  const [view, setView] = useState<'ticks' | 'activity' | 'log' | 'gym'>('ticks');
  // Kept here so they survive looking at Route ticks.
  const [filter, setFilter] = useState<LogFilter>(NO_FILTER);
  const [logView, setLogView] = useState<LogView>('activity');
  const [editingProfile, setEditingProfile] = useState(false);

  const top = (
    <View>
      <View style={styles.toolbar}>
        <Text style={[styles.title, { color: tokens.text.primary }]}>Profile</Text>
        {view !== 'gym' && view !== 'log' ? (
          <Pressable testID="open-log-chooser" accessibilityRole="button" accessibilityLabel="Log a climb or session"
            style={styles.action} onPress={() => router.push('/entry/choose')}>
            <Plus size={23} color={tokens.accent.primary} />
          </Pressable>
        ) : null}
        <Pressable testID="open-settings" accessibilityRole="button" accessibilityLabel="Settings and backup"
          style={styles.action} onPress={() => router.push('/settings')}>
          <Settings size={21} color={tokens.text.primary} />
        </Pressable>
      </View>
      <ProfileHeader
        profile={viewer}
        stats={viewerStats}
        compact
        onActionPress={() => setEditingProfile(true)}
        onFollowCountsPress={() => router.push('/climbers')}
      />
      <SectionTabs
        prefix="view"
        options={[
          { value: 'ticks', label: 'Ticks' },
          { value: 'activity', label: 'Activity' },
          { value: 'log', label: 'My log' },
          { value: 'gym', label: 'Gym' },
        ]}
        selected={view}
        onSelect={setView}
      />
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      {view === 'activity' ? (
        <ProfileActivityView header={top} />
      ) : view === 'log' ? (
        <MyLogView
          header={top}

          view={logView}
          onViewChange={setLogView}
          filter={filter}
          onFilterChange={setFilter}
        />
      ) : view === 'gym' ? (
        <GymSessionsView header={top} />
      ) : (
        <RouteTicksView header={top} />
      )}
      <EditProfileModal
        visible={editingProfile}
        profile={viewer}
        onClose={() => setEditingProfile(false)}
        onSave={updateViewerProfile}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingLeft: primitives.spacing.lg, paddingRight: primitives.spacing.sm },
  title: { flex: 1, fontFamily: fonts.semiBold, fontSize: 20 },
  action: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
