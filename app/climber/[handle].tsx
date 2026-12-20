import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Confirm } from '../../src/components/logbook/formParts';
import { ActivityCard } from '../../src/components/social/ActivityCard';
import { EditProfileModal } from '../../src/components/social/EditProfileModal';
import { ProfileHeader } from '../../src/components/social/ProfileHeader';
import { InstrumentButton } from '../../src/components/ui/Primitives';
import { SHEET_HEADER_HEIGHT, SheetHeader } from '../../src/components/ui/SheetHeader';
import { useSocial } from '../../src/state/SocialState';
import { useTheme } from '../../src/theme/ThemeProvider';
import { primitives, typography } from '../../src/theme/tokens';

const param = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? '' : v ?? '');

export default function ClimberProfileScreen() {
  const { scrollRate, tokens, showToast } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const {
    viewerStats,
    updateViewerProfile,
    getClimberByHandle,
    getClimberActivities,
    toggleFollow,
    toggleKudo,
    blockUser,
    reportContent,
  } = useSocial();
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);

  const profile = getClimberByHandle(param(handle));
  const activities = useMemo(() => (profile ? getClimberActivities(profile.handle) : []), [profile, getClimberActivities]);

  if (!profile) {
    return (
      <View style={[styles.screen, { backgroundColor: tokens.bg.canvas }]}>
        <SheetHeader label="Climber" onClose={() => router.dismiss()} />
        <View style={[styles.empty, { paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.lg }]}>
          <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
            Climber not found.
          </Text>
        </View>
      </View>
    );
  }

  const stats = profile.isViewer
    ? viewerStats
    : {
        outdoorSends: activities.reduce((sum, a) => sum + (a.sends?.filter((s) => s.outcome === 'sent').length ?? 0), 0),
        indoorSessions: activities.filter((a) => a.kind === 'gym_session').length,
        climbingDays: new Set(activities.map((a) => a.occurredOn)).size,
      };

  const header = (
    <View>
      <ProfileHeader
        profile={profile}
        stats={stats}
        onActionPress={() => (profile.isViewer ? setEditingProfile(true) : toggleFollow(profile.id))}
      />
      {!profile.isViewer ? (
        <View style={[styles.moderationRow, { borderBottomColor: tokens.border.hairline }]}>
          <InstrumentButton
            testID="climber-report-btn"
            label="Report"
            compact
            onPress={() => {
              reportContent('profile', profile.id, 'inappropriate');
              showToast({ message: 'Report submitted.' });
            }}
          />
          <InstrumentButton
            testID="climber-block-btn"
            label="Block"
            compact
            onPress={() => setConfirmBlock(true)}
          />
        </View>
      ) : null}
      {confirmBlock ? (
        <View style={styles.confirmWrap}>
          <Confirm
            testID="climber-block-confirm"
            question={`Block @${profile.handle}?`}
            detail="Their posts and comments will be hidden."
            keep="Cancel"
            yes="Block"
            onKeep={() => setConfirmBlock(false)}
            onYes={() => {
              blockUser(profile.id);
              setConfirmBlock(false);
              router.dismiss();
              showToast({ message: `Blocked @${profile.handle}` });
            }}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: tokens.bg.canvas }]}>
      <SheetHeader label={`@${profile.handle}`} onClose={() => router.dismiss()} />
      <FlatList
        decelerationRate={scrollRate}
        data={activities}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
              No visible logs yet.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <ActivityCard
            activity={item}
            onPress={() => router.push({ pathname: '/activity/[activityId]', params: { activityId: item.id } })}
            onAuthorPress={() => {}}
            onKudoPress={() => toggleKudo(item.id)}
          />
        )}
        scrollIndicatorInsets={{ top: SHEET_HEADER_HEIGHT }}
        contentContainerStyle={{
          paddingTop: SHEET_HEADER_HEIGHT + primitives.spacing.xs,
          paddingBottom: insets.bottom + primitives.spacing.xl,
        }}
      />
      {profile.isViewer ? (
        <EditProfileModal
          visible={editingProfile}
          profile={profile}
          onClose={() => setEditingProfile(false)}
          onSave={updateViewerProfile}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  moderationRow: {
    flexDirection: 'row',
    gap: primitives.spacing.xs,
    paddingHorizontal: primitives.spacing.md,
    paddingVertical: primitives.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  confirmWrap: {
    padding: primitives.spacing.md,
  },
  empty: {
    padding: primitives.spacing.lg,
    alignItems: 'center',
  },
});
