import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Plus, Rss, Settings } from 'lucide-react-native';
import { exportBackup, pickBackup, type RecordCounts } from '../../src/lib/backup';
import { BackupFormatError } from '../../src/lib/backup-format';
import { useAppState } from '../../src/state/AppState';
import { useSocial } from '../../src/state/SocialState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';
import { InstrumentButton, OfflinePill } from '../../src/components/ui/Primitives';
import { Chip } from '../../src/components/routes/Chip';
import { NO_FILTER, type LogFilter } from '../../src/components/logbook/journalView';
import { MyLogView, type LogView } from '../../src/components/logbook/MyLogView';
import { RouteTicksView } from '../../src/components/logbook/RouteTicksView';
import { EditProfileModal } from '../../src/components/social/EditProfileModal';
import { GymSessionsView } from '../../src/components/social/GymSessionsView';
import { ProfileActivityView } from '../../src/components/social/ProfileActivityView';
import { ProfileHeader } from '../../src/components/social/ProfileHeader';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
function describeRecords({ ticks, entries, standaloneClimbs }: RecordCounts, gymSessions = 0): string {
  const kinds = [
    ticks ? plural(ticks, 'tick') : '',
    entries ? plural(entries, 'log entry', 'log entries') : '',
    standaloneClimbs ? plural(standaloneClimbs, 'climb without entries', 'climbs without entries') : '',
    gymSessions ? plural(gymSessions, 'gym session') : '',
  ].filter(Boolean);
  return kinds.length > 2 ? kinds.slice(0, -1).join(', ') + ', and ' + kinds.at(-1) : kinds.join(' and ');
}

export default function LogbookScreen() {
  const { tokens, gradeSystem, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { readBackup, readFullBackup, importBackup, gymSessions } = useAppState();
  const { viewer, viewerStats, updateViewerProfile } = useSocial();
  const [view, setView] = useState<'ticks' | 'activity' | 'log' | 'gym'>('ticks');
  // Kept here so they survive looking at Route ticks.
  const [filter, setFilter] = useState<LogFilter>(NO_FILTER);
  const [logView, setLogView] = useState<LogView>('activity');
  const [editingProfile, setEditingProfile] = useState(false);
  const [busy, setBusy] = useState(false);

  const onExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // From the database, not the screen's lists, which may not have loaded.
      const { journal: records, gymSessions: dbGymSessions } = readFullBackup
        ? await readFullBackup()
        : { journal: await readBackup(), gymSessions };
      if (
        !records.climbs.length &&
        !records.sessions.length &&
        !records.logs.length &&
        !records.projectMarks.length &&
        !dbGymSessions.length
      ) {
        showToast({ message: 'Nothing to export yet.' });
        return;
      }
      const counts = dbGymSessions.length
        ? await exportBackup(records, gradeSystem, dbGymSessions)
        : await exportBackup(records, gradeSystem);
      showToast({ message: `Backup ready to share: ${describeRecords(counts, counts.gymSessions ?? 0)}.` });
    } catch (e) {
      showToast({ message: e instanceof BackupFormatError ? e.message : 'Export failed.' });
    } finally {
      setBusy(false);
    }
  };

  const onImport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await pickBackup();
      if (res.kind === 'error') showToast({ message: res.message });
      if (res.kind === 'ok') {
        const incomingGyms = res.gymSessions ?? [];
        const { added, addedGymSessions = 0, skipped, renamed, kept } = incomingGyms.length
          ? await importBackup(res.journal, incomingGyms)
          : await importBackup(res.journal);
        const summary = describeRecords(added, addedGymSessions);
        const keptNote = kept ? `${plural(kept, 'changed session or climb', 'changed sessions or climbs')} kept as on this phone` : '';
        const notes = [
          skipped ? `${skipped} already here` : '',
          renamed ? `${plural(renamed, 'changed record')} added as a copy` : '',
          keptNote,
        ].filter(Boolean);
        const nothing = keptNote ? `Nothing added. ${keptNote}.` : 'Nothing new in that backup.';
        showToast({ message: summary ? [`${summary} added`, ...notes].join('. ') : nothing });
      }
    } catch {
      // Re-importing is safe whether or not anything was saved: records already here are skipped.
      showToast({ message: 'Import failed. You can safely try again.' });
    } finally {
      setBusy(false);
    }
  };

  const top = (
    <View>
      <View style={styles.pad}>
        <View style={styles.headerTopRow}>
          <OfflinePill />
          <View style={styles.topActions}>
            <InstrumentButton
              testID="open-feed"
              label="Feed"
              compact
              icon={<Rss size={13} strokeWidth={1.6} color={tokens.text.secondary} />}
              onPress={() => router.navigate('/(tabs)/feed')}
            />
            <InstrumentButton
              testID="open-log-chooser"
              label="Log"
              compact
              icon={<Plus size={13} strokeWidth={1.8} color={tokens.accent.primary} />}
              onPress={() => router.push('/entry/choose')}
            />
            <InstrumentButton
              testID="open-settings"
              label="Settings"
              compact
              icon={<Settings size={13} strokeWidth={1.6} color={tokens.text.secondary} />}
              onPress={() => router.push('/settings')}
            />
          </View>
        </View>
        <Text style={[typography.displayHero, styles.title, { color: tokens.text.primary }]}>Profile</Text>
      </View>
      <ProfileHeader
        profile={viewer}
        stats={viewerStats}
        compact
        onActionPress={() => setEditingProfile(true)}
        onFollowCountsPress={() => router.push('/climbers')}
      />
      <View style={[styles.pad, styles.views]}>
        <Chip testID="view-ticks" label="Route ticks" selected={view === 'ticks'} onPress={() => setView('ticks')} />
        <Chip testID="view-activity" label="Activity" selected={view === 'activity'} onPress={() => setView('activity')} />
        <Chip testID="view-log" label="My log" selected={view === 'log'} onPress={() => setView('log')} />
        <Chip testID="view-gym" label="Gym" selected={view === 'gym'} onPress={() => setView('gym')} />
      </View>
    </View>
  );

  const backup = (
    <View style={styles.pad}>
      <Text style={[typography.microLabel, styles.label, { color: tokens.text.secondary }]}>Backup</Text>
      <View style={styles.actions}>
        <InstrumentButton testID="export" label="Export" onPress={() => void onExport()} style={styles.action} />
        <InstrumentButton testID="import" label="Import" onPress={() => void onImport()} style={styles.action} />
      </View>
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas, paddingTop: insets.top }]}>
      {view === 'activity' ? (
        <ProfileActivityView header={top} footer={backup} />
      ) : view === 'log' ? (
        <MyLogView
          header={top}
          footer={backup}
          view={logView}
          onViewChange={setLogView}
          filter={filter}
          onFilterChange={setFilter}
        />
      ) : view === 'gym' ? (
        <GymSessionsView header={top} footer={backup} />
      ) : (
        <RouteTicksView header={top} footer={backup} />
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
  pad: { paddingHorizontal: primitives.spacing.lg },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: primitives.spacing.sm },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: primitives.spacing.xs },
  title: { marginTop: primitives.spacing.lg, paddingTop: 4 },
  views: { flexDirection: 'row', flexWrap: 'wrap', gap: primitives.spacing.sm, marginTop: primitives.spacing.md },
  actions: { flexDirection: 'row', gap: primitives.spacing.md },
  action: { flex: 1 },
  label: { marginTop: primitives.spacing.xl, marginBottom: primitives.spacing.sm },
});
