import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { EntrySheetScreen } from '../../src/components/logbook/EntrySheetScreen';

/** Form sheet (see app/_layout.tsx). `kind=visit` starts a session; `sessionId` logs into one. */
export default function NewEntryScreen() {
  const { kind, cragId, climbId, sessionId } = useLocalSearchParams<{
    kind?: string;
    cragId?: string;
    climbId?: string;
    sessionId?: string;
  }>();
  return kind === 'visit' ? (
    <EntrySheetScreen type="visit" cragId={cragId} />
  ) : (
    <EntrySheetScreen type="climb" climbId={climbId} sessionId={sessionId} />
  );
}
