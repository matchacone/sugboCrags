import React, { useCallback } from 'react';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { GymSessionForm } from '../../src/components/social/GymSessionForm';

const param = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v);

export default function GymSessionEntryScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { sessionId, gymId } = useLocalSearchParams<{ sessionId?: string; gymId?: string }>();

  const onDirtyChange = useCallback(
    (dirty: boolean) => navigation.setOptions({ gestureEnabled: !dirty }),
    [navigation],
  );

  return (
    <GymSessionForm
      sessionId={param(sessionId)}
      initialGymId={param(gymId)}
      onClose={() => router.dismiss()}
      onDirtyChange={onDirtyChange}
    />
  );
}
