import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import axios from "axios";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import {
  cancelPatientAppointment,
  getPatientAppointments,
  reschedulePatientAppointment,
} from "../../services/appointmentService";
import { getPublishedDoctorSlots } from "../../services/availabilityService";
import {
  getClinicDetails,
  getDoctorDetails,
} from "../../services/discoveryService";
import type { AppointmentRecord, AppointmentStatus } from "../../types/appointment";
import type { PublishedDoctorSlot } from "../../types/availability";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "PatientAppointments">;
type AppointmentFilter = "all" | "upcoming" | "completed" | "cancelled";

const appointmentFilters: { key: AppointmentFilter; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

const manageableStatuses: AppointmentStatus[] = ["REQUESTED", "CONFIRMED"];
const upcomingStatuses: AppointmentStatus[] = [
  "REQUESTED",
  "CONFIRMED",
  "PAYMENT_PENDING",
];
const cancelledStatuses: AppointmentStatus[] = ["CANCELLED", "DECLINED"];

function slotKey(slot: PublishedDoctorSlot) {
  return `${slot.date}|${slot.startTime}|${slot.endTime}`;
}

function slotDateTime(date: string, time: string) {
  return `${date}T${time}:00+05:30`;
}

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

function isUpcoming(appointment: AppointmentRecord, now: number) {
  return (
    upcomingStatuses.includes(appointment.status) &&
    new Date(appointment.slotStart).getTime() >= now
  );
}

export function PatientAppointmentsScreen({ navigation }: Props) {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [doctorNames, setDoctorNames] = useState<Record<string, string>>({});
  const [clinicNames, setClinicNames] = useState<Record<string, string>>({});
  const [detailsWarning, setDetailsWarning] = useState("");
  const [filter, setFilter] = useState<AppointmentFilter>("upcoming");
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [expandedAppointmentId, setExpandedAppointmentId] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<
    PublishedDoctorSlot[]
  >([]);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [selectedRescheduleSlotKey, setSelectedRescheduleSlotKey] =
    useState("");
  const [slotLoadError, setSlotLoadError] = useState("");
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [mutatingAppointmentId, setMutatingAppointmentId] = useState("");
  const mutationLock = useRef(false);
  const slotRequestId = useRef(0);

  const loadAppointments = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const records = await getPatientAppointments();
      const doctorIds = [...new Set(records.map((record) => record.doctorId))];
      const clinicIds = [...new Set(records.map((record) => record.clinicId))];
      const resolvedDoctorNames: Record<string, string> = {};
      const resolvedClinicNames: Record<string, string> = {};
      const lookupErrors: string[] = [];

      await Promise.all([
        ...doctorIds.map(async (doctorId) => {
          try {
            const doctor = await getDoctorDetails(doctorId);
            resolvedDoctorNames[doctorId] = doctor.name;
          } catch (lookupError) {
            resolvedDoctorNames[doctorId] = `Doctor unavailable (${doctorId})`;
            lookupErrors.push(
              getApiErrorMessage(
                lookupError,
                "Doctor details are unavailable.",
              ),
            );
          }
        }),
        ...clinicIds.map(async (clinicId) => {
          try {
            const clinic = await getClinicDetails(clinicId);
            resolvedClinicNames[clinicId] = clinic.name;
          } catch (lookupError) {
            resolvedClinicNames[clinicId] = `Clinic unavailable (${clinicId})`;
            lookupErrors.push(
              getApiErrorMessage(
                lookupError,
                "Clinic details are unavailable.",
              ),
            );
          }
        }),
      ]);

      setAppointments(records);
      setDoctorNames(resolvedDoctorNames);
      setClinicNames(resolvedClinicNames);
      setDetailsWarning(
        lookupErrors.length
          ? `Some provider details could not be loaded. Their API IDs are shown instead. ${lookupErrors[0]}`
          : "",
      );
      setHasLoaded(true);
      setExpandedAppointmentId("");
      setRescheduleSlots([]);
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

  const now = Date.now();
  const filteredAppointments = useMemo(() => {
    const filtered = appointments.filter((appointment) => {
      if (filter === "upcoming") return isUpcoming(appointment, now);
      if (filter === "completed") return appointment.status === "COMPLETED";
      if (filter === "cancelled") {
        return cancelledStatuses.includes(appointment.status);
      }
      return true;
    });
    return filtered.sort((left, right) => {
      const difference =
        new Date(left.slotStart).getTime() - new Date(right.slotStart).getTime();
      return filter === "upcoming" ? difference : -difference;
    });
  }, [appointments, filter, now]);

  const loadSlotsForReschedule = async (appointment: AppointmentRecord) => {
    const requestId = slotRequestId.current + 1;
    slotRequestId.current = requestId;
    setIsLoadingSlots(true);
    setSlotLoadError("");
    setRescheduleSlots([]);
    setRescheduleDate("");
    setSelectedRescheduleSlotKey("");
    try {
      const slots = await getPublishedDoctorSlots(appointment.doctorId);
      if (slotRequestId.current !== requestId) return;
      const availableSlots = slots.filter((slot) => {
        const sameStart =
          new Date(slotDateTime(slot.date, slot.startTime)).getTime() ===
          new Date(appointment.slotStart).getTime();
        const sameEnd =
          new Date(slotDateTime(slot.date, slot.endTime)).getTime() ===
          new Date(appointment.slotEnd).getTime();
        return !sameStart || !sameEnd;
      });
      setRescheduleSlots(availableSlots);
      setRescheduleDate(availableSlots[0]?.date ?? "");
    } catch (loadError) {
      if (slotRequestId.current === requestId) {
        setSlotLoadError(
          getApiErrorMessage(loadError, "Unable to load published time slots."),
        );
      }
    } finally {
      if (slotRequestId.current === requestId) setIsLoadingSlots(false);
    }
  };

  const openRescheduling = (appointment: AppointmentRecord) => {
    setActionError("");
    setActionMessage("");
    setExpandedAppointmentId(appointment.id);
    void loadSlotsForReschedule(appointment);
  };

  const cancelAppointment = async (appointment: AppointmentRecord) => {
    if (mutationLock.current) return;
    mutationLock.current = true;
    setIsMutating(true);
    setMutatingAppointmentId(appointment.id);
    setActionError("");
    setActionMessage("");
    try {
      await cancelPatientAppointment(appointment.id);
      const refreshed = await loadAppointments();
      setActionMessage(
        refreshed
          ? "Appointment cancelled."
          : "Appointment cancelled, but the history could not be refreshed. Please retry.",
      );
    } catch (cancelError) {
      setActionError(
        getApiErrorMessage(
          cancelError,
          "Unable to cancel this appointment. Refresh and try again.",
        ),
      );
    } finally {
      mutationLock.current = false;
      setIsMutating(false);
      setMutatingAppointmentId("");
    }
  };

  const confirmCancellation = (appointment: AppointmentRecord) => {
    Alert.alert(
      "Cancel appointment?",
      "This will release your appointment time. This action cannot be undone.",
      [
        { text: "Keep appointment", style: "cancel" },
        {
          text: "Cancel appointment",
          style: "destructive",
          onPress: () => void cancelAppointment(appointment),
        },
      ],
    );
  };

  const submitReschedule = async (appointment: AppointmentRecord) => {
    if (mutationLock.current) return;
    const selectedSlot = rescheduleSlots.find(
      (slot) => slotKey(slot) === selectedRescheduleSlotKey,
    );
    if (!selectedSlot) {
      setActionError("Select a published time slot to continue.");
      return;
    }

    mutationLock.current = true;
    setIsMutating(true);
    setMutatingAppointmentId(appointment.id);
    setActionError("");
    setActionMessage("");
    try {
      await reschedulePatientAppointment(appointment.id, {
        slotStart: slotDateTime(selectedSlot.date, selectedSlot.startTime),
        slotEnd: slotDateTime(selectedSlot.date, selectedSlot.endTime),
      });
      setExpandedAppointmentId("");
      const refreshed = await loadAppointments();
      setActionMessage(
        refreshed
          ? "Appointment rescheduled."
          : "Appointment rescheduled, but the history could not be refreshed. Please retry.",
      );
    } catch (rescheduleError) {
      const isConflict =
        axios.isAxiosError(rescheduleError) &&
        rescheduleError.response?.status === 409;
      setActionError(
        isConflict
          ? "That appointment time is no longer available. Choose another published time."
          : getApiErrorMessage(
              rescheduleError,
              "Unable to reschedule this appointment. Please try again.",
            ),
      );
      if (isConflict) {
        setSelectedRescheduleSlotKey("");
        void loadSlotsForReschedule(appointment);
      }
    } finally {
      mutationLock.current = false;
      setIsMutating(false);
      setMutatingAppointmentId("");
    }
  };

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading your appointments..." />;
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
            testID="retry-appointments"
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
      <Text style={styles.eyebrow}>YOUR CARE</Text>
      <Text style={styles.title}>My appointments</Text>
      <Text style={styles.subtitle}>
        View your visits and manage eligible appointment requests.
      </Text>

      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate("PatientReviews")}
        style={styles.reviewsLink}
        testID="patient-reviews-link"
      >
        <View style={styles.reviewsLinkIcon}>
          <Ionicons color={colors.primaryDark} name="star-outline" size={18} />
        </View>
        <View style={styles.reviewsLinkCopy}>
          <Text style={styles.reviewsLinkTitle}>My reviews</Text>
          <Text style={styles.reviewsLinkSubtitle}>
            Review completed visits and check moderation status
          </Text>
        </View>
        <Ionicons color={colors.muted} name="chevron-forward" size={18} />
      </Pressable>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadAppointments()}
            testID="retry-appointments"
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
        {appointmentFilters.map((item) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: filter === item.key }}
            key={item.key}
            onPress={() => setFilter(item.key)}
            style={[
              styles.filterChip,
              filter === item.key && styles.selectedFilterChip,
            ]}
            testID={`appointments-filter-${item.key}`}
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
            {filter === "upcoming"
              ? "Your upcoming visits will appear here after you book."
              : "Appointments in this category will appear here."}
          </Text>
        </View>
      ) : (
        filteredAppointments.map((appointment) => {
          const canManage = manageableStatuses.includes(appointment.status);
          const expanded = expandedAppointmentId === appointment.id;
          const dates = [
            ...new Set(
              rescheduleSlots.map((slot) => slot.date),
            ),
          ];
          const dateSlots = rescheduleSlots.filter(
            (slot) => slot.date === rescheduleDate,
          );
          const selectedSlot = rescheduleSlots.find(
            (slot) => slotKey(slot) === selectedRescheduleSlotKey,
          );
          return (
            <View
              key={appointment.id}
              style={styles.appointmentCard}
              testID={`appointment-card-${appointment.id}`}
            >
              <View style={styles.cardHeading}>
                <View style={styles.doctorIcon}>
                  <Ionicons
                    color={colors.primaryDark}
                    name="person-outline"
                    size={21}
                  />
                </View>
                <View style={styles.cardHeadingCopy}>
                  <Text style={styles.doctorName}>
                    {doctorNames[appointment.doctorId] ??
                      `Doctor (${appointment.doctorId})`}
                  </Text>
                  <Text style={styles.clinicName}>
                    {clinicNames[appointment.clinicId] ??
                      `Clinic (${appointment.clinicId})`}
                  </Text>
                </View>
                <StatusBadge status={appointment.status} />
              </View>

              <View style={styles.appointmentInfo}>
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
                      ? "business-outline"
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
                  label="Reason"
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

              {canManage ? (
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isMutating}
                    onPress={() => confirmCancellation(appointment)}
                    style={[styles.cancelButton, isMutating && styles.disabled]}
                    testID={`cancel-appointment-${appointment.id}`}
                  >
                    {isMutating &&
                    mutatingAppointmentId === appointment.id ? (
                      <ActivityIndicator color={colors.error} size="small" />
                    ) : (
                      <Text style={styles.cancelLabel}>Cancel</Text>
                    )}
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    disabled={isMutating}
                    onPress={() =>
                      expanded
                        ? setExpandedAppointmentId("")
                        : openRescheduling(appointment)
                    }
                    style={[styles.rescheduleButton, isMutating && styles.disabled]}
                    testID={`reschedule-appointment-${appointment.id}`}
                  >
                    <Text style={styles.rescheduleLabel}>
                      {expanded ? "Close" : "Reschedule"}
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {expanded ? (
                <View style={styles.reschedulePanel}>
                  <Text style={styles.panelTitle}>Choose a new time</Text>
                  {isLoadingSlots ? (
                    <View style={styles.slotLoading}>
                      <ActivityIndicator color={colors.primary} />
                      <Text style={styles.slotLoadingLabel}>
                        Loading published times...
                      </Text>
                    </View>
                  ) : slotLoadError ? (
                    <>
                      <FeedbackMessage
                        message={slotLoadError}
                        tone="error"
                      />
                      <SecondaryButton
                        label="Retry time slots"
                        onPress={() =>
                          void loadSlotsForReschedule(appointment)
                        }
                        testID={`retry-reschedule-slots-${appointment.id}`}
                      />
                    </>
                  ) : rescheduleSlots.length === 0 ? (
                    <View style={styles.noSlots}>
                      <Text style={styles.emptyCopy}>
                        No other published times are available right now.
                      </Text>
                      <SecondaryButton
                        label="Refresh times"
                        onPress={() =>
                          void loadSlotsForReschedule(appointment)
                        }
                        testID={`refresh-reschedule-slots-${appointment.id}`}
                      />
                    </View>
                  ) : (
                    <>
                      <View style={styles.slotDateList}>
                        {dates.map((date) => (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityState={{
                              selected: date === rescheduleDate,
                            }}
                            key={date}
                            onPress={() => {
                              setRescheduleDate(date);
                              setSelectedRescheduleSlotKey("");
                            }}
                            style={[
                              styles.slotDateChip,
                              date === rescheduleDate &&
                                styles.selectedSlotDateChip,
                            ]}
                            testID={`reschedule-date-${date}`}
                          >
                            <Text
                              style={[
                                styles.slotDateLabel,
                                date === rescheduleDate &&
                                  styles.selectedSlotDateLabel,
                              ]}
                            >
                              {date}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                      <View style={styles.slotList}>
                        {dateSlots.map((slot) => {
                          const selected =
                            slotKey(slot) === selectedRescheduleSlotKey;
                          return (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityState={{ selected }}
                              key={slotKey(slot)}
                              onPress={() => {
                                setSelectedRescheduleSlotKey(slotKey(slot));
                                setActionError("");
                              }}
                              style={[
                                styles.slotChoice,
                                selected && styles.selectedSlotChoice,
                              ]}
                              testID={`reschedule-slot-${slot.date}-${slot.startTime}`}
                            >
                              <Text
                                style={[
                                  styles.slotChoiceLabel,
                                  selected && styles.selectedSlotChoiceLabel,
                                ]}
                              >
                                {slot.startTime} to {slot.endTime}
                              </Text>
                              <Text
                                style={[
                                  styles.slotChoiceStatus,
                                  selected && styles.selectedSlotChoiceLabel,
                                ]}
                              >
                                Published
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      {selectedSlot ? (
                        <Text style={styles.selectionSummary}>
                          New time: {selectedSlot.date}, {selectedSlot.startTime} -{" "}
                          {selectedSlot.endTime}
                        </Text>
                      ) : null}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{
                          disabled: !selectedSlot || isMutating,
                          busy:
                            isMutating &&
                            mutatingAppointmentId === appointment.id,
                        }}
                        disabled={!selectedSlot || isMutating}
                        onPress={() => void submitReschedule(appointment)}
                        style={[
                          styles.confirmRescheduleButton,
                          (!selectedSlot || isMutating) && styles.disabled,
                        ]}
                        testID={`confirm-reschedule-${appointment.id}`}
                      >
                        {isMutating &&
                        mutatingAppointmentId === appointment.id ? (
                          <ActivityIndicator color={colors.white} />
                        ) : (
                          <Text style={styles.confirmRescheduleLabel}>
                            Confirm new time
                          </Text>
                        )}
                      </Pressable>
                    </>
                  )}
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
        accessibilityLabel="Back to home"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
        testID="back-to-home"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>PATIENT PORTAL</Text>
        <Text style={styles.headerTitle}>Appointments</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh appointments"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-appointments"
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
  icon: "calendar-outline" | "business-outline" | "videocam-outline" | "document-text-outline" | "information-circle-outline";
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
  reviewsLink: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.md,
    minHeight: 68,
    paddingHorizontal: spacing.md,
  },
  reviewsLinkIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  reviewsLinkCopy: { flex: 1, marginLeft: spacing.md },
  reviewsLinkTitle: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  reviewsLinkSubtitle: {
    color: colors.inkSoft,
    fontSize: 9,
    lineHeight: 14,
    marginTop: 2,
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
    minHeight: 38,
    justifyContent: "center",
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
  doctorIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  cardHeadingCopy: { flex: 1, marginLeft: spacing.md },
  doctorName: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  clinicName: { color: colors.inkSoft, fontSize: 11, marginTop: 3 },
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
  appointmentId: {
    color: colors.muted,
    fontSize: 9,
    marginTop: spacing.md,
  },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  cancelButton: {
    alignItems: "center",
    borderColor: colors.error,
    borderRadius: radii.button,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 46,
  },
  cancelLabel: { color: colors.error, fontSize: 12, fontWeight: "700" },
  rescheduleButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    flex: 1,
    justifyContent: "center",
    minHeight: 46,
  },
  rescheduleLabel: { color: colors.white, fontSize: 12, fontWeight: "700" },
  disabled: { opacity: 0.55 },
  reschedulePanel: {
    backgroundColor: colors.canvas,
    borderRadius: radii.input,
    marginTop: spacing.md,
    padding: spacing.md,
  },
  panelTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  slotLoading: {
    alignItems: "center",
    flexDirection: "row",
    paddingVertical: spacing.lg,
  },
  slotLoadingLabel: { color: colors.inkSoft, fontSize: 11, marginLeft: spacing.sm },
  noSlots: { paddingTop: spacing.md },
  slotDateList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  slotDateChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  selectedSlotDateChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  slotDateLabel: { color: colors.inkSoft, fontSize: 10, fontWeight: "600" },
  selectedSlotDateLabel: { color: colors.white },
  slotList: { gap: spacing.xs, marginTop: spacing.md },
  slotChoice: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  selectedSlotChoice: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  slotChoiceLabel: { color: colors.ink, fontSize: 11, fontWeight: "600" },
  slotChoiceStatus: { color: colors.muted, fontSize: 9, fontWeight: "700" },
  selectedSlotChoiceLabel: { color: colors.primaryDark },
  selectionSummary: {
    color: colors.inkSoft,
    fontSize: 10,
    marginTop: spacing.md,
  },
  confirmRescheduleButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    justifyContent: "center",
    marginTop: spacing.md,
    minHeight: 48,
  },
  confirmRescheduleLabel: { color: colors.white, fontSize: 12, fontWeight: "700" },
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
