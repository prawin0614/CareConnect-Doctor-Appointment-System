import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { DoctorAvatar } from "../../components/DoctorAvatar";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { getPendingDoctorApplications } from "../../services/adminService";
import type { AdminDoctorApplication } from "../../types/admin";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<
  RootStackParamList,
  "AdminDoctorApplications"
>;

export function AdminDoctorApplicationsScreen({ navigation }: Props) {
  const [applications, setApplications] = useState<AdminDoctorApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadApplications = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setApplications(await getPendingDoctorApplications());
    } catch (loadError) {
      setError(
        getApiErrorMessage(
          loadError,
          "Unable to load pending doctor applications.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadApplications();
    }, [loadApplications]),
  );

  if (isLoading) {
    return <LoadingIndicator label="Loading doctor applications..." />;
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Back to admin dashboard"
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.headerButton}
          testID="back-admin-dashboard"
        >
          <Ionicons color={colors.ink} name="arrow-back" size={20} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>ADMINISTRATION</Text>
          <Text style={styles.headerTitle}>Doctor applications</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.subtitle}>
        Review professional details and choose an approval decision.
      </Text>

      {error ? (
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadApplications()}
            testID="retry-doctor-applications"
          />
        </View>
      ) : applications.length === 0 ? (
        <View style={styles.stateCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="checkmark-done-outline"
              size={25}
            />
          </View>
          <Text style={styles.emptyTitle}>No pending applications</Text>
          <Text style={styles.emptyCopy}>
            There are no doctor profiles waiting for review.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.queueHeading}>
            <Text style={styles.queueTitle}>Awaiting review</Text>
            <View style={styles.queueCount}>
              <Text style={styles.queueCountText}>{applications.length}</Text>
            </View>
          </View>
          {applications.map((application) => (
            <Pressable
              accessibilityRole="button"
              key={application.id}
              onPress={() =>
                navigation.navigate("AdminDoctorReview", {
                  doctor: application,
                })
              }
              style={({ pressed }) => [
                styles.applicationCard,
                pressed && styles.pressed,
              ]}
              testID={`doctor-application-${application.id}`}
            >
              <View style={styles.cardTop}>
                <DoctorAvatar
                  photoUri={application.photoUrl}
                  size={42}
                  testID={`admin-application-avatar-${application.id}`}
                />
                <View style={styles.cardTitleCopy}>
                  <Text style={styles.applicationTitle}>
                    {application.qualifications}
                  </Text>
                  <Text style={styles.applicationSubtitle}>
                    Doctor application
                  </Text>
                </View>
                <View style={styles.pendingBadge}>
                  <Text style={styles.pendingBadgeText}>Pending</Text>
                </View>
              </View>
              <View style={styles.cardDetails}>
                <Detail label="Registration" value={application.registrationNumber} />
                <Detail
                  label="Experience"
                  value={`${application.experience} years`}
                />
              </View>
              <View style={styles.cardFooter}>
                <Text style={styles.reviewAction}>Review application</Text>
                <Ionicons
                  color={colors.primaryDark}
                  name="arrow-forward"
                  size={17}
                />
              </View>
            </Pressable>
          ))}
        </>
      )}
    </ScreenLayout>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  header: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: spacing.md,
  },
  headerButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  headerCopy: { flex: 1, marginLeft: spacing.md },
  headerSpacer: { width: spacing.md },
  eyebrow: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  headerTitle: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: "700",
    marginTop: 2,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: spacing.xl,
  },
  queueHeading: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: spacing.sm,
  },
  queueTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  queueCount: {
    alignItems: "center",
    backgroundColor: "#FFF4E2",
    borderRadius: radii.pill,
    height: 26,
    justifyContent: "center",
    marginLeft: spacing.sm,
    minWidth: 26,
    paddingHorizontal: spacing.xs,
  },
  queueCountText: { color: "#9B6B22", fontSize: 11, fontWeight: "700" },
  applicationCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  cardTop: { alignItems: "center", flexDirection: "row" },
  cardTitleCopy: { flex: 1, marginLeft: spacing.md },
  applicationTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  applicationSubtitle: {
    color: colors.inkSoft,
    fontSize: 11,
    marginTop: 3,
  },
  pendingBadge: {
    backgroundColor: "#FFF4E2",
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  pendingBadgeText: { color: "#9B6B22", fontSize: 10, fontWeight: "700" },
  cardDetails: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    marginTop: spacing.lg,
    paddingTop: spacing.md,
  },
  detail: { flex: 1 },
  detailLabel: { color: colors.muted, fontSize: 10 },
  detailValue: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "600",
    marginTop: spacing.xs,
  },
  cardFooter: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.md,
  },
  reviewAction: { color: colors.primaryDark, fontSize: 12, fontWeight: "700" },
  stateCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.xl,
  },
  emptyIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    height: 56,
    justifyContent: "center",
    width: 56,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    marginTop: spacing.md,
  },
  emptyCopy: {
    color: colors.inkSoft,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  pressed: { opacity: 0.84 },
});
