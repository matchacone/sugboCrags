import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { EntrySheetScreen } from '../../src/components/logbook/EntrySheetScreen';

/** Form sheet (see app/_layout.tsx). A log line's ID, or a visit's with `type=visit`. */
export default function EditEntryScreen() {
  const { entryId, type } = useLocalSearchParams<{ entryId: string; type?: string }>();
  return type === 'visit' ? (
    <EntrySheetScreen type="visit" sessionId={entryId} />
  ) : (
    <EntrySheetScreen type="climb" logId={entryId} />
  );
}
