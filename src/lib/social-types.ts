/**
 * Canonical TypeScript contracts for the Social Logbook MVP & advance backend schema
 * (docs/social-schema.md §7).
 */
import type { PhRegion, SendStyle } from '../data/schema';

export type ActivityVisibility = 'public' | 'followers' | 'private';

export type GymSessionFocus = 'training' | 'hard-climbing' | 'projecting';

export type GymDiscipline = 'bouldering' | 'top-rope' | 'lead';

export interface ClimberProfile {
  id: string;
  handle: string;
  displayName: string;
  bio?: string;
  homeRegion?: PhRegion;
  homeGymId?: string;
  avatarUrl?: string;
  followersCount: number;
  followingCount: number;
  isFollowedByViewer: boolean;
  isViewer?: boolean;
}

export interface GymSession {
  id: string;
  gymId?: string;
  gymName: string;
  city?: string;
  region?: PhRegion;
  dateIso: string; // YYYY-MM-DD
  durationMinutes: number;
  focus: GymSessionFocus;
  disciplines: GymDiscipline[];
  notes?: string;
  visibility: ActivityVisibility;
  createdAt: string;
  updatedAt: string;
}

export type GymSessionInput = Omit<GymSession, 'id' | 'createdAt' | 'updatedAt'>;

export type SamplePhotoKey = 'cantabaco' | 'poog' | 'mansorela' | 'danao' | 'hero-cebu';

export interface ActivityPhoto {
  id: string;
  /** Static asset key for bundled MVP poster samples, or URI for future uploads. */
  photoKey?: SamplePhotoKey;
  uri?: string;
  width: number;
  height: number;
  caption?: string;
}

export interface OutdoorSendSummary {
  routeId?: string;
  name: string;
  gradeText?: string;
  outcome: 'sent' | 'attempted';
  sendStyle?: SendStyle;
  pitchLabel?: string;
}

export type FeedActivityKind = 'outdoor_session' | 'outdoor_send' | 'gym_session';

export interface FeedActivity {
  id: string;
  kind: FeedActivityKind;
  /** Local SQLite record ID when owned by the viewer (sessionId, logId, or gymSessionId). */
  sourceId?: string;
  author: ClimberProfile;
  occurredOn: string; // YYYY-MM-DD
  createdAt: string;
  visibility: ActivityVisibility;
  placeId?: string; // cragId or gymId
  placeName: string;
  region?: PhRegion;
  title?: string;
  durationMinutes?: number;
  notes?: string;
  // Outdoor payload
  sends?: OutdoorSendSummary[];
  // Indoor payload
  gymFocus?: GymSessionFocus;
  gymDisciplines?: GymDiscipline[];
  // Social payload
  photos: ActivityPhoto[];
  kudosCount: number;
  viewerHasKudoed: boolean;
  commentsCount: number;
}

export interface ActivityComment {
  id: string;
  activityId: string;
  author: ClimberProfile;
  body: string;
  createdAt: string;
}

export type FeedFilter = 'following' | 'all' | 'outdoor' | 'indoor';

export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'misleading' | 'other';

export interface ProfileStats {
  outdoorSends: number;
  indoorSessions: number;
  climbingDays: number;
  hardestGradeFr?: string;
}

export interface SocialRepository {
  getViewerProfile(): Promise<ClimberProfile>;
  getFeed(filter: FeedFilter): Promise<FeedActivity[]>;
  getActivity(activityId: string): Promise<FeedActivity | null>;
  getComments(activityId: string): Promise<ActivityComment[]>;
  toggleKudo(activityId: string): Promise<void>;
  addComment(activityId: string, body: string): Promise<ActivityComment>;
  getClimberProfile(handle: string): Promise<ClimberProfile | null>;
  getClimberActivities(handle: string): Promise<FeedActivity[]>;
  searchClimbers(query: string): Promise<ClimberProfile[]>;
  toggleFollow(climberId: string): Promise<void>;
}
