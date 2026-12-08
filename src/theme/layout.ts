import { Platform } from 'react-native';

/** Height of the floating tab bar pill. Shared by the tab layout, the screens and the toast. */
export const TAB_BAR_HEIGHT = 60;
/** Gap between the tab bar pill and the screen's side edges. */
export const TAB_BAR_MARGIN = 16;

/** Distance from the screen bottom to the tab bar pill. iOS lets it sit a little into the home-indicator zone. */
export function tabBarBottom(insetBottom: number): number {
  return Platform.OS === 'ios' ? Math.max(insetBottom - 12, 12) : Math.max(insetBottom, 12);
}

/** Bottom padding for content that scrolls under the tab bar, so the last row clears it. */
export function tabBarSpace(insetBottom: number): number {
  return tabBarBottom(insetBottom) + TAB_BAR_HEIGHT;
}
