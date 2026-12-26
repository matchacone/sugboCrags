import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Plus, Settings } from 'lucide-react-native';
import { useAccount } from '../../src/state/AccountState';
import { useSocial } from '../../src/state/SocialState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { IconButton, TopAppBar } from '../../src/components/ui/M3';
import { SectionTabs } from '../../src/components/social/SectionTabs';
import { NO_FILTER, type LogFilter } from '../../src/components/logbook/journalView';
import { MyLogView, type LogView } from '../../src/components/logbook/MyLogView';
import { RouteTicksView } from '../../src/components/logbook/RouteTicksView';
import { EditProfileModal } from '../../src/components/social/EditProfileModal';
import { GymSessionsView } from '../../src/components/social/GymSessionsView';
import { ProfileActivityView } from '../../src/components/social/ProfileActivityView';
import { ProfileHeader } from '../../src/components/social/ProfileHeader';

export default function LogbookScreen() {
  const { colorScheme } = useTheme();
  const router = useRouter();
  const { viewer, viewerStats, updateViewerProfile } = useSocial();
  const { profile: accountProfile } = useAccount();
  const [view, setView] = useState<'ticks' | 'activity' | 'log' | 'gym'>('ticks');
  // Kept here so they survive looking at Route ticks.
  const [filter, setFilter] = useState<LogFilter>(NO_FILTER);
  const [logView, setLogView] = useState<LogView>('activity');
  const [editingProfile, setEditingProfile] = useState(false);

  const top = (
    <View>
      <TopAppBar
        title="Profile"
        trailing={
          <>
            {view !== 'gym' && view !== 'log' ? (
              <IconButton
                testID="open-log-chooser"
                accessibilityLabel="Log a climb or session"
                onPress={() => router.push('/entry/choose')}
                icon={<Plus size={22} strokeWidth={2} color={colorScheme.primary} />}
              />
            ) : null}
            <IconButton
              testID="open-settings"
              accessibilityLabel="Settings and backup"
              onPress={() => router.push('/settings')}
              icon={<Settings size={20} strokeWidth={1.75} color={colorScheme.onSurface} />}
            />
          </>
        }
      />
      <ProfileHeader
        profile={viewer}
        stats={viewerStats}
        compact
        onActionPress={() => setEditingProfile(true)}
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
    <View style={[styles.screen, { backgroundColor: colorScheme.surface }]}>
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
        account={accountProfile?.acceptedTermsAt ? { isPrivate: accountProfile.isPrivate } : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
