import React, { useCallback } from 'react';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { ClimbForm } from '../../src/components/logbook/ClimbForm';

/**
 * Form sheet (see app/_layout.tsx). Open with /log/<routeId>.
 * `over=route` means it sits on the route sheet, so saving closes both;
 * closing without saving goes back one step.
 */
export default function LogSheetScreen() {
  const { routeId, over } = useLocalSearchParams<{ routeId: string; over?: string }>();
  const router = useRouter();
  const navigation = useNavigation();

  // iOS: no swipe-to-dismiss while there's input, so closing goes through the
  // Discard prompt. Android sheets can always be swiped away; the form keeps
  // the draft and restores it when the same route is logged again.
  const onDirtyChange = useCallback(
    (dirty: boolean) => navigation.setOptions({ gestureEnabled: !dirty }),
    [navigation],
  );

  return (
    <ClimbForm
      routeId={routeId}
      onClose={() => router.dismiss(over === 'route' ? 2 : 1)}
      onCancel={() => router.dismiss()}
      onDirtyChange={onDirtyChange}
    />
  );
}
