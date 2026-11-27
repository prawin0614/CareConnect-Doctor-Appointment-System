import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radii, spacing, typography } from "../../constants/theme";
import { useSession } from "../../services/SessionContext";
import type { RootStackParamList } from "../../navigation/navigationTypes";

const dashboardCopy = {
  patient: {
    eyebrow: "PATIENT SPACE",
    description: "You are signed in to your patient account.",
  },
  doctor: {
    eyebrow: "DOCTOR SPACE",
    description: "You are signed in to your doctor account.",
  },
  admin: {
    eyebrow: "ADMINISTRATION",
    description: "You are signed in to your administrator account.",
  },
} as const;

export function DashboardScreen() {
  const { user, signOut } = useSession();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const role =
    user?.role === "doctor" || user?.role === "admin" ? user.role : "patient";
  const content = dashboardCopy[role];
  const roleLabel = role === "admin" ? "Admin" : role[0].toUpperCase() + role.slice(1);
  const displayName = user?.name?.trim();

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.brandMark}>
          <Ionicons color={colors.white} name="medical-outline" size={21} />
        </View>
        <Text style={styles.brand}>CareConnect</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => void signOut()}
          style={styles.signOut}
          testID="sign-out"
        >
          <Text style={styles.signOutLabel}>Sign out</Text>
        </Pressable>
      </View>
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>{content.eyebrow}</Text>
        <Text style={styles.title}>
          {displayName ? `Welcome, ${displayName}.` : "Welcome to CareConnect."}
        </Text>
        <Text style={styles.description}>{content.description}</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign-in successful</Text>
          {user?.name ? <Text style={styles.cardBody}>Name: {user.name}</Text> : null}
          {user?.email ? <Text style={styles.cardBody}>Email: {user.email}</Text> : null}
          <Text style={styles.cardBody}>Role: {roleLabel}</Text>
        </View>
        {role === "doctor" ? (
          <View style={styles.doctorActions}>
            <Text style={styles.sectionTitle}>Doctor workspace</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("DoctorProfile")}
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.actionPressed,
              ]}
              testID="doctor-profile-navigation"
            >
              <View style={styles.actionIcon}>
                <Ionicons
                  color={colors.primaryDark}
                  name="medkit-outline"
                  size={21}
                />
              </View>
              <View style={styles.actionCopy}>
                <Text style={styles.actionTitle}>Professional profile</Text>
                <Text style={styles.actionDescription}>
                  Create or update your doctor details
                </Text>
              </View>
              <Ionicons color={colors.muted} name="chevron-forward" size={19} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("DoctorAvailability")}
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.actionPressed,
              ]}
              testID="doctor-availability-navigation"
            >
              <View style={styles.availabilityIcon}>
                <Ionicons
                  color={colors.primaryDark}
                  name="calendar-outline"
                  size={21}
                />
              </View>
              <View style={styles.actionCopy}>
                <Text style={styles.actionTitle}>Availability calendar</Text>
                <Text style={styles.actionDescription}>
                  Manage your published dates and time slots
                </Text>
              </View>
              <Ionicons color={colors.muted} name="chevron-forward" size={19} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("DoctorAppointments")}
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.actionPressed,
              ]}
              testID="doctor-appointments-navigation"
            >
              <View style={styles.appointmentsIcon}>
                <Ionicons
                  color={colors.primaryDark}
                  name="calendar-clear-outline"
                  size={21}
                />
              </View>
              <View style={styles.actionCopy}>
                <Text style={styles.actionTitle}>Appointments</Text>
                <Text style={styles.actionDescription}>
                  Review requests and manage patient visits
                </Text>
              </View>
              <Ionicons color={colors.muted} name="chevron-forward" size={19} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate("DoctorVerification")}
              style={({ pressed }) => [
                styles.actionCard,
                pressed && styles.actionPressed,
              ]}
              testID="doctor-verification-navigation"
            >
              <View style={styles.verificationIcon}>
                <Ionicons
                  color="#26799A"
                  name="shield-checkmark-outline"
                  size={21}
                />
              </View>
              <View style={styles.actionCopy}>
                <Text style={styles.actionTitle}>Verification status</Text>
                <Text style={styles.actionDescription}>
                  Check the status of your profile
                </Text>
              </View>
              <Ionicons color={colors.muted} name="chevron-forward" size={19} />
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: colors.canvas, flex: 1 },
  header: {
    alignItems: "center",
    flexDirection: "row",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  brandMark: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 11,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  brand: { color: colors.ink, fontSize: 16, fontWeight: "700", marginLeft: spacing.sm },
  signOut: { marginLeft: "auto", padding: spacing.sm },
  signOutLabel: { color: colors.primaryDark, fontSize: 13, fontWeight: "600" },
  body: { flexGrow: 1, justifyContent: "center", padding: spacing.xl },
  eyebrow: { color: colors.primary, fontSize: 10, fontWeight: "700", letterSpacing: 1.5 },
  title: { color: colors.ink, fontSize: 32, fontWeight: "700", lineHeight: 38, marginTop: spacing.md },
  description: { color: colors.inkSoft, fontSize: typography.body, lineHeight: 24, marginTop: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xxl,
    padding: spacing.xl,
  },
  cardTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  cardBody: { color: colors.inkSoft, fontSize: 13, lineHeight: 20, marginTop: spacing.sm },
  doctorActions: { marginTop: spacing.xl },
  sectionTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700",
    marginBottom: spacing.md,
  },
  actionCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.sm,
    minHeight: 76,
    paddingHorizontal: spacing.lg,
  },
  actionIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  verificationIcon: {
    alignItems: "center",
    backgroundColor: "#E9F4F8",
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  availabilityIcon: {
    alignItems: "center",
    backgroundColor: "#F0EEFA",
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  appointmentsIcon: {
    alignItems: "center",
    backgroundColor: "#FBF0E9",
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  actionCopy: { flex: 1, marginLeft: spacing.md },
  actionTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  actionDescription: {
    color: colors.inkSoft,
    fontSize: 11,
    marginTop: spacing.xs,
  },
  actionPressed: { opacity: 0.84 },
});
