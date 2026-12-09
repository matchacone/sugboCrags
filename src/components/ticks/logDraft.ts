import type { TickStyle } from '../../data/schema';
import type { StarValue } from './Stars';

/** Unsaved log input, kept per route for the life of the app. */
export interface LogDraft {
  style: TickStyle;
  dateIso: string;
  pitchLabel?: string;
  stars?: StarValue;
  perceived?: string;
  notes: string;
}

// In memory only: a swipe-dismissed sheet keeps its draft until the app closes.
const drafts = new Map<string, LogDraft>();

export const getLogDraft = (routeId: string): LogDraft | undefined => drafts.get(routeId);
export const setLogDraft = (routeId: string, draft: LogDraft): void => {
  drafts.set(routeId, draft);
};
export const clearLogDraft = (routeId: string): void => {
  drafts.delete(routeId);
};
