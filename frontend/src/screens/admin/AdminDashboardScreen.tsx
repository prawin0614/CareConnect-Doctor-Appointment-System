import { useCallback, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { useSession } from "../../services/SessionContext";
import { getAdminDashboard } from "../../services/adminService";
import type { AdminDashboardData } from "../../types/admin";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "AdminDashboard">;

const statCards = [
  {
    key: "totalPatients",
    label: "Total patients",
    icon: "people-outline",
    color: "#26799A",
    background: "#E9F4F8",
  },
  {
    key: "activeDoctors",
    label: "Active doctors",
    icon: "medkit-outline",
    color: colors.primaryDark,
    background: colors.primarySoft,
  },
  {
    key: "pendingDoctors",
    label: "Pending doctors",
    icon: "time-outline",
    color: "#9B6B22",
    background: "#FFF4E2",
  },
] as const;

function appointmentLabel(status: string) {
  return status
    .split("_")
    .map((part) => part[0] + part.slice(1).toLowerCase())
    .join(" ");
}

export function AdminDashboardScreen({ navigation }: Props) {
  const { user, signOut } = useSession();
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [signOutError, setSignOutError] = useState("");

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setDashboard(await getAdminDashboard());
    } catch (loadError) {
      setError(
        getApiErrorMessage(loadError, "Unable to load admin dashboard data."),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadDashboard();
    }, [loadDashboard]),
  );

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch {
      setSignOutError("Unable to sign out. Please try again.");
    }
  };

  if (isLoading) {
    return <LoadingIndicator label="Loading admin dashboard..." />;
  }

  const appointmentsByStatus = dashboard?.appointmentsByStatus ?? {};
  const totalAppointments = Object.values(appointmentsByStatus).reduce(
    (total, count) => total + count,
    0,
  );

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.brandLockup}>
          <View style={styles.brandMark}>
            <Ionicons color={colors.white} name="medical-outline" size={19} />
          </View>
          <View>
            <Text style={styles.brand}>CareConnect</Text>
            <Text style={styles.headerLabel}>ADMINISTRATION</Text>
          </View>
        </View>
        <Pressable
          accessibilityLabel="Sign out"
          accessibilityRole="button"
          onPress={() => void handleSignOut()}
          style={styles.signOut}
          testID="admin-sign-out"
        >
          <Ionicons color={colors.inkSoft} name="log-out-outline" size={20} />
        </Pressable>
      </View>

      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>OPERATIONS OVERVIEW</Text>
        <Text style={styles.heroTitle}>
          {user?.name?.trim() ? `Welcome, ${user.name.trim()}` : "Admin dashboard"}
        </Text>
        <Text style={styles.heroCopy}>
          A clear view of your care network and applications.
        </Text>
      </View>

      {signOutError ? (
        <FeedbackMessage message={signOutError} tone="error" />
      ) : null}
      {error ? (
        <View style={styles.errorCard}>
          <FeedbackMessage message={error} tone="error" />
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadDashboard()}
            style={styles.retry}
            testID="retry-admin-dashboard"
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : dashboard ? (
        <>
          <View style={styles.statsGrid}>
            {statCards.map((card) => (
              <View key={card.key} style={styles.statCard}>
                <View
                  style={[
                    styles.statIcon,
                    { backgroundColor: card.background },
                  ]}
                >
                  <Ionicons color={card.color} name={card.icon} size={19} />
                </View>
                <Text style={styles.statValue}>{dashboard[card.key]}</Text>
                <Text style={styles.statLabel}>{card.label}</Text>
              </View>
            ))}
            <View style={styles.statCard}>
              <View style={styles.statIcon}>
                <Ionicons color="#735CA8" name="calendar-outline" size={19} />
              </View>
              <Text style={styles.statValue}>{totalAppointments}</Text>
              <Text style={styles.statLabel}>Appointments</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("AdminDoctorApplications")}
            style={({ pressed }) => [
              styles.applicationsCard,
              pressed && styles.pressed,
            ]}
            testID="open-doctor-applications"
          >
            <View style={styles.applicationIcon}>
              <Ionicons color="#9B6B22" name="document-text-outline" size={23} />
            </View>
            <View style={styles.applicationCopy}>
              <Text style={styles.applicationTitle}>Doctor applications</Text>
              <Text style={styles.applicationDescription}>
                Review profiles awaiting verification
              </Text>
            </View>
            <View style={styles.pendingCount}>
              <Text style={styles.pendingCountText}>
                {dashboard.pendingDoctors}
              </Text>
            </View>
            <Ionicons color={colors.muted} name="chevron-forward" size={18} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("AdminReviews")}
            style={({ pressed }) => [
              styles.applicationsCard,
              pressed && styles.pressed,
            ]}
            testID="open-review-moderation"
          >
            <View style={styles.reviewModerationIcon}>
              <Ionicons color="#735CA8" name="star-outline" size={22} />
            </View>
            <View style={styles.applicationCopy}>
              <Text style={styles.applicationTitle}>Review moderation</Text>
              <Text style={styles.applicationDescription}>
                Approve or reject patient-submitted reviews
              </Text>
            </View>
            <Ionicons color={colors.muted} name="chevron-forward" size={18} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("AdminSpecialties")}
            style={({ pressed }) => [
              styles.applicationsCard,
              pressed && styles.pressed,
            ]}
            testID="open-specialty-management"
          >
            <View style={styles.specialtiesIcon}>
              <Ionicons color="#26799A" name="medical-outline" size={22} />
            </View>
            <View style={styles.applicationCopy}>
              <Text style={styles.applicationTitle}>Specialties</Text>
              <Text style={styles.applicationDescription}>
                Manage active and inactive medical specialties
              </Text>
            </View>
            <Ionicons color={colors.muted} name="chevron-forward" size={18} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("AdminClinics")}
            style={({ pressed }) => [
              styles.applicationsCard,
              pressed && styles.pressed,
            ]}
            testID="open-clinic-management"
          >
            <View style={styles.clinicsIcon}>
              <Ionicons color="#735CA8" name="business-outline" size={22} />
            </View>
            <View style={styles.applicationCopy}>
              <Text style={styles.applicationTitle}>Clinics</Text>
              <Text style={styles.applicationDescription}>
                Manage clinic details and opening hours
              </Text>
            </View>
            <Ionicons color={colors.muted} name="chevron-forward" size={18} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("AdminDoctors")}
            style={({ pressed }) => [
              styles.applicationsCard,
              pressed && styles.pressed,
            ]}
            testID="open-doctor-management"
          >
            <View style={styles.doctorsIcon}>
              <Ionicons color="#26799A" name="medkit-outline" size={22} />
            </View>
            <View style={styles.applicationCopy}>
              <Text style={styles.applicationTitle}>Doctors</Text>
              <Text style={styles.applicationDescription}>
                Search approved doctor profiles
              </Text>
            </View>
            <Ionicons color={colors.muted} name="chevron-forward" size={18} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate("AdminPatients")}
            style={({ pressed }) => [
              styles.applicationsCard,
              pressed && styles.pressed,
            ]}
            testID="open-patient-management"
          >
            <View style={styles.patientsIcon}>
              <Ionicons color={colors.primaryDark} name="people-outline" size={22} />
            </View>
            <View style={styles.applicationCopy}>
              <Text style={styles.applicationTitle}>Patients</Text>
              <Text style={styles.applicationDescription}>
                Search and manage patient accounts
              </Text>
            </View>
            <Ionicons color={colors.muted} name="chevron-forward" size={18} />
          </Pressable>

          <View style={styles.appointmentsCard}>
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>Appointments</Text>
                <Text style={styles.sectionSubtitle}>
                  Counts by current status
                </Text>
              </View>
              <View style={styles.cancelledCount}>
                <Text style={styles.cancelledValue}>
                  {dashboard.cancellationCount}
                </Text>
                <Text style={styles.cancelledLabel}>Cancelled</Text>
              </View>
            </View>
            {Object.entries(appointmentsByStatus).length ? (
              Object.entries(appointmentsByStatus).map(([status, count]) => (
                <View key={status} style={styles.statusRow}>
                  <Text style={styles.statusLabel}>
                    {appointmentLabel(status)}
                  </Text>
                  <Text style={styles.statusCount}>{count}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.emptyAppointments}>
                No appointment statistics are available yet.
              </Text>
            )}
          </View>
        </>
      ) : null}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
  },
  brandLockup: { alignItems: "center", flexDirection: "row" },
  brandMark: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 11,
    height: 38,
    justifyContent: "center",
    marginRight: spacing.sm,
    width: 38,
  },
  brand: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  headerLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
    marginTop: 2,
  },
  signOut: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  hero: {
    backgroundColor: colors.ink,
    borderRadius: 25,
    marginBottom: spacing.xl,
    padding: spacing.xl,
  },
  heroEyebrow: {
    color: "#B9D2D7",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.3,
  },
  heroTitle: {
    color: colors.white,
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginTop: spacing.md,
  },
  heroCopy: {
    color: "#D4E1E3",
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.sm,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    justifyContent: "space-between",
  },
  statCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexBasis: "48%",
    flexGrow: 1,
    minHeight: 132,
    padding: spacing.lg,
  },
  statIcon: {
    alignItems: "center",
    backgroundColor: "#F0EEFA",
    borderRadius: 13,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  statValue: {
    color: colors.ink,
    fontSize: 26,
    fontWeight: "700",
    marginTop: spacing.md,
  },
  statLabel: { color: colors.inkSoft, fontSize: 11, marginTop: 2 },
  applicationsCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.md,
    minHeight: 86,
    padding: spacing.lg,
  },
  applicationIcon: {
    alignItems: "center",
    backgroundColor: "#FFF4E2",
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  reviewModerationIcon: {
    alignItems: "center",
    backgroundColor: "#F0EEFA",
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  specialtiesIcon: {
    alignItems: "center",
    backgroundColor: "#E9F4F8",
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  clinicsIcon: {
    alignItems: "center",
    backgroundColor: "#F0EEFA",
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  doctorsIcon: {
    alignItems: "center",
    backgroundColor: "#E9F4F8",
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  patientsIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  applicationCopy: { flex: 1, marginLeft: spacing.md },
  applicationTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  applicationDescription: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 16,
    marginTop: spacing.xs,
  },
  pendingCount: {
    alignItems: "center",
    backgroundColor: "#FFF4E2",
    borderRadius: radii.pill,
    height: 28,
    justifyContent: "center",
    marginRight: spacing.sm,
    minWidth: 28,
    paddingHorizontal: spacing.xs,
  },
  pendingCountText: { color: "#9B6B22", fontSize: 12, fontWeight: "700" },
  appointmentsCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  sectionHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  sectionSubtitle: { color: colors.inkSoft, fontSize: 11, marginTop: 3 },
  cancelledCount: { alignItems: "flex-end" },
  cancelledValue: { color: colors.error, fontSize: 18, fontWeight: "700" },
  cancelledLabel: { color: colors.muted, fontSize: 10, marginTop: 1 },
  statusRow: {
    alignItems: "center",
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 42,
  },
  statusLabel: { color: colors.inkSoft, fontSize: 12 },
  statusCount: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  emptyAppointments: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    paddingVertical: spacing.sm,
  },
  errorCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.lg,
  },
  retry: { alignSelf: "flex-end", padding: spacing.sm },
  retryText: { color: colors.primaryDark, fontSize: 13, fontWeight: "700" },
  pressed: { opacity: 0.84 },
});
