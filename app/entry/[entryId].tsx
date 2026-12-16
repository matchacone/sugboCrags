import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { EntrySheetScreen } from '../../src/components/logbook/EntrySheetScreen';

/** Form sheet (see app/_layout.tsx). The type distinguishes visits and project marks from lines. */
export default function EditEntryScreen() {
  const { entryId, type } = useLocalSearchParams<{ entryId: string; type?: string }>();
  if (type === 'mark') return <EntrySheetScreen type="mark" markId={entryId} />;
  return type === 'visit' ? (
    <EntrySheetScreen type="visit" sessionId={entryId} />
  ) : (
    <EntrySheetScreen type="climb" logId={entryId} />
  );
}
