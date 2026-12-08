import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Phone } from 'lucide-react-native';
import { getCrag } from '../../data';
import type { EmergencyContact } from '../../data/schema';
import { useTheme } from '../../theme/ThemeProvider';
import { primitives, typography } from '../../theme/tokens';
import { openLink } from './parts';

/** "+639659331876" -> "+63 965 933 1876". Other shapes pass through. */
export function formatPhone(phone: string): string {
  const m = /^\+63(\d{3})(\d{3})(\d{4})$/.exec(phone);
  return m ? `+63 ${m[1]} ${m[2]} ${m[3]}` : phone;
}

/** Phone rows that open the dialer (works without data). Blank numbers are flagged, never guessed. */
export function EmergencyContacts({ contacts }: { contacts: EmergencyContact[] }) {
  const { tokens, showToast } = useTheme();

  return (
    <View style={styles.list}>
      {contacts.map((c) => {
        const scope = c.areaScope.map((id) => getCrag(id)?.name ?? id).join(' · ');
        const phone = c.phone;
        return (
          <Pressable
            key={c.id}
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
              <Text style={[typography.microLabel, styles.role, { color: tokens.text.secondary }]}>
                {c.role} · {scope}
              </Text>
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
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: primitives.spacing.sm, paddingHorizontal: primitives.spacing.lg },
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
    borderRadius: primitives.radius.instrument,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  notes: { marginTop: primitives.spacing.sm, fontSize: 13, lineHeight: 19 },
});
