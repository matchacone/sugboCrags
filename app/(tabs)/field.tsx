import React, { useRef } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Copy, Footprints, Leaf, Mountain, Users } from "lucide-react-native";
import { COMMUNITY, GYMS } from "../../src/data";
import type { DonationChannel, NotablePlace } from "../../src/data/schema";
import { useTheme } from "../../src/theme/ThemeProvider";
import { primitives, typography } from "../../src/theme/tokens";
import { tabBarSpace } from "../../src/theme/layout";
import { shape } from "../../src/theme/shape";
import { OfflinePill } from "../../src/components/ui/Primitives";
import { GlassSurface } from "../../src/components/ui/Glass";
import { Chip } from "../../src/components/routes/Chip";
import { EmergencyContacts } from "../../src/components/field/EmergencyContacts";
import { GradeConverter } from "../../src/components/field/GradeConverter";
import { GymsList } from "../../src/components/field/GymsList";
import { TopAnchorDiagrams } from "../../src/components/field/TopAnchorDiagrams";
import {
  Body,
  LinkChip,
  Section,
  instagramUrl,
  mapsUrl,
  openLink,
} from "../../src/components/field/parts";
import { formatDate } from "../../src/components/ticks/dates";

const ETHICS_ICONS = [Mountain, Leaf, Footprints, Users];
const PLACE_LABEL: Record<NotablePlace["category"], string> = {
  "coffee-food": "Food",
  accommodation: "Stay",
  "market-plaza": "Market",
  atm: "ATM",
};

/** Sections the chip row under the title jumps to. */
const JUMPS = [
  { id: "emergency", label: "Emergency" },
  { id: "anchors", label: "Anchors" },
  { id: "grades", label: "Grades" },
  { id: "getting-there", label: "Getting there" },
  { id: "gyms", label: "Gyms" },
  { id: "donate", label: "Donate" },
] as const;
type JumpId = (typeof JUMPS)[number]["id"];
/** Height of the pinned chip row, so a jump lands just under it. */
const JUMP_BAR_HEIGHT = 66;

export default function FieldScreen() {
  const { tokens, showToast } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    emergencyContacts,
    topAnchorSetup,
    safetyFirst,
    cragEthics,
    airportTransport,
    notablePlaces,
  } = COMMUNITY;
  const { guidebookAttribution: book, donations, dedication } = COMMUNITY;
  const boltContact = emergencyContacts.find(
    (c) => c.id === topAnchorSetup.badBoltReport.fallbackContactId,
  );

  const copy = async (channel: DonationChannel) => {
    await Clipboard.setStringAsync(channel.accountIdentifier);
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success,
    ).catch(() => {});
    showToast({ message: `${channel.label} copied` });
  };

  const hairline = { borderTopColor: tokens.border.hairline };

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const sectionY = useRef<Partial<Record<JumpId, number>>>({});
  const mark = (id: JumpId, e: LayoutChangeEvent) => {
    sectionY.current[id] = e.nativeEvent.layout.y;
  };
  const jump = (id: JumpId) => {
    const y = sectionY.current[id];
    if (y == null) return;
    scrollRef.current?.scrollTo({
      y: Math.max(0, y - JUMP_BAR_HEIGHT - primitives.spacing.lg),
      animated: true,
    });
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: tokens.bg.canvas,
        paddingTop: insets.top,
      }}
    >
      <ScrollView
        ref={scrollRef}
        stickyHeaderIndices={[1]}
        contentContainerStyle={{
          paddingTop: primitives.spacing.lg,
          paddingBottom: tabBarSpace(insets.bottom) + primitives.spacing.xxl,
        }}
        scrollIndicatorInsets={{ bottom: tabBarSpace(insets.bottom) }}
      >
        <View style={styles.pad}>
          <OfflinePill />
          <Text
            style={[
              typography.displayHero,
              styles.title,
              { color: tokens.text.primary },
            ]}
          >
            Field
          </Text>
        </View>

        {/* Sticky glass: sections scroll under the jump chips. */}
        <GlassSurface edge="both" style={styles.jumpBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.jumpRow}
          >
            {JUMPS.map((j) => (
              <Chip
                key={j.id}
                testID={`jump-${j.id}`}
                label={j.label}
                accessibilityLabel={`Go to ${j.label}`}
                selected={false}
                onPress={() => jump(j.id)}
              />
            ))}
          </ScrollView>
        </GlassSurface>

        <Section
          title="Emergency"
          note="Tap to call"
          onLayout={(e) => mark("emergency", e)}
        >
          <EmergencyContacts contacts={emergencyContacts} />
        </Section>

        <Section title="Anchors" onLayout={(e) => mark("anchors", e)}>
          <View style={styles.stack}>
            <Body>{topAnchorSetup.summary}</Body>
            <TopAnchorDiagrams setupTypes={topAnchorSetup.setupTypes} />
            {topAnchorSetup.guidance.map((g) => (
              <Body key={g}>{g}</Body>
            ))}
            <View style={[styles.pad, styles.links]}>
              <LinkChip
                label={topAnchorSetup.badBoltReport.label}
                url={topAnchorSetup.badBoltReport.url}
              />
              {boltContact?.phone ? (
                <Pressable
                  testID="bad-bolt-call"
                  onPress={() => void openLink(`tel:${boltContact.phone}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${boltContact.label}, ${boltContact.role}`}
                  style={({ pressed }) => [
                    styles.callChip,
                    {
                      borderColor: tokens.border.strong,
                      backgroundColor: pressed
                        ? tokens.bg.surfaceRaised
                        : "transparent",
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.microLabel,
                      { color: tokens.text.secondary },
                    ]}
                  >
                    Call {boltContact.label}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </Section>

        <Section title="Safety" collapsible testID="section-safety">
          <View style={styles.stack}>
            <Body>{safetyFirst.headline}</Body>
            {safetyFirst.paragraphs.map((p) => (
              <Body key={p} muted>
                {p}
              </Body>
            ))}
            <Body>{safetyFirst.closing}</Body>
          </View>
        </Section>

        <Section title="Crag ethics" collapsible testID="section-ethics">
          <View style={styles.stack}>
            <Body>{cragEthics.headline}</Body>
            {cragEthics.principles.map((p, i) => {
              const Icon = ETHICS_ICONS[i % ETHICS_ICONS.length] ?? Leaf;
              return (
                <View key={p} style={[styles.pad, styles.ethic]}>
                  <View
                    style={[
                      styles.iconRing,
                      { borderColor: tokens.border.strong },
                    ]}
                  >
                    <Icon
                      size={16}
                      strokeWidth={1.5}
                      color={tokens.text.primary}
                    />
                  </View>
                  <Text
                    style={[
                      typography.bodyEditorial,
                      styles.flex,
                      { color: tokens.text.secondary },
                    ]}
                  >
                    {p}
                  </Text>
                </View>
              );
            })}
            <Body>{cragEthics.closing}</Body>
          </View>
        </Section>

        <Section title="Grades" onLayout={(e) => mark("grades", e)}>
          <GradeConverter />
        </Section>

        <Section
          title="Getting there"
          note="Maps needs signal"
          onLayout={(e) => mark("getting-there", e)}
        >
          <View style={styles.stack}>
            <Body>
              {airportTransport.summary}: {airportTransport.fareRangePhp}
            </Body>
            <Body muted>{airportTransport.notes}</Body>
          </View>
          <View style={styles.list}>
            {notablePlaces.map((p) => (
              <View key={p.id} style={[styles.place, hairline]}>
                <View style={styles.flex}>
                  <Text
                    style={[
                      typography.routeTitle,
                      { color: tokens.text.primary },
                    ]}
                  >
                    {p.name}
                  </Text>
                  <Text
                    style={[
                      typography.specMono,
                      { color: tokens.text.secondary },
                    ]}
                  >
                    {`${PLACE_LABEL[p.category]} · ${p.locationSummary}`.toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      typography.bodyEditorial,
                      styles.small,
                      { color: tokens.text.secondary },
                    ]}
                  >
                    {p.description}
                  </Text>
                </View>
                <LinkChip
                  label="Maps"
                  url={mapsUrl(p.googleMapsQuery)}
                  accessibilityLabel={`${p.name} in Maps`}
                />
              </View>
            ))}
          </View>
        </Section>

        <Section
          title="Gyms"
          note={`Checked ${formatDate(GYMS.lastReviewed)}`}
          onLayout={(e) => mark("gyms", e)}
        >
          <Body muted>Hours and prices change. Check with the gym.</Body>
          <View style={styles.list}>
            <GymsList gyms={GYMS.gyms} />
          </View>
        </Section>

        <Section title="CRCC">
          <View style={styles.stack}>
            <Body>
              Crag data: {book.title}, {book.edition}. {book.author}.
            </Body>
            <Body muted>{book.tagline}</Body>
            <View style={[styles.pad, styles.links]}>
              <LinkChip label="Website" url={book.website} />
              <LinkChip
                label="Email"
                url={`mailto:${book.email}`}
                accessibilityLabel={`Email ${book.email}`}
              />
              {book.instagram.map((h) => (
                <LinkChip key={h} label={h} url={instagramUrl(h)} />
              ))}
            </View>
          </View>
        </Section>

        <Section
          title="Donate"
          note="Goes to CRCC"
          onLayout={(e) => mark("donate", e)}
        >
          <View style={styles.stack}>
            <Body>{donations.summary}</Body>
            <Body muted>{donations.purpose}</Body>
          </View>
          <View style={styles.list}>
            {donations.channels.map((ch) => (
              <Pressable
                key={ch.label}
                testID={`copy-${ch.provider}`}
                onPress={() => void copy(ch)}
                accessibilityRole="button"
                accessibilityLabel={`Copy ${ch.label}: ${ch.accountIdentifier}`}
                style={({ pressed }) => [
                  styles.donation,
                  hairline,
                  pressed && { backgroundColor: tokens.bg.surfaceRaised },
                ]}
              >
                <View style={styles.flex}>
                  <Text
                    style={[
                      typography.microLabel,
                      { color: tokens.text.secondary },
                    ]}
                  >
                    {ch.provider}
                  </Text>
                  <Text
                    style={[
                      typography.gradeMono,
                      styles.account,
                      { color: tokens.text.primary },
                    ]}
                    selectable
                  >
                    {ch.accountIdentifier}
                  </Text>
                </View>
                <Copy
                  size={18}
                  strokeWidth={1.5}
                  color={tokens.text.secondary}
                />
              </Pressable>
            ))}
          </View>
          <View style={[styles.stack, styles.afterList]}>
            <Body muted>{donations.closingLines.join(" ")}</Body>
          </View>
        </Section>

        <Section
          title={dedication.word}
          collapsible
          testID="section-dedication"
        >
          <View style={styles.stack}>
            {dedication.paragraphs.map((p) => (
              <Body key={p} muted>
                {p}
              </Body>
            ))}
            <Body>{dedication.signOff}</Body>
          </View>
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: primitives.spacing.lg },
  flex: { flex: 1, gap: 2 },
  title: { marginTop: primitives.spacing.lg, paddingTop: 4 },
  jumpBar: { marginTop: primitives.spacing.sm },
  jumpRow: {
    gap: primitives.spacing.sm,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
  },
  stack: { gap: primitives.spacing.md },
  list: { marginTop: primitives.spacing.lg },
  afterList: { marginTop: primitives.spacing.lg },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: primitives.spacing.sm,
    rowGap: primitives.spacing.md,
  },
  callChip: {
    minHeight: 40,
    justifyContent: "center",
    borderWidth: 1,
    ...shape.control,
    paddingHorizontal: primitives.spacing.md,
  },
  ethic: {
    flexDirection: "row",
    alignItems: "center",
    gap: primitives.spacing.md,
  },
  iconRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  small: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  place: {
    flexDirection: "row",
    alignItems: "center",
    gap: primitives.spacing.md,
    borderTopWidth: 1,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
  },
  donation: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: primitives.spacing.md,
    borderTopWidth: 1,
    paddingHorizontal: primitives.spacing.lg,
    paddingVertical: primitives.spacing.md,
  },
  account: { fontSize: 15, lineHeight: 20 },
});
