import React, { useCallback } from 'react';
import { useNavigation, useRouter } from 'expo-router';
import { ClimbForm } from './ClimbForm';
import { MarkForm } from './MarkForm';
import { VisitForm } from './VisitForm';

export type EntrySheetProps =
  | { type: 'climb'; logId?: string; climbId?: string; sessionId?: string }
  | { type: 'mark'; markId: string }
  | { type: 'visit'; sessionId?: string; cragId?: string };

/** The router side of the entry sheets. */
export function EntrySheetScreen(props: EntrySheetProps) {
  const router = useRouter();
  const navigation = useNavigation();

  // iOS: no swipe-to-dismiss while there's input, so closing goes through the Discard prompt.
  const onDirtyChange = useCallback(
    (dirty: boolean) => navigation.setOptions({ gestureEnabled: !dirty }),
    [navigation],
  );
  const common = { onClose: () => router.dismiss(), onDirtyChange };

  if (props.type === 'mark') return <MarkForm markId={props.markId} {...common} />;
  if (props.type === 'visit') return <VisitForm sessionId={props.sessionId} cragId={props.cragId} {...common} />;
  return <ClimbForm logId={props.logId} climbId={props.climbId} sessionId={props.sessionId} {...common} />;
}
