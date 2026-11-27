import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import {
  getAdminPatientDetails,
  updateAdminPatientStatus,
} from "../../services/adminService";
import type {
  AdminPatientDetails,
  UpdateAdminPatientStatusInput,
} from "../../types/admin";
import type { AppointmentRecord } from "../../types/appointment";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "AdminPatientDetails">;

export function AdminPatientDetailsScreen({
  navigation,
  route,
}: Props) {
  const patientId = route.params.patientId;
  const [details, setDetails] = useState<AdminPatientDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isStatusModalVisible, setIsStatusModalVisible] = useState(false);
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  const loadDetails = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      setDetails(await getAdminPatientDetails(patientId));
    } catch (loadError) {
      setError(
        getApiErrorMessage(loadError, "Unable to load patient details."),
      );
    } finally {
      setIsLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    void loadDetails();
  }, [loadDetails]);

  const patient = details?.patient;

  const closeStatusModal = () => {
    if (isSubmitting) return;
    setIsStatusModalVisible(false);
    setReason("");
    setFormError("");
  };

  const openStatusModal = () => {
    setReason("");
    setFormError("");
    setSuccess("");
    setIsStatusModalVisible(true);
  };

  const submitStatusChange = async () => {
    if (!patient || isSubmittingRef.current) return;
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 2 || trimmedReason.length > 500) {
      setFormError("Reason must be between 2 and 500 characters.");
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setFormError("");
    const input: UpdateAdminPatientStatusInput = {
      isActive: !patient.isActive,
      reason: trimmedReason,
    };
    try {
      const updatedPatient = await updateAdminPatientStatus(patient.id, input);
      setDetails((current) =>
        current ? { ...current, patient: updatedPatient } : current,
      );
      setSuccess(
        updatedPatient.isActive
          ? "Patient account reactivated."
          : "Patient account deactivated.",
      );
      setIsStatusModalVisible(false);
      setReason("");
    } catch (submitError) {
      setFormError(
        getApiErrorMessage(
          submitError,
          "Unable to update patient account status.",
        ),
      );
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (isLoading && !details) {
    return <LoadingIndicator label="Loading patient details..." />;
  }

  if (!details || error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage
            message={error || "Patient details are unavailable."}
            tone="error"
          />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadDetails()}
            testID="retry-admin-patient-details"
          />
        </View>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <Header
        isRefreshing={isLoading}
        onBack={() => navigation.goBack()}
        onRefresh={() => void loadDetails()}
      />
      <Text style={styles.eyebrow}>PATIENT ACCOUNT</Text>
      <Text style={styles.title}>{patient?.name}</Text>
      <Text selectable style={styles.subtitle}>
        {patient?.email}
      </Text>

      <View style={styles.profileCard}>
        <View style={styles.profileTop}>
          <View style={styles.avatar}>
            <Ionicons color={colors.primaryDark} name="person-outline" size={24} />
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileName}>{patient?.name}</Text>
            <Text style={styles.profileEmail}>{patient?.email}</Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              patient?.isActive ? styles.activeBadge : styles.inactiveBadge,
            ]}
          >
            <Text
              style={[
                styles.statusLabel,
                patient?.isActive ? styles.activeLabel : styles.inactiveLabel,
              ]}
            >
              {patient?.isActive ? "Active" : "Inactive"}
            </Text>
          </View>
        </View>
        <View style={styles.separator} />
        <Detail label="Patient ID" value={patient?.id ?? ""} />
        <Detail label="Account role" value={patient?.role ?? ""} />
        <Detail
          label="Created"
          value={formatDate(patient?.createdAt)}
        />
        <Detail
          label="Last updated"
          value={formatDate(patient?.updatedAt)}
        />
        <Text style={styles.privacyNote}>
          Only account details returned by the admin API are shown. Phone and
          authentication data are not exposed by this endpoint.
        </Text>
      </View>

      <FeedbackMessage message={success} tone="success" />
      <Pressable
        accessibilityRole="button"
        onPress={openStatusModal}
        style={({ pressed }) => [
          styles.statusAction,
          patient?.isActive ? styles.deactivateAction : styles.reactivateAction,
          pressed && styles.pressed,
        ]}
        testID="open-patient-status-action"
      >
        <Ionicons
          color={patient?.isActive ? colors.error : colors.success}
          name={patient?.isActive ? "person-remove-outline" : "person-add-outline"}
          size={18}
        />
        <Text
          style={[
            styles.statusActionLabel,
            patient?.isActive ? styles.deactivateLabel : styles.reactivateLabel,
          ]}
        >
          {patient?.isActive ? "Deactivate account" : "Reactivate account"}
        </Text>
      </Pressable>

      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.sectionTitle}>Appointment history</Text>
          <Text style={styles.sectionSubtitle}>
            {details.appointments.length}{" "}
            {details.appointments.length === 1 ? "record" : "records"}
          </Text>
        </View>
      </View>
      {details.appointments.length ? (
        details.appointments.map((appointment) => (
          <AppointmentCard appointment={appointment} key={appointment.id} />
        ))
      ) : (
        <View style={styles.emptyCard}>
          <Ionicons color={colors.primaryDark} name="calendar-outline" size={24} />
          <Text style={styles.emptyTitle}>No appointment history</Text>
          <Text style={styles.emptyCopy}>
            No appointment records were returned for this patient.
          </Text>
        </View>
      )}

      <Modal
        animationType="fade"
        onRequestClose={closeStatusModal}
        transparent
        visible={isStatusModalVisible}
      >
        <View style={styles.modalBackdrop}>
          <View accessibilityViewIsModal style={styles.modalCard}>
            <View style={styles.modalIcon}>
              <Ionicons
                color={patient?.isActive ? colors.error : colors.success}
                name={
                  patient?.isActive
                    ? "person-remove-outline"
                    : "person-add-outline"
                }
                size={23}
              />
            </View>
            <Text style={styles.modalTitle}>
              {patient?.isActive ? "Deactivate account?" : "Reactivate account?"}
            </Text>
            <Text style={styles.modalCopy}>
              This status change is recorded by the backend. Enter the reason
              before confirming.
            </Text>
            <Text style={styles.fieldLabel}>Reason (2-500 characters)</Text>
            <TextInput
              accessibilityLabel="Account status change reason"
              maxLength={500}
              multiline
              onChangeText={setReason}
              placeholder="Enter a reason"
              placeholderTextColor={colors.muted}
              style={styles.reasonInput}
              testID="patient-status-reason"
              textAlignVertical="top"
              value={reason}
            />
            <FeedbackMessage
              message={formError}
              tone="error"
            />
            <PrimaryButton
              disabled={isSubmitting}
              label={
                isSubmitting
                  ? "Saving..."
                  : patient?.isActive
                    ? "Confirm deactivation"
                    : "Confirm reactivation"
              }
              onPress={() => void submitStatusChange()}
              testID="confirm-patient-status"
            />
            <SecondaryButton
              disabled={isSubmitting}
              label="Cancel"
              onPress={closeStatusModal}
              testID="cancel-patient-status"
            />
          </View>
        </View>
      </Modal>
    </ScreenLayout>
  );
}

function Header({
  isRefreshing = false,
  onBack,
  onRefresh,
}: {
  isRefreshing?: boolean;
  onBack: () => void;
  onRefresh?: () => void;
}) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel="Back to patient directory"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
        testID="admin-patient-details-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>ADMIN PORTAL</Text>
        <Text style={styles.headerTitle}>Patient details</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh patient details"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-admin-patient-details"
        >
          {isRefreshing ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <Ionicons color={colors.ink} name="refresh-outline" size={20} />
          )}
        </Pressable>
      ) : (
        <View style={styles.headerSpacer} />
      )}
    </View>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text selectable style={styles.detailValue}>
        {value}
      </Text>
    </View>
  );
}

function AppointmentCard({ appointment }: { appointment: AppointmentRecord }) {
  return (
    <View
      style={styles.appointmentCard}
      testID={`admin-patient-appointment-${appointment.id}`}
    >
      <View style={styles.appointmentHeading}>
        <View style={styles.appointmentIcon}>
          <Ionicons
            color={colors.primaryDark}
            name="calendar-outline"
            size={18}
          />
        </View>
        <View style={styles.appointmentHeadingCopy}>
          <Text style={styles.appointmentDate}>
            {formatDate(appointment.slotStart)}
          </Text>
          <Text style={styles.appointmentTime}>
            {formatTime(appointment.slotStart)} – {formatTime(appointment.slotEnd)}
          </Text>
        </View>
        <View style={styles.appointmentStatus}>
          <Text style={styles.appointmentStatusLabel}>{appointment.status}</Text>
        </View>
      </View>
      <View style={styles.appointmentDetails}>
        <Detail label="Appointment ID" value={appointment.id} />
        <Detail label="Doctor record ID" value={appointment.doctorId} />
        <Detail label="Clinic record ID" value={appointment.clinicId} />
        <Detail
          label="Consultation type"
          value={
            appointment.consultationType === "in-person"
              ? "In person"
              : "Telemedicine"
          }
        />
        {appointment.reason ? (
          <Detail label="Reason" value={appointment.reason} />
        ) : null}
        {appointment.cancellationReason ? (
          <Detail
            label="Cancellation reason"
            value={appointment.cancellationReason}
          />
        ) : null}
      </View>
    </View>
  );
}

function formatDate(value?: string) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xs, paddingBottom: spacing.xxl },
  header: {
    alignItems: "center",
    flexDirection: "row",
    marginBottom: spacing.lg,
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
  headerEyebrow: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  headerTitle: { color: colors.ink, fontSize: 16, fontWeight: "700", marginTop: 2 },
  headerSpacer: { width: 42 },
  eyebrow: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
    marginTop: spacing.xs,
  },
  title: {
    color: colors.ink,
    fontSize: 25,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginTop: spacing.xs,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 20,
    marginTop: spacing.xs,
  },
  profileCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.lg,
    padding: spacing.lg,
  },
  profileTop: { alignItems: "center", flexDirection: "row" },
  avatar: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 15,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  profileCopy: { flex: 1, marginLeft: spacing.md },
  profileName: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  profileEmail: { color: colors.inkSoft, fontSize: 10, marginTop: 3 },
  statusBadge: { borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  activeBadge: { backgroundColor: colors.successSoft },
  inactiveBadge: { backgroundColor: colors.errorSoft },
  statusLabel: { fontSize: 9, fontWeight: "700" },
  activeLabel: { color: colors.success },
  inactiveLabel: { color: colors.error },
  separator: { backgroundColor: colors.border, height: 1, marginTop: spacing.lg },
  detail: { marginTop: spacing.md },
  detailLabel: { color: colors.muted, fontSize: 9, fontWeight: "600" },
  detailValue: { color: colors.inkSoft, fontSize: 10, lineHeight: 15, marginTop: 2 },
  privacyNote: {
    color: colors.muted,
    fontSize: 9,
    lineHeight: 14,
    marginTop: spacing.lg,
  },
  statusAction: {
    alignItems: "center",
    borderRadius: radii.button,
    flexDirection: "row",
    justifyContent: "center",
    marginTop: spacing.md,
    minHeight: 48,
  },
  deactivateAction: { backgroundColor: colors.errorSoft },
  reactivateAction: { backgroundColor: colors.successSoft },
  statusActionLabel: { fontSize: 11, fontWeight: "700", marginLeft: spacing.xs },
  deactivateLabel: { color: colors.error },
  reactivateLabel: { color: colors.success },
  sectionHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
    marginTop: spacing.xl,
  },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: "700" },
  sectionSubtitle: { color: colors.inkSoft, fontSize: 10, marginTop: 2 },
  appointmentCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  appointmentHeading: { alignItems: "center", flexDirection: "row" },
  appointmentIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  appointmentHeadingCopy: { flex: 1, marginLeft: spacing.md },
  appointmentDate: { color: colors.ink, fontSize: 11, fontWeight: "700" },
  appointmentTime: { color: colors.inkSoft, fontSize: 9, marginTop: 3 },
  appointmentStatus: {
    backgroundColor: colors.canvas,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  appointmentStatusLabel: { color: colors.primaryDark, fontSize: 8, fontWeight: "700" },
  appointmentDetails: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.xs,
  },
  emptyCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.xl,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "700",
    marginTop: spacing.md,
    textAlign: "center",
  },
  emptyCopy: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  modalBackdrop: {
    alignItems: "center",
    backgroundColor: "rgba(12, 24, 40, 0.48)",
    flex: 1,
    justifyContent: "center",
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: spacing.xl,
    width: "100%",
  },
  modalIcon: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 17,
    height: 54,
    justifyContent: "center",
    width: 54,
  },
  modalTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700",
    marginTop: spacing.md,
    textAlign: "center",
  },
  modalCopy: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  fieldLabel: {
    color: colors.inkSoft,
    fontSize: 10,
    fontWeight: "600",
    marginTop: spacing.lg,
  },
  reasonInput: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 12,
    minHeight: 90,
    marginTop: spacing.xs,
    padding: spacing.md,
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xl,
    padding: spacing.lg,
  },
  pressed: { opacity: 0.84 },
});
