import type { ClimbingDiscipline, GymDiscipline, GymStatus, RegionalCrag } from '../../data/schema';
import type { M3ColorScheme } from '../../theme/tokens';

export interface M3StatusTone {
  bg: string;
  fg: string;
  dot: string;
}

export const CRAG_STATUS_LABEL: Record<RegionalCrag['status'], string> = {
  active: 'Active',
  unknown: 'Unverified',
  closed: 'Closed',
};

export const CLIMBING_DISCIPLINE_LABEL: Record<ClimbingDiscipline, string> = {
  sport: 'Sport',
  trad: 'Trad',
  bouldering: 'Bouldering',
  dws: 'DWS',
  multipitch: 'Multi-pitch',
};

export const GYM_DISCIPLINE_LABEL: Record<GymDiscipline, string> = {
  bouldering: 'Bouldering',
  'top-rope': 'Top-rope',
  lead: 'Lead',
};

export function gymStatusTone(status: GymStatus, colorScheme: M3ColorScheme): M3StatusTone {
  if (status === 'open') {
    return {
      bg: colorScheme.secondaryContainer,
      fg: colorScheme.onSecondaryContainer,
      dot: colorScheme.secondary,
    };
  }
  if (status === 'coming-soon') {
    return {
      bg: colorScheme.tertiaryContainer,
      fg: colorScheme.onTertiaryContainer,
      dot: colorScheme.tertiary,
    };
  }
  return {
    bg: colorScheme.errorContainer,
    fg: colorScheme.onErrorContainer,
    dot: colorScheme.error,
  };
}

export function cragStatusTone(
  status: RegionalCrag['status'],
  colorScheme: M3ColorScheme,
): M3StatusTone {
  if (status === 'active') {
    return {
      bg: colorScheme.secondaryContainer,
      fg: colorScheme.onSecondaryContainer,
      dot: colorScheme.secondary,
    };
  }
  return {
    bg: colorScheme.errorContainer,
    fg: colorScheme.onErrorContainer,
    dot: colorScheme.error,
  };
}
