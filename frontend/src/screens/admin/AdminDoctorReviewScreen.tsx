import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { DoctorAvatar } from "../../components/DoctorAvatar";
import { ScreenLayout } from "../../components/ScreenLayout";
import {
  colors,
  radii,
  spacing,
  typography,
} from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { updateDoctorVerification } from "../../services/adminService";
import {
  listActiveClinics,
  listActiveSpecialties,
} from "../../services/doctorService";
import type { AdminDoctorApplication } from "../../types/admin";
import type { DoctorOption } from "../../types/doctor";
import type { DoctorVerificationStatus } from "../../types/doctor";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "AdminDoctorReview">;

const verificationLabels: Record<DoctorVerificationStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
};

export function AdminDoctorReviewScreen({ navigation, route }: Props) {
  const [doctor, setDoctor] = useState<AdminDoctorApplication>(
    route.params.doctor,
  );
  const [isUpdating, setIsUpdating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [specialties, setSpecialties] = useState<DoctorOption[]>([]);
  const [clinics, setClinics] = useState<DoctorOption[]>([]);
  const [lookupError, setLookupError] = useState("");

  useEffect(() => {
    let active = true;
    const loadOptions = async () => {
      try {
        const [activeSpecialties, activeClinics] = await Promise.all([
          listActiveSpecialties(),
          listActiveClinics(),
        ]);
        if (active) {
          setSpecialties(activeSpecialties);
          setClinics(activeClinics);
        }
      } catch (loadError) {
        if (active) {
          setLookupError(
            getApiErrorMessage(
              loadError,
              "Unable to load specialty and clinic names.",
            ),
          );
        }
      }
    };
    void loadOptions();
    return () => {
      active = false;
    };
  }, []);

  const decide = async (verificationStatus: "approved" | "rejected") => {
    setIsUpdating(true);
    setError("");
    setSuccess("");
    try {
      const updatedDoctor = await updateDoctorVerification(
        doctor.id,
        verificationStatus,
      );
      setDoctor(updatedDoctor);
      setSuccess(
        `Decision recorded. Current status: ${verificationLabels[updatedDoctor.verificationStatus]}.`,
      );
    } catch (decisionError) {
      setError(
        getApiErrorMessage(
          decisionError,
          "Unable to update this doctor's verification status.",
        ),
      );
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Back to applications"
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.headerButton}
          testID="back-to-applications"
        >
          <Ionicons color={colors.ink} name="arrow-back" size={20} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>APPLICATION REVIEW</Text>
          <Text style={styles.headerTitle}>Doctor profile</Text>
        </View>
        <StatusBadge status={doctor.verificationStatus} />
      </View>

      <View style={styles.identityCard}>
        <DoctorAvatar
          photoUri={doctor.photoUrl}
          size={54}
          testID="admin-doctor-review-avatar"
        />
        <Text style={styles.identityTitle}>Professional application</Text>
        <Text style={styles.identitySubtitle}>
          Credentials and details returned by the admin applications API.
        </Text>
        <Identifier label="Doctor profile ID" value={doctor.id} />
        <Identifier label="Doctor account ID" value={doctor.userId} />
      </View>

      <View style={styles.detailsCard}>
        <Text style={styles.sectionTitle}>Professional details</Text>
        {lookupError ? (
          <Text style={styles.lookupNote}>
            Specialty and clinic names could not be loaded; the API-provided IDs
            are shown. {lookupError}
          </Text>
        ) : null}
        <DetailRow label="Qualifications" value={doctor.qualifications} />
        <DetailRow
          label="Registration number"
          value={doctor.registrationNumber}
        />
        <DetailRow label="Experience" value={`${doctor.experience} years`} />
        <DetailRow
          label="Consultation fee"
          value={String(doctor.consultationFee)}
        />
        <DetailRow
          label="Specialties"
          value={getOptionLabels(doctor.specialtyIds, specialties)}
        />
        <DetailRow
          label="Clinics"
          value={getOptionLabels(doctor.clinicIds, clinics)}
        />
        <DetailRow
          label="Languages spoken"
          value={doctor.languagesSpoken.join(", ")}
        />
        <DetailRow
          label="Consultation types"
          value={doctor.consultationTypes
            .map((type) => (type === "in-person" ? "In person" : "Telemedicine"))
            .join(", ")}
        />
        {doctor.bio ? <DetailRow label="Professional bio" value={doctor.bio} /> : null}
      </View>

      <View style={styles.statusCard}>
        <View style={styles.statusHeading}>
          <Ionicons
            color={colors.primaryDark}
            name="shield-checkmark-outline"
            size={21}
          />
          <Text style={styles.statusTitle}>Verification status</Text>
        </View>
        <StatusBadge status={doctor.verificationStatus} />
      </View>

      {error ? <FeedbackMessage message={error} tone="error" /> : null}
      {success ? (
        <View style={styles.successMessage} accessibilityLiveRegion="polite">
          <Ionicons color={colors.primaryDark} name="checkmark-circle-outline" size={19} />
          <Text style={styles.successText}>{success}</Text>
        </View>
      ) : null}

      {doctor.verificationStatus === "pending" ? (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: isUpdating, disabled: isUpdating }}
            disabled={isUpdating}
            onPress={() => void decide("approved")}
            style={({ pressed }) => [
              styles.approveButton,
              pressed && !isUpdating && styles.approvePressed,
              isUpdating && styles.disabled,
            ]}
            testID="approve-doctor"
          >
            {isUpdating ? (
              <ActivityIndicator color={colors.white} size="small" />
            ) : (
              <>
                <Ionicons
                  color={colors.white}
                  name="checkmark-circle-outline"
                  size={19}
                />
                <Text style={styles.approveText}>Approve application</Text>
              </>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: isUpdating }}
            disabled={isUpdating}
            onPress={() => void decide("rejected")}
            style={({ pressed }) => [
              styles.rejectButton,
              pressed && !isUpdating && styles.rejectPressed,
              isUpdating && styles.disabled,
            ]}
            testID="reject-doctor"
          >
            <Ionicons color={colors.error} name="close-circle-outline" size={19} />
            <Text style={styles.rejectText}>Reject application</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={styles.finalStatusNote}>
          This application already has a final verification status.
        </Text>
      )}
    </ScreenLayout>
  );
}

function StatusBadge({ status }: { status: DoctorVerificationStatus }) {
  const colorsByStatus: Record<
    DoctorVerificationStatus,
    { background: string; foreground: string }
  > = {
    pending: { background: "#FFF4E2", foreground: "#9B6B22" },
    approved: { background: "#E9F4F8", foreground: "#26799A" },
    rejected: { background: colors.errorSoft, foreground: colors.error },
  };
  const palette = colorsByStatus[status];
  return (
    <View style={[styles.statusBadge, { backgroundColor: palette.background }]}>
      <Text style={[styles.statusBadgeText, { color: palette.foreground }]}>
        {verificationLabels[status]}
      </Text>
    </View>
  );
}

function Identifier({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.identifier}>
      <Text style={styles.identifierLabel}>{label}</Text>
      <Text selectable style={styles.identifierValue}>
        {value}
      </Text>
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value || "—"}</Text>
    </View>
  );
}

function getOptionLabels(ids: string[], options: DoctorOption[]) {
  return ids
    .map((id) => options.find((option) => option.id === id)?.name ?? id)
    .join(", ");
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  header: {
    alignItems: "center",
    flexDirection: "row",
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
  headerCopy: { flex: 1, marginLeft: spacing.md },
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
  statusBadge: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
  statusBadgeText: { fontSize: 11, fontWeight: "700" },
  identityCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.lg,
  },
  identityTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    marginTop: spacing.md,
  },
  identitySubtitle: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  identifier: {
    alignSelf: "stretch",
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  identifierLabel: { color: colors.muted, fontSize: 10 },
  identifierValue: {
    color: colors.inkSoft,
    fontSize: 11,
    marginTop: 3,
  },
  detailsCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  lookupNote: {
    backgroundColor: "#E9F4F8",
    borderRadius: radii.input,
    color: colors.primaryDark,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: spacing.sm,
    padding: spacing.md,
  },
  detailRow: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: spacing.md,
  },
  detailLabel: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  detailValue: {
    color: colors.ink,
    fontSize: typography.body,
    lineHeight: 21,
    marginTop: spacing.xs,
  },
  statusCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.md,
    minHeight: 68,
    paddingHorizontal: spacing.lg,
  },
  statusHeading: { alignItems: "center", flexDirection: "row", gap: spacing.sm },
  statusTitle: { color: colors.ink, fontSize: 13, fontWeight: "600" },
  successMessage: {
    alignItems: "center",
    backgroundColor: "#E9F4F8",
    borderRadius: radii.input,
    flexDirection: "row",
    marginTop: spacing.md,
    padding: spacing.md,
  },
  successText: {
    color: colors.primaryDark,
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    marginLeft: spacing.sm,
  },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
  approveButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    minHeight: 54,
    paddingHorizontal: spacing.lg,
  },
  approvePressed: { backgroundColor: colors.primaryDark },
  approveText: { color: colors.white, fontSize: 14, fontWeight: "700" },
  rejectButton: {
    alignItems: "center",
    borderColor: "#E9C9C6",
    borderRadius: radii.button,
    borderWidth: 1,
    flexDirection: "row",
    gap: spacing.sm,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: spacing.lg,
  },
  rejectPressed: { backgroundColor: colors.errorSoft },
  rejectText: { color: colors.error, fontSize: 14, fontWeight: "700" },
  disabled: { opacity: 0.6 },
  finalStatusNote: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.lg,
    textAlign: "center",
  },
});
