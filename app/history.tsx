import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ClimbHistory } from '../src/components/logbook/ClimbHistory';

/** Form sheet (see app/_layout.tsx). Open with /history?climb=route:<routeId> or custom:<climbId>. */
export default function HistoryScreen() {
  const { climb } = useLocalSearchParams<{ climb: string }>();
  const router = useRouter();
  return <ClimbHistory climbKey={climb} onClose={() => router.dismiss()} />;
}
