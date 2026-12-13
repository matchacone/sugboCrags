import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { RouteSheet } from '../../src/components/ticks/RouteSheet';

/** Form sheet (see app/_layout.tsx). Open with /route/<routeId>. */
export default function RouteSheetScreen() {
  const { routeId } = useLocalSearchParams<{ routeId: string }>();
  const router = useRouter();

  return (
    <RouteSheet
      routeId={routeId}
      onClose={() => router.dismiss()}
      onLog={() => router.push({ pathname: '/log/[routeId]', params: { routeId, over: 'route' } })}
      onOpenHistory={() => router.push({ pathname: '/history', params: { climb: `route:${routeId}` } })}
      onOpenLine={(logId) => router.push({ pathname: '/entry/[entryId]', params: { entryId: logId } })}
    />
  );
}
