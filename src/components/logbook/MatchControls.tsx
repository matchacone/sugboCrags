import React, { useDeferredValue, useMemo, useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';
import { getRoute, getSector } from '../../data';
import type { Climb, Route } from '../../data/schema';
import { ROUTES_BY_GRADE, routeSearch } from '../../lib/filters';
import { climbKey as keyOf, datedLogs } from '../../lib/journal';
import { matchClimb, unmatchClimb } from '../../lib/journal-edit';
import { useAppState } from '../../state/AppState';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { RouteListRow } from '../routes/RouteListRow';
import { formatDate } from '../ticks/dates';
import { InstrumentButton } from '../ui/Primitives';
import { SearchField } from '../ui/SearchField';
import { Confirm } from './formParts';
import { messageFor } from './sheetHooks';

type Confirmation =
  | { kind: 'match'; climb: Climb; route: Route }
  | { kind: 'unmatch'; climb: Climb };

const LIMIT = 40;
const routesByCrag = new Map<string, Route[]>();
for (const route of ROUTES_BY_GRADE) {
  const routes = routesByCrag.get(route.cragId);
  if (routes) routes.push(route);
  else routesByCrag.set(route.cragId, [route]);
}

function GuidebookChoices({ routes, onChoose, onCancel }: {
  routes: Route[];
  onChoose: (routeId: string) => void;
  onCancel: () => void;
}) {
  const { tokens } = useTheme();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(LIMIT);
  const shown = useDeferredValue(query);
  const { items, similar } = useMemo(() => routeSearch(routes)(shown), [routes, shown]);

  return (
    <View style={styles.group}>
      <SearchField
        testID="match-route-search"
        label="Search guidebook routes at this crag"
        placeholder="Route or grade"
        value={query}
        onChangeText={(text) => { setQuery(text); setLimit(LIMIT); }}
      />
      <InstrumentButton label="Cancel" testID="match-picker-cancel" onPress={onCancel} />
      {similar && items.length ? (
        <Text style={[typography.specMono, { color: tokens.text.secondary }]}>Similar guidebook routes</Text>
      ) : null}
      <View>
        {items.slice(0, limit).map((route) => (
          <RouteListRow
            key={route.id}
            route={route}
            place={getSector(route.sectorId)?.name ?? ''}
            tickState="none"
            onPress={onChoose}
          />
        ))}
      </View>
      {items.length > limit ? (
        <InstrumentButton
          testID="match-show-more"
          label={`Show more routes (${limit} of ${items.length})`}
          onPress={() => setLimit((value) => value + LIMIT)}
        />
      ) : null}
      {!items.length ? (
        <Text style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>No guidebook routes match.</Text>
      ) : null}
    </View>
  );
}

export function MatchControls({ climbKey, onChangeKey }: {
  climbKey: string;
  onChangeKey: (key: string) => void;
}) {
  const { journal, edit } = useAppState();
  const { tokens, showToast } = useTheme();
  const [picking, setPicking] = useState(false);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const group = journal.climbs.filter((climb) => keyOf(climb) === climbKey);
  const custom = group.find((climb) => !climb.routeId);
  const cragId = custom?.cragId;
  const routes = cragId ? routesByCrag.get(cragId) : undefined;
  const linked = group.filter((climb) => climb.routeId && climb.matchedAt);

  const save = async (choice: Confirmation) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      const id = choice.climb.id;
      const matching = choice.kind === 'match';
      await edit(matching ? matchClimb(id, choice.route.id) : unmatchClimb(id));
      setConfirm(null);
      setPicking(false);
      onChangeKey(matching ? `route:${choice.route.id}` : `custom:${id}`);
      showToast({ message: matching ? 'Climb matched to the guidebook.' : 'Climb unlinked from the guidebook.' });
    } catch (e) {
      showToast({ message: messageFor(e, 'Could not update the guidebook match. Try again.') });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  if (busy) {
    return (
      <Text accessibilityLiveRegion="polite" style={[typography.bodyEditorial, { color: tokens.text.secondary }]}>
        Saving…
      </Text>
    );
  }

  if (custom && routes) {
    if (confirm?.kind === 'match') {
      const pitchEffect = confirm.route.isMultiPitch ? ' That counts as completing the full multi-pitch route.' : '';
      return (
        <Confirm
          testID="confirm-match"
          question={`Match to ${confirm.route.name}?`}
          detail={`This climb’s entries will appear in the guidebook route’s history. Its sends count as whole-route sends.${pitchEffect}`}
          keep="Cancel"
          yes="Match"
          onKeep={() => setConfirm(null)}
          onYes={() => void save(confirm)}
        />
      );
    }
    return picking ? (
      <GuidebookChoices
        routes={routes}
        onChoose={(routeId) => {
          const route = getRoute(routeId);
          if (route && route.cragId === cragId) {
            Keyboard.dismiss();
            setConfirm({ kind: 'match', climb: custom, route });
          }
        }}
        onCancel={() => setPicking(false)}
      />
    ) : (
      <InstrumentButton testID="history-match" label="Match to guidebook" onPress={() => setPicking(true)} />
    );
  }

  if (!linked.length) return null;
  const lines = datedLogs(journal);

  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[typography.microLabel, { color: tokens.text.secondary }]}>
        Matched custom climbs
      </Text>
      {linked.map((climb) => {
        const name = climb.name ?? 'Unnamed climb';
        const dates = [
          ...lines.filter((line) => line.climbId === climb.id).map((line) => line.dateIso),
          ...journal.projectMarks.filter((mark) => mark.climbId === climb.id).map((mark) => mark.dateIso),
        ].sort();
        return (
          <View key={climb.id} style={styles.group}>
            {dates[0] ? (
              <Text style={[typography.specMono, { color: tokens.text.secondary }]}>
                {name} · First logged {formatDate(dates[0])}
              </Text>
            ) : null}
            {confirm?.kind === 'unmatch' && confirm.climb.id === climb.id ? (
              <Confirm
                testID="confirm-unmatch"
                question={`Unmatch ${name}?`}
                detail="Its entries will return to your custom climb’s history and stop counting toward this guidebook route."
                keep="Cancel"
                yes="Unmatch"
                onKeep={() => setConfirm(null)}
                onYes={() => void save(confirm)}
              />
            ) : (
              <InstrumentButton
                testID={`history-unmatch-${climb.id}`}
                label={`Unmatch ${name}`}
                onPress={() => setConfirm({ kind: 'unmatch', climb })}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: primitives.spacing.sm },
});
