import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Phone } from 'lucide-react-native';
import { CRAGS } from '../../data';
import type { EmergencyContact } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { shape } from '../../theme/shape';
import { openLink } from './parts';

/** "+639659331876" -> "+63 965 933 1876". Other shapes pass through. */
export function formatPhone(phone: string): string {
  const m = /^\+63(\d{3})(\d{3})(\d{4})$/.exec(phone);
  return m ? `+63 ${m[1]} ${m[2]} ${m[3]}` : phone;
}

/** 911 is the Philippines national emergency hotline. Not crag data, so it lives here. */
export const NATIONAL_EMERGENCY: EmergencyContact = {
  id: 'national-911',
  label: 'National emergency',
  role: 'Police, fire, medical',
  phone: '911',
  areaScope: [],
  category: 'medical',
};

export interface ContactGroup {
  key: string;
  /** e.g. "Cantabaco · Poog", or "All crags". */
  heading: string;
  contacts: EmergencyContact[];
}

/**
 * Group contacts by the crags they cover, in the order the groups first appear.
 * Inside a group, numbers you can call come first; blank ones ("verify locally") after.
 */
export function groupContacts(contacts: EmergencyContact[]): ContactGroup[] {
  const groups = new Map<string, ContactGroup>();
  for (const c of contacts) {
    const ids = CRAGS.filter((crag) => c.areaScope.includes(crag.id));
    const key = ids.map((crag) => crag.id).join('+') || c.areaScope.join('+');
    const heading =
      ids.length === CRAGS.length ? 'All crags' : ids.map((crag) => crag.name).join(' · ') || c.areaScope.join(' · ');
    const group = groups.get(key) ?? { key, heading, contacts: [] };
    group.contacts.push(c);
    groups.set(key, group);
  }
  return [...groups.values()].map((g) => ({
    ...g,
    contacts: [...g.contacts.filter((c) => c.phone), ...g.contacts.filter((c) => !c.phone)],
  }));
}

/** Phone rows that open the dialer (works without data). Blank numbers are flagged, never guessed. */
export function EmergencyContacts({ contacts }: { contacts: EmergencyContact[] }) {
  const { tokens } = useTheme();

  return (
    <View style={styles.list}>
      <ContactRow contact={NATIONAL_EMERGENCY} />
      {groupContacts(contacts).map((g) => (
        <View key={g.key} testID={`contact-group-${g.key}`} style={styles.group}>
          <Text accessibilityRole="header" style={[typography.microLabel, styles.heading, { color: tokens.text.secondary }]}>
            {g.heading}
          </Text>
          {g.contacts.map((c) => (
            <ContactRow key={c.id} contact={c} />
          ))}
        </View>
      ))}
    </View>
  );
}

function ContactRow({ contact: c }: { contact: EmergencyContact }) {
  const { tokens, showToast } = useTheme();
  const phone = c.phone;

  return (
    <Pressable
      testID={`contact-${c.id}`}
      disabled={!phone}
      onPress={async () => {
        if (phone && !(await openLink(`tel:${phone}`))) showToast({ message: 'Could not open the dialer.' });
      }}
      accessibilityRole={phone ? 'button' : undefined}
      accessibilityLabel={
        phone ? `Call ${c.label}, ${c.role}, ${formatPhone(phone)}` : `${c.label}, ${c.role}. No number. Verify locally.`
      }
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? tokens.bg.interactive : tokens.bg.surfaceRaised,
          borderLeftColor: tokens.accent.alert,
        },
      ]}
    >
      <View style={styles.body}>
        <Text style={[typography.routeTitle, { color: tokens.text.primary }]}>{c.label}</Text>
        <Text style={[typography.microLabel, styles.role, { color: tokens.text.secondary }]}>{c.role}</Text>
        {phone ? (
          <Text style={[typography.gradeMono, styles.phone, { color: tokens.text.primary }]}>{formatPhone(phone)}</Text>
        ) : (
          <>
            <View style={[styles.verify, { borderColor: tokens.accent.alert }]}>
              <Text style={[typography.microLabel, { color: tokens.accent.alert }]}>VERIFY LOCALLY</Text>
            </View>
            {c.notes ? (
              <Text style={[typography.bodyEditorial, styles.notes, { color: tokens.text.secondary }]}>{c.notes}</Text>
            ) : null}
          </>
        )}
      </View>
      {phone ? <Phone size={20} strokeWidth={1.5} color={tokens.text.primary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg },
  group: { gap: primitives.spacing.sm, marginTop: primitives.spacing.md },
  heading: { marginBottom: 2 },
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: primitives.spacing.md,
    borderLeftWidth: 2,
    paddingVertical: primitives.spacing.md,
    paddingHorizontal: primitives.spacing.md,
  },
  body: { flex: 1 },
  role: { marginTop: 2 },
  phone: { marginTop: 6, fontSize: 15, lineHeight: 20 },
  verify: {
    alignSelf: 'flex-start',
    marginTop: primitives.spacing.sm,
    borderWidth: 1,
    ...shape.tag,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  notes: { marginTop: primitives.spacing.sm, fontSize: 13, lineHeight: 19 },
});
