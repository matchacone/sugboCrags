import { useCallback } from 'react';
import * as Haptics from 'expo-haptics';
import type { TickEntry } from '../../data/schema';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';

export const UNDO_MS = 5000;

/** Delete a tick and offer a 5s Undo that puts the same row back. */
export function useDeleteTick(): (tick: TickEntry) => Promise<void> {
  const { removeTick, importTicks } = useAppState();
  const { showToast } = useTheme();

  return useCallback(
    async (tick: TickEntry) => {
      await removeTick(tick.id);
      void Haptics.selectionAsync().catch(() => {});
      showToast(
        {
          message: tick.style === 'project' ? 'Project removed' : 'Tick deleted',
          onUndo: async () => {
            await importTicks([tick]);
          },
        },
        UNDO_MS,
      );
    },
    [removeTick, importTicks, showToast],
  );
}
