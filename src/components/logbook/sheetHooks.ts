import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Keyboard } from 'react-native';
import * as Haptics from 'expo-haptics';
import { EditError, restore, type Change, type Command } from '../../lib/journal-edit';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { UNDO_MS } from '../ticks/undo';
import { clearDraft, setDraft } from './formState';

export const messageFor = (error: unknown, fallback: string) =>
  error instanceof EditError ? error.message : fallback;

/** Delete something and offer an Undo that puts exactly that back. */
export function useDelete(): (command: Command, message: string, undo?: typeof restore) => Promise<boolean> {
  const { edit } = useAppState();
  const { showToast } = useTheme();

  return useCallback(
    async (command, message, undo = restore) => {
      let change: Change;
      try {
        change = await edit(command);
      } catch (e) {
        showToast({ message: messageFor(e, 'Could not delete. Try again.') });
        return false;
      }
      void Haptics.selectionAsync().catch(() => {});
      showToast(
        {
          message,
          onUndo: async () => {
            try {
              await edit(undo(change));
            } catch (e) {
              showToast({ message: messageFor(e, 'Could not restore it.') });
            }
          },
        },
        UNDO_MS,
      );
      return true;
    },
    [edit, showToast],
  );
}

/**
 * What every entry form sheet shares: the draft, the discard question, Android back, the keyboard's
 * height and one write at a time.
 */
export function useFormSheet({
  draftKey,
  form,
  dirty,
  inStep,
  leaveStep,
  onClose,
  onCancel,
  onDirtyChange,
}: {
  draftKey: string;
  form: unknown;
  dirty: boolean;
  /** A picker is open over the form. */
  inStep: boolean;
  leaveStep: () => void;
  /** Close after a save or delete. */
  onClose: () => void;
  /** Close without saving. */
  onCancel: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const { showToast } = useTheme();
  const [asking, setAsking] = useState<'discard' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const working = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (dirty) setDraft(draftKey, form);
    else clearDraft(draftKey);
  }, [draftKey, dirty, form]);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const discard = () => {
    clearDraft(draftKey);
    onCancel();
  };

  /** Close, or ask first when something was entered. Ignored while a write is running. */
  const requestClose = () => {
    if (working.current) return;
    if (!dirty) {
      discard();
      return;
    }
    Keyboard.dismiss();
    setAsking('discard');
  };

  // Android hardware back: leave a picker or a question first, then close as the button does.
  const onBack = useRef<() => boolean>(() => false);
  useEffect(() => {
    onBack.current = () => {
      if (inStep) leaveStep();
      else if (asking) setAsking(null);
      else requestClose();
      return true;
    };
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => onBack.current());
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboardHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  /** Runs one write. The sheet closes only if it succeeds, unless the action returns `stay`. */
  const write = async (action: () => Promise<void | 'stay'>, fallback: string) => {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setFailure('');
    let closing = false;
    try {
      const stay = (await action()) === 'stay';
      clearDraft(draftKey);
      // Swiped away meanwhile: there is nothing left to close.
      if (!stay && mounted.current) {
        closing = true;
        onClose();
      }
    } catch (e) {
      const message = messageFor(e, fallback);
      if (mounted.current) setFailure(message);
      else showToast({ message });
    } finally {
      if (!closing) {
        working.current = false;
        if (mounted.current) setBusy(false);
      }
    }
  };

  return { asking, setAsking, busy, failure, keyboardHeight, discard, requestClose, write };
}
