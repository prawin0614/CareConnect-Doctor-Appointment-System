import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { getDoctorProfile } from "../../services/doctorService";
import type {
  DoctorProfile,
  DoctorVerificationStatus,
} from "../../types/doctor";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "DoctorVerification">;

const statusContent: Record<
  DoctorVerificationStatus,
  { title: string; description: string; icon: keyof typeof Ionicons.glyphMap }
> = {
  pending: {
    title: "Pending",
    description:
      "Your profile has been submitted and is waiting for admin verification.",
    icon: "time-outline",
  },
  approved: {
    title: "Approved",
    description: "Your doctor profile has been approved.",
    icon: "checkmark-circle-outline",
  },
  rejected: {
    title: "Rejected",
    description:
      "Your doctor profile was rejected. Contact the CareConnect team if you have questions.",
    icon: "close-circle-outline",
  },
};

export function DoctorVerificationScreen({ navigation }: Props) {
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProfile = async () => {
    setIsLoading(true);
    setError("");
    try {
      setProfile(await getDoctorProfile());
    } catch (loadFailure) {
      setError(
        getApiErrorMessage(loadFailure, "Unable to load verification status."),
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
  }, []);

  if (isLoading) {
    return <LoadingIndicator label="Checking your verification status..." />;
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Back to dashboard"
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.headerButton}
        >
          <Ionicons color={colors.ink} name="arrow-back" size={20} />
        </Pressable>
        <Text style={styles.headerTitle}>Verification</Text>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.eyebrow}>DOCTOR PROFILE</Text>
      <Text style={styles.title}>Verification status</Text>
      <Text style={styles.subtitle}>
        Your profile status is provided by CareConnect.
      </Text>

      {error ? (
        <View style={styles.emptyState}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadProfile()}
            testID="retry-verification"
          />
        </View>
      ) : profile ? (
        <StatusCard status={profile.verificationStatus} />
      ) : (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Ionicons color={colors.primaryDark} name="document-text-outline" size={26} />
          </View>
          <Text style={styles.emptyTitle}>No profile submitted yet</Text>
          <Text style={styles.emptyCopy}>
            Create your professional profile to submit it for verification.
          </Text>
          <SecondaryButton
            label="Create doctor profile"
            onPress={() => navigation.navigate("DoctorProfile")}
            testID="create-doctor-profile"
          />
        </View>
      )}

      {profile ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate("DoctorProfile")}
          style={({ pressed }) => [
            styles.profileLink,
            pressed && styles.pressed,
          ]}
          testID="edit-doctor-profile"
        >
          <Text style={styles.profileLinkText}>View or edit professional profile</Text>
          <Ionicons color={colors.primaryDark} name="chevron-forward" size={19} />
        </Pressable>
      ) : null}
    </ScreenLayout>
  );
}

function StatusCard({ status }: { status: DoctorVerificationStatus }) {
  const content = statusContent[status];
  const style = statusStyles[status];
  return (
    <View style={styles.statusCard} testID="verification-status-card">
      <View style={[styles.statusIcon, { backgroundColor: style.background }]}>
        <Ionicons color={style.color} name={content.icon} size={29} />
      </View>
      <View style={[styles.statusBadge, { backgroundColor: style.background }]}>
        <Text style={[styles.statusText, { color: style.color }]}>
          {content.title}
        </Text>
      </View>
      <Text style={styles.statusDescription}>{content.description}</Text>
    </View>
  );
}

const statusStyles: Record<
  DoctorVerificationStatus,
  { color: string; background: string }
> = {
  pending: { color: "#9B6B22", background: "#FFF4E2" },
  approved: { color: colors.primaryDark, background: "#E7F2F5" },
  rejected: { color: colors.error, background: colors.errorSoft },
};

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xl,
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
  headerTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  headerSpacer: { width: 42 },
  eyebrow: {
    color: colors.primary,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  title: {
    color: colors.ink,
    fontSize: 27,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginTop: spacing.sm,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  statusCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xxl,
    padding: spacing.xl,
  },
  statusIcon: {
    alignItems: "center",
    borderRadius: radii.pill,
    height: 66,
    justifyContent: "center",
    width: 66,
  },
  statusBadge: {
    borderRadius: radii.pill,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  statusText: { fontSize: 13, fontWeight: "700" },
  statusDescription: {
    color: colors.inkSoft,
    fontSize: 14,
    lineHeight: 22,
    marginTop: spacing.lg,
    textAlign: "center",
  },
  emptyState: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xxl,
    padding: spacing.xl,
  },
  emptyIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    height: 58,
    justifyContent: "center",
    width: 58,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700",
    marginTop: spacing.lg,
  },
  emptyCopy: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.sm,
    textAlign: "center",
  },
  profileLink: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.lg,
    minHeight: 52,
    paddingHorizontal: spacing.sm,
  },
  profileLinkText: {
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: "600",
  },
  pressed: { opacity: 0.84 },
});
