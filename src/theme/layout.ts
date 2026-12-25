import { Platform } from 'react-native';

/** Minimum interactive touch target enforced by Material Design 3 & Android accessibility. */
export const TOUCH_TARGET_MIN = 48;

/** Content height of the edge-to-edge Material Design 3 NavigationBar (above bottom system inset). */
export const TAB_BAR_HEIGHT = 72;
/** Side margin preserved for legacy callers; edge-to-edge M3 NavigationBar spans full width. */
export const TAB_BAR_MARGIN = 0;

/** Extra bottom clearance below the M3 NavigationBar (system gesture bar / home indicator). */
export function tabBarBottom(insetBottom: number): number {
  return Platform.OS === 'ios' ? Math.max(insetBottom, 12) : Math.max(insetBottom, 8);
}

/** Bottom padding for content that scrolls above the M3 NavigationBar, so the last row clears it. */
export function tabBarSpace(insetBottom: number): number {
  return tabBarBottom(insetBottom) + TAB_BAR_HEIGHT;
}
