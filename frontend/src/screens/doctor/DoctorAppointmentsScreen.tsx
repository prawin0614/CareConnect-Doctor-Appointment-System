import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import {
  getDoctorAppointments,
  updateDoctorAppointmentStatus,
} from "../../services/appointmentService";
import { getClinicDetails } from "../../services/discoveryService";
import type {
  AppointmentRecord,
  AppointmentStatus,
  DoctorAppointmentStatusUpdate,
} from "../../types/appointment";
import { getApiErrorMessage } from "../../utils/apiError";
import axios from "axios";

type Props = NativeStackScreenProps<RootStackParamList, "DoctorAppointments">;
type AppointmentFilter =
  | "all"
  | "incoming"
  | "confirmed"
  | "completed"
  | "cancelled";

const filters: { key: AppointmentFilter; label: string }[] = [
  { key: "incoming", label: "Incoming" },
  { key: "confirmed", label: "Confirmed" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

const confirmedStatuses: AppointmentStatus[] = [
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
];
const cancelledStatuses: AppointmentStatus[] = ["CANCELLED", "DECLINED"];

function formatAppointmentDateTime(start: string, end: string) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  const date = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(startDate);
  const timeOptions: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  };
  const startTime = new Intl.DateTimeFormat("en-IN", timeOptions).format(
    startDate,
  );
  const endTime = new Intl.DateTimeFormat("en-IN", timeOptions).format(endDate);
  return `${date}, ${startTime} - ${endTime} IST`;
}

function statusLabel(status: AppointmentStatus) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function actionsForStatus(
  status: AppointmentStatus,
): { status: DoctorAppointmentStatusUpdate; label: string }[] {
  if (status === "REQUESTED") {
    return [
      { status: "CONFIRMED", label: "Confirm" },
      { status: "DECLINED", label: "Reject" },
    ];
  }
  if (status === "CONFIRMED") {
    return [
      { status: "CHECKED_IN", label: "Mark arrived" },
      { status: "NO_SHOW", label: "Mark no-show" },
    ];
  }
  if (status === "CHECKED_IN") {
    return [
      { status: "IN_CONSULTATION", label: "Start consultation" },
      { status: "NO_SHOW", label: "Mark no-show" },
    ];
  }
  if (status === "IN_CONSULTATION") {
    return [{ status: "COMPLETED", label: "Mark completed" }];
  }
  return [];
}

function actionSuccessMessage(status: DoctorAppointmentStatusUpdate) {
  switch (status) {
    case "CONFIRMED":
      return "Appointment confirmed.";
    case "DECLINED":
      return "Appointment request rejected.";
    case "CHECKED_IN":
      return "Patient marked as arrived.";
    case "IN_CONSULTATION":
      return "Consultation started.";
    case "COMPLETED":
      return "Appointment marked completed.";
    case "NO_SHOW":
      return "Appointment marked as no-show.";
  }
}

export function DoctorAppointmentsScreen({ navigation }: Props) {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [clinicNames, setClinicNames] = useState<Record<string, string>>({});
  const [detailsWarning, setDetailsWarning] = useState("");
  const [filter, setFilter] = useState<AppointmentFilter>("incoming");
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [updatingAppointmentId, setUpdatingAppointmentId] = useState("");
  const actionLock = useRef(false);

  const loadAppointments = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const records = await getDoctorAppointments();
      const clinicIds = [...new Set(records.map((record) => record.clinicId))];
      const resolvedClinicNames: Record<string, string> = {};
      const lookupErrors: string[] = [];
      await Promise.all(
        clinicIds.map(async (clinicId) => {
          try {
            const clinic = await getClinicDetails(clinicId);
            resolvedClinicNames[clinicId] = clinic.name;
          } catch (lookupError) {
            resolvedClinicNames[clinicId] = `Clinic unavailable (${clinicId})`;
            lookupErrors.push(
              getApiErrorMessage(lookupError, "Clinic details are unavailable."),
            );
          }
        }),
      );
      setAppointments(records);
      setClinicNames(resolvedClinicNames);
      setDetailsWarning(
        lookupErrors.length
          ? `Some clinic names could not be loaded. Their API IDs are shown instead. ${lookupErrors[0]}`
          : "",
      );
      setHasLoaded(true);
      return true;
    } catch (loadError) {
      setError(
        getApiErrorMessage(loadError, "Unable to load your appointments."),
      );
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAppointments();
  }, [loadAppointments]);

  const filteredAppointments = useMemo(() => {
    const filtered = appointments.filter((appointment) => {
      if (filter === "incoming") return appointment.status === "REQUESTED";
      if (filter === "confirmed") {
        return confirmedStatuses.includes(appointment.status);
      }
      if (filter === "completed") return appointment.status === "COMPLETED";
      if (filter === "cancelled") {
        return cancelledStatuses.includes(appointment.status);
      }
      return true;
    });
    return filtered.sort((left, right) => {
      const difference =
        new Date(left.slotStart).getTime() - new Date(right.slotStart).getTime();
      return filter === "incoming" || filter === "confirmed"
        ? difference
        : -difference;
    });
  }, [appointments, filter]);

  const updateStatus = async (
    appointment: AppointmentRecord,
    status: DoctorAppointmentStatusUpdate,
  ) => {
    if (actionLock.current) return;
    actionLock.current = true;
    setIsUpdating(true);
    setUpdatingAppointmentId(appointment.id);
    setActionError("");
    setActionMessage("");
    try {
      await updateDoctorAppointmentStatus(appointment.id, status);
      const refreshed = await loadAppointments();
      setActionMessage(
        refreshed
          ? actionSuccessMessage(status)
          : `${actionSuccessMessage(status)} The appointment list could not be refreshed; please retry.`,
      );
    } catch (actionFailure) {
      const isConflict =
        axios.isAxiosError(actionFailure) &&
        actionFailure.response?.status === 409;
      if (isConflict) {
        const refreshed = await loadAppointments();
        setActionError(
          refreshed
            ? "This appointment has changed and that action is no longer available. The list has been refreshed."
            : "This appointment has changed. Refresh the list and try again.",
        );
      } else {
        setActionError(
          getApiErrorMessage(
            actionFailure,
            "Unable to update this appointment. Please try again.",
          ),
        );
      }
    } finally {
      actionLock.current = false;
      setIsUpdating(false);
      setUpdatingAppointmentId("");
    }
  };

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading doctor appointments..." />;
  }

  if (!hasLoaded && error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadAppointments()}
            testID="retry-doctor-appointments"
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
        onRefresh={() => void loadAppointments()}
      />
      <Text style={styles.eyebrow}>DOCTOR WORKSPACE</Text>
      <Text style={styles.title}>Appointments</Text>
      <Text style={styles.subtitle}>
        Review patient requests and manage your scheduled visits.
      </Text>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadAppointments()}
            testID="retry-doctor-appointments"
          />
        </View>
      ) : null}
      {detailsWarning ? (
        <FeedbackMessage message={detailsWarning} tone="info" />
      ) : null}
      {actionError ? (
        <FeedbackMessage message={actionError} tone="error" />
      ) : null}
      {actionMessage ? (
        <FeedbackMessage message={actionMessage} tone="success" />
      ) : null}

      <View style={styles.filterList}>
        {filters.map((item) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: filter === item.key }}
            key={item.key}
            onPress={() => setFilter(item.key)}
            style={[
              styles.filterChip,
              filter === item.key && styles.selectedFilterChip,
            ]}
            testID={`doctor-appointments-filter-${item.key}`}
          >
            <Text
              style={[
                styles.filterLabel,
                filter === item.key && styles.selectedFilterLabel,
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {filteredAppointments.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="calendar-outline"
              size={24}
            />
          </View>
          <Text style={styles.emptyTitle}>
            {filter === "all" ? "No appointments yet" : `No ${filter} appointments`}
          </Text>
          <Text style={styles.emptyCopy}>
            {filter === "incoming"
              ? "New patient requests will appear here."
              : "Appointments in this category will appear here."}
          </Text>
        </View>
      ) : (
        filteredAppointments.map((appointment) => {
          const actions = actionsForStatus(appointment.status);
          return (
            <View
              key={appointment.id}
              style={styles.appointmentCard}
              testID={`doctor-appointment-card-${appointment.id}`}
            >
              <View style={styles.cardHeading}>
                <View style={styles.patientIcon}>
                  <Ionicons
                    color={colors.primaryDark}
                    name="person-outline"
                    size={21}
                  />
                </View>
                <View style={styles.cardHeadingCopy}>
                  <Text style={styles.cardTitle}>Patient appointment</Text>
                  <Text style={styles.statusDescription}>Patient ID</Text>
                </View>
                <StatusBadge status={appointment.status} />
              </View>

              <View style={styles.patientReference}>
                <Text selectable style={styles.patientId}>
                  {appointment.patientId}
                </Text>
                <Text style={styles.referenceCaption}>
                  From the appointment record
                </Text>
              </View>

              <View style={styles.appointmentInfo}>
                <InfoRow
                  icon="business-outline"
                  label="Clinic"
                  value={
                    clinicNames[appointment.clinicId] ??
                    `Clinic (${appointment.clinicId})`
                  }
                />
                <InfoRow
                  icon="calendar-outline"
                  label="Date and time"
                  value={formatAppointmentDateTime(
                    appointment.slotStart,
                    appointment.slotEnd,
                  )}
                />
                <InfoRow
                  icon={
                    appointment.consultationType === "in-person"
                      ? "people-outline"
                      : "videocam-outline"
                  }
                  label="Consultation"
                  value={
                    appointment.consultationType === "in-person"
                      ? "In-person"
                      : "Telemedicine"
                  }
                />
                <InfoRow
                  icon="document-text-outline"
                  label="Reason for visit"
                  value={appointment.reason}
                />
                {appointment.cancellationReason ? (
                  <InfoRow
                    icon="information-circle-outline"
                    label="Cancellation reason"
                    value={appointment.cancellationReason}
                  />
                ) : null}
              </View>

              <Text selectable style={styles.appointmentId}>
                Appointment ID: {appointment.id}
              </Text>

              {actions.length ? (
                <View style={styles.actions}>
                  {actions.map((action) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{
                        disabled: isUpdating,
                        busy:
                          isUpdating &&
                          updatingAppointmentId === appointment.id,
                      }}
                      disabled={isUpdating}
                      key={action.status}
                      onPress={() => void updateStatus(appointment, action.status)}
                      style={[
                        action.status === "DECLINED"
                          ? styles.rejectButton
                          : styles.actionButton,
                        isUpdating && styles.disabled,
                      ]}
                      testID={`doctor-appointment-action-${appointment.id}-${action.status.toLowerCase()}`}
                    >
                      {isUpdating &&
                      updatingAppointmentId === appointment.id ? (
                        <ActivityIndicator
                          color={
                            action.status === "DECLINED"
                              ? colors.error
                              : colors.white
                          }
                          size="small"
                        />
                      ) : (
                        <Text
                          style={
                            action.status === "DECLINED"
                              ? styles.rejectLabel
                              : styles.actionLabel
                          }
                        >
                          {action.label}
                        </Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })
      )}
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
        accessibilityLabel="Back to dashboard"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
        testID="doctor-appointments-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>DOCTOR PORTAL</Text>
        <Text style={styles.headerTitle}>Appointments</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh appointments"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-doctor-appointments"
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

function StatusBadge({ status }: { status: AppointmentStatus }) {
  const tone =
    status === "COMPLETED"
      ? "success"
      : cancelledStatuses.includes(status)
        ? "error"
        : "info";
  return (
    <View style={[styles.statusBadge, styles[`${tone}StatusBadge`]]}>
      <Text style={[styles.statusLabel, styles[`${tone}StatusLabel`]]}>
        {statusLabel(status)}
      </Text>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon:
    | "business-outline"
    | "calendar-outline"
    | "people-outline"
    | "videocam-outline"
    | "document-text-outline"
    | "information-circle-outline";
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Ionicons color={colors.inkSoft} name={icon} size={16} />
      <View style={styles.infoCopy}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl, paddingTop: spacing.xs },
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
  inlineNotice: { marginTop: spacing.md },
  filterList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.md,
    marginTop: spacing.lg,
  },
  filterChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 38,
    paddingHorizontal: spacing.md,
  },
  selectedFilterChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterLabel: { color: colors.inkSoft, fontSize: 11, fontWeight: "600" },
  selectedFilterLabel: { color: colors.white },
  appointmentCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  cardHeading: { alignItems: "center", flexDirection: "row" },
  patientIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  cardHeadingCopy: { flex: 1, marginLeft: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  statusDescription: { color: colors.inkSoft, fontSize: 10, marginTop: 3 },
  patientReference: {
    backgroundColor: colors.canvas,
    borderRadius: radii.input,
    marginTop: spacing.md,
    padding: spacing.md,
  },
  patientId: { color: colors.ink, fontSize: 11, fontWeight: "600" },
  referenceCaption: { color: colors.muted, fontSize: 9, marginTop: 3 },
  statusBadge: {
    borderRadius: radii.pill,
    marginLeft: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  successStatusBadge: { backgroundColor: colors.successSoft },
  errorStatusBadge: { backgroundColor: colors.errorSoft },
  infoStatusBadge: { backgroundColor: colors.primarySoft },
  statusLabel: { fontSize: 9, fontWeight: "700" },
  successStatusLabel: { color: colors.success },
  errorStatusLabel: { color: colors.error },
  infoStatusLabel: { color: colors.primaryDark },
  appointmentInfo: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    gap: spacing.md,
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  infoRow: { alignItems: "flex-start", flexDirection: "row" },
  infoCopy: { flex: 1, marginLeft: spacing.sm },
  infoLabel: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  infoValue: { color: colors.ink, fontSize: 12, lineHeight: 18, marginTop: 2 },
  appointmentId: { color: colors.muted, fontSize: 9, marginTop: spacing.md },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  actionButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    flex: 1,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: spacing.sm,
  },
  actionLabel: { color: colors.white, fontSize: 11, fontWeight: "700" },
  rejectButton: {
    alignItems: "center",
    borderColor: colors.error,
    borderRadius: radii.button,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: spacing.sm,
  },
  rejectLabel: { color: colors.error, fontSize: 11, fontWeight: "700" },
  disabled: { opacity: 0.55 },
  emptyCard: {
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
    borderRadius: 15,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "700",
    marginTop: spacing.md,
  },
  emptyCopy: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.xs,
    textAlign: "center",
  },
  stateCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.xl,
    padding: spacing.lg,
  },
});
