import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { RegionalRouteSheet } from '../../src/components/routes/RegionalRouteSheet';
import { RouteSheet } from '../../src/components/ticks/RouteSheet';
import { getListedRoute } from '../../src/lib/route-list';

/** Form sheet (see app/_layout.tsx). Open with /route/<routeId>, a guidebook route or `thecrag-<id>`. */
export default function RouteSheetScreen() {
  const { routeId, from } = useLocalSearchParams<{ routeId: string; from?: string }>();
  const router = useRouter();
  const close = () => router.dismiss();
  const log = () => router.push({ pathname: '/log/[routeId]', params: { routeId, over: 'route' } });

  if (getListedRoute(routeId)?.reference) {
    return (
      <RegionalRouteSheet
        routeId={routeId}
        onClose={close}
        onLog={log}
        // The crag page takes the sheet's place, so Back returns to the list.
        onOpenCrag={
          from === 'crag'
            ? undefined
            : (cragId, wallId) => router.replace({ pathname: '/crag-overview', params: { cragId, wall: wallId } })
        }
      />
    );
  }

  return (
    <RouteSheet
      routeId={routeId}
      onClose={close}
      onLog={log}
      onOpenHistory={() => router.push({ pathname: '/history', params: { climb: `route:${routeId}` } })}
      onOpenLine={(logId) => router.push({ pathname: '/entry/[entryId]', params: { entryId: logId } })}
    />
  );
}
