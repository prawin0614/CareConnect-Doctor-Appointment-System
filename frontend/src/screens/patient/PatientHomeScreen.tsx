import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radii, spacing } from "../../constants/theme";
import { useSession } from "../../services/SessionContext";
import type { RootStackParamList } from "../../navigation/navigationTypes";

type Props = NativeStackScreenProps<RootStackParamList, "PatientDashboard">;

export function PatientHomeScreen({ navigation }: Props) {
  const { user, signOut } = useSession();
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const name = user?.name?.trim();
  const firstName = name?.split(/\s+/)[0];

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      setSignOutError("Unable to sign out. Please try again.");
    }
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brandLockup}>
            <View style={styles.brandMark}>
              <Ionicons color={colors.white} name="medical-outline" size={20} />
            </View>
            <Text style={styles.brand}>CareConnect</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityLabel="Open profile"
              accessibilityRole="button"
              onPress={() => navigation.navigate("PatientProfile")}
              style={styles.iconButton}
              testID="open-profile"
            >
              <Ionicons color={colors.ink} name="person-outline" size={20} />
            </Pressable>
            <Pressable
              accessibilityLabel="Sign out"
              accessibilityRole="button"
              onPress={() => void handleSignOut()}
              style={styles.iconButton}
              testID="sign-out"
            >
              <Ionicons color={colors.inkSoft} name="log-out-outline" size={20} />
            </Pressable>
          </View>
        </View>

        <View style={styles.welcomeCard}>
          <View style={styles.welcomeCopy}>
            <Text style={styles.eyebrow}>YOUR CARE, ALL IN ONE PLACE</Text>
            <Text style={styles.title}>
              {firstName ? `Welcome back, ${firstName}` : "Welcome to CareConnect"}
            </Text>
            <Text style={styles.welcomeBody}>
              Find the care you need, whenever you need it.
            </Text>
          </View>
          <View style={styles.welcomeIcon}>
            <Ionicons color="#D9E7F5" name="heart-outline" size={30} />
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Your care</Text>
          <Text style={styles.sectionCaption}>What would you like to do?</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Explore specialties"
          onPress={() => navigation.navigate("PatientSpecialties")}
          style={({ pressed }) => [styles.featureCard, pressed && styles.pressed]}
          testID="specialties-card"
        >
          <View style={[styles.featureIcon, styles.specialtyIcon]}>
            <Ionicons color="#6154A4" name="apps-outline" size={23} />
          </View>
          <View style={styles.cardCopy}>
            <Text style={styles.cardTitle}>Explore specialties</Text>
            <Text style={styles.cardDescription}>
              Browse care by medical specialty
            </Text>
          </View>
          <Ionicons color={colors.muted} name="chevron-forward" size={19} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Browse clinics"
          onPress={() => navigation.navigate("PatientClinics")}
          style={({ pressed }) => [
            styles.featureCard,
            styles.clinicCard,
            pressed && styles.pressed,
          ]}
          testID="clinics-card"
        >
          <View style={[styles.featureIcon, styles.clinicIcon]}>
            <Ionicons color="#26799A" name="location-outline" size={22} />
          </View>
          <View style={styles.cardCopy}>
            <Text style={styles.cardTitle}>Browse clinics</Text>
            <Text style={styles.cardDescription}>
              Find a clinic and view its details
            </Text>
          </View>
          <Ionicons color={colors.muted} name="chevron-forward" size={19} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open notifications"
          onPress={() => navigation.navigate("PatientNotifications")}
          style={({ pressed }) => [
            styles.notificationLink,
            pressed && styles.pressed,
          ]}
          testID="notifications-link"
        >
          <View style={styles.notificationLinkIcon}>
            <Ionicons
              color="#735CA8"
              name="notifications-outline"
              size={22}
            />
          </View>
          <View style={styles.cardCopy}>
            <Text style={styles.profileLinkTitle}>Notifications</Text>
            <Text style={styles.cardDescription}>
              View delivered appointment reminders
            </Text>
          </View>
          <Ionicons color={colors.muted} name="chevron-forward" size={19} />
        </Pressable>

        <View style={styles.secondaryCards}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Find doctors"
            onPress={() => navigation.navigate("PatientDoctorSearch")}
            style={({ pressed }) => [
              styles.secondaryCard,
              pressed && styles.pressed,
            ]}
            testID="find-doctors-card"
          >
            <View style={[styles.featureIcon, styles.doctorIcon]}>
              <Ionicons color="#26799A" name="search-outline" size={22} />
            </View>
            <Text style={styles.secondaryTitle}>Find doctors</Text>
            <Text style={styles.secondaryDescription}>
              Browse approved doctors by name or specialty
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My appointments"
            onPress={() => navigation.navigate("PatientAppointments")}
            style={({ pressed }) => [
              styles.secondaryCard,
              pressed && styles.pressed,
            ]}
            testID="appointments-card"
          >
            <View style={[styles.featureIcon, styles.appointmentsIcon]}>
              <Ionicons color="#B4693E" name="calendar-clear-outline" size={22} />
            </View>
            <Text style={styles.secondaryTitle}>My appointments</Text>
            <Text style={styles.secondaryDescription}>
              Keep track of your visits
            </Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("PatientProfile")}
          style={({ pressed }) => [styles.profileLink, pressed && styles.pressed]}
          testID="profile-link"
        >
          <View style={styles.profileLinkIcon}>
            <Ionicons color={colors.primaryDark} name="person-circle-outline" size={24} />
          </View>
          <View style={styles.cardCopy}>
            <Text style={styles.profileLinkTitle}>Your profile</Text>
            <Text style={styles.cardDescription}>Manage your account details</Text>
          </View>
          <Ionicons color={colors.muted} name="chevron-forward" size={19} />
        </Pressable>

        {signOutError ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {signOutError}
          </Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.canvas, flex: 1 },
  content: { paddingBottom: spacing.xxl, paddingHorizontal: spacing.xl },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: spacing.xl,
    paddingTop: spacing.sm,
  },
  brandLockup: { alignItems: "center", flexDirection: "row" },
  brandMark: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 12,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  brand: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginLeft: spacing.sm,
  },
  headerActions: { flexDirection: "row", gap: spacing.sm },
  iconButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  welcomeCard: {
    alignItems: "center",
    backgroundColor: colors.ink,
    borderRadius: 26,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 180,
    overflow: "hidden",
    padding: spacing.xl,
  },
  welcomeCopy: { flex: 1, paddingRight: spacing.sm },
  eyebrow: {
    color: "#B9D2D7",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.15,
  },
  title: {
    color: colors.white,
    fontSize: 27,
    fontWeight: "700",
    letterSpacing: -0.6,
    lineHeight: 33,
    marginTop: spacing.md,
  },
  welcomeBody: {
    color: "#D4E1E3",
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.sm,
    maxWidth: 220,
  },
  welcomeIcon: {
    alignItems: "center",
    backgroundColor: "#2B5759",
    borderRadius: 24,
    height: 58,
    justifyContent: "center",
    width: 58,
  },
  sectionHeading: { marginBottom: spacing.md, marginTop: spacing.xxl },
  sectionTitle: { color: colors.ink, fontSize: 20, fontWeight: "700" },
  sectionCaption: { color: colors.inkSoft, fontSize: 13, marginTop: spacing.xs },
  featureCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 94,
    padding: spacing.lg,
  },
  featureIcon: {
    alignItems: "center",
    borderRadius: 15,
    height: 46,
    justifyContent: "center",
    width: 46,
  },
  specialtyIcon: { backgroundColor: "#F0EEFA" },
  clinicIcon: { backgroundColor: "#E9F4F8" },
  doctorIcon: { backgroundColor: "#E9F4F8" },
  appointmentsIcon: { backgroundColor: "#FBF0E9" },
  cardCopy: { flex: 1, marginLeft: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  cardDescription: {
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  clinicCard: { marginTop: spacing.md },
  notificationLink: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.md,
    minHeight: 78,
    paddingHorizontal: spacing.lg,
  },
  notificationLinkIcon: {
    alignItems: "center",
    backgroundColor: "#F0EEFA",
    borderRadius: 14,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  secondaryCards: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  secondaryCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flex: 1,
    minHeight: 176,
    padding: spacing.lg,
  },
  secondaryTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "700",
    marginTop: spacing.md,
  },
  secondaryDescription: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 16,
    marginTop: spacing.xs,
  },
  profileLink: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.lg,
    minHeight: 78,
    paddingHorizontal: spacing.lg,
  },
  profileLinkIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  profileLinkTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  pressed: { opacity: 0.84 },
  error: {
    color: colors.error,
    fontSize: 12,
    marginTop: spacing.md,
    textAlign: "center",
  },
});
