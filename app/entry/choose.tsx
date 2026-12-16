import React from 'react';
import { useRouter } from 'expo-router';
import { LogTypeChooserSheet } from '../../src/components/social/LogTypeChooserSheet';

export default function ChooseEntryScreen() {
  const router = useRouter();
  return <LogTypeChooserSheet onClose={() => router.dismiss()} />;
}
