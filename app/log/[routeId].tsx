import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LogSheet } from '../../src/components/ticks/LogSheet';

/**
 * Form sheet (see app/_layout.tsx). Open with /log/<routeId>.
 * `over=route` means it sits on the route sheet, so saving closes both;
 * closing without saving goes back one step.
 */
export default function LogSheetScreen() {
  const { routeId, over } = useLocalSearchParams<{ routeId: string; over?: string }>();
  const router = useRouter();

  return (
    <LogSheet
      routeId={routeId}
      onClose={() => router.dismiss(over === 'route' ? 2 : 1)}
      onCancel={() => router.dismiss()}
    />
  );
}
