import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import axios from "axios";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import { createAppointment } from "../../services/appointmentService";
import { getPublishedDoctorSlots } from "../../services/availabilityService";
import { getDoctorDetails } from "../../services/discoveryService";
import type { PublishedDoctorSlot } from "../../types/availability";
import type { PublicDoctor } from "../../types/discovery";
import type { ConsultationType } from "../../types/doctor";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<
  RootStackParamList,
  "PatientAppointmentBooking"
>;

const consultationTypeOptions: ConsultationType[] = [
  "in-person",
  "telemedicine",
];

function slotKey(slot: PublishedDoctorSlot) {
  return `${slot.date}|${slot.startTime}|${slot.endTime}`;
}

function slotDateTime(date: string, time: string) {
  return `${date}T${time}:00+05:30`;
}

function isUnavailableSlotConflict(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 409) {
    return false;
  }
  const message = error.response.data?.message;
  return (
    typeof message === "string" &&
    (message === "Requested appointment slot is unavailable." ||
      message === "Requested appointment slot is already booked.")
  );
}

function bookingErrorMessage(error: unknown) {
  if (isUnavailableSlotConflict(error)) {
    return "This time was just booked or is no longer available. Select another time.";
  }
  return getApiErrorMessage(error, "Unable to book this appointment.");
}

export function PatientAppointmentBookingScreen({
  navigation,
  route,
}: Props) {
  const [doctor, setDoctor] = useState<PublicDoctor | null>(null);
  const [doctorLoading, setDoctorLoading] = useState(true);
  const [doctorError, setDoctorError] = useState("");
  const [slots, setSlots] = useState<PublishedDoctorSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [slotsError, setSlotsError] = useState("");
  const [selectedDate, setSelectedDate] = useState(
    route.params.slot?.date ?? "",
  );
  const [selectedSlotKey, setSelectedSlotKey] = useState(
    route.params.slot ? slotKey(route.params.slot) : "",
  );
  const [unavailableSlots, setUnavailableSlots] = useState<string[]>([]);
  const [selectedClinicId, setSelectedClinicId] = useState("");
  const [consultationType, setConsultationType] =
    useState<ConsultationType | null>(null);
  const [reason, setReason] = useState("");
  const [slotMessage, setSlotMessage] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);

  const loadDoctor = useCallback(async () => {
    setDoctorLoading(true);
    setDoctorError("");
    try {
      const currentDoctor = await getDoctorDetails(route.params.doctorId);
      setDoctor(currentDoctor);
      setSelectedClinicId((current) =>
        current && currentDoctor.clinics.some((clinic) => clinic.id === current)
          ? current
          : currentDoctor.clinics[0]?.id ?? "",
      );
      const supportedTypes = currentDoctor.consultationTypes.length
        ? currentDoctor.consultationTypes
        : consultationTypeOptions;
      setConsultationType((current) =>
        current && supportedTypes.includes(current)
          ? current
          : supportedTypes[0] ?? null,
      );
    } catch (error) {
      setDoctorError(
        getApiErrorMessage(error, "Unable to load this doctor's details."),
      );
      setDoctor(null);
    } finally {
      setDoctorLoading(false);
    }
  }, [route.params.doctorId]);

  const loadSlots = useCallback(async () => {
    setSlotsLoading(true);
    setSlotsError("");
    try {
      const publishedSlots = await getPublishedDoctorSlots(
        route.params.doctorId,
      );
      setSlots(publishedSlots);
      const requestedSlot = route.params.slot;
      const initialSlot = requestedSlot
        ? publishedSlots.find((slot) => slotKey(slot) === slotKey(requestedSlot))
        : undefined;
      if (requestedSlot && !initialSlot) {
        setSelectedSlotKey("");
        setSelectedDate(
          publishedSlots.some((slot) => slot.date === requestedSlot.date)
            ? requestedSlot.date
            : publishedSlots[0]?.date ?? "",
        );
        setSlotMessage(
          "That time is no longer listed. Choose another published time.",
        );
      } else if (initialSlot) {
        setSelectedDate(initialSlot.date);
        setSelectedSlotKey(slotKey(initialSlot));
        setSlotMessage("");
      } else {
        setSelectedDate((current) =>
          current && publishedSlots.some((slot) => slot.date === current)
            ? current
            : publishedSlots[0]?.date ?? "",
        );
        setSelectedSlotKey("");
        setSlotMessage("");
      }
    } catch (error) {
      setSlots([]);
      setSlotsError(
        getApiErrorMessage(error, "Unable to load published time slots."),
      );
    } finally {
      setSlotsLoading(false);
    }
  }, [route.params.doctorId, route.params.slot]);

  useEffect(() => {
    void loadDoctor();
  }, [loadDoctor]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const availableDates = useMemo(
    () => [...new Set(slots.map((slot) => slot.date))],
    [slots],
  );
  const dateSlots = slots.filter((slot) => slot.date === selectedDate);
  const selectedSlot = slots.find(
    (slot) =>
      slotKey(slot) === selectedSlotKey &&
      !unavailableSlots.includes(slotKey(slot)),
  );
  const consultationTypes =
    doctor?.consultationTypes.length
      ? doctor.consultationTypes
      : consultationTypeOptions;
  const selectedClinic = doctor?.clinics.find(
    (clinic) => clinic.id === selectedClinicId,
  );

  const selectDate = (date: string) => {
    setSelectedDate(date);
    setSelectedSlotKey("");
    setSlotMessage("");
    setFormError("");
  };

  const selectSlot = (slot: PublishedDoctorSlot) => {
    if (unavailableSlots.includes(slotKey(slot))) return;
    setSelectedDate(slot.date);
    setSelectedSlotKey(slotKey(slot));
    setSlotMessage("");
    setFormError("");
  };

  const submitBooking = async () => {
    if (submitLock.current) return;
    if (!doctor) {
      setFormError("Doctor details are not available.");
      return;
    }
    if (!selectedSlot || unavailableSlots.includes(slotKey(selectedSlot))) {
      setFormError("Select a published time slot to continue.");
      return;
    }
    if (!selectedClinic) {
      setFormError("Select an affiliated clinic.");
      return;
    }
    if (!consultationType) {
      setFormError("Select a consultation type.");
      return;
    }
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 2 || trimmedReason.length > 1000) {
      setFormError("Reason must be between 2 and 1000 characters.");
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setFormError("");
    try {
      const appointment = await createAppointment({
        doctorId: doctor.id,
        clinicId: selectedClinic.id,
        slotStart: slotDateTime(selectedSlot.date, selectedSlot.startTime),
        slotEnd: slotDateTime(selectedSlot.date, selectedSlot.endTime),
        reason: trimmedReason,
        consultationType,
      });
      navigation.replace("PatientAppointmentConfirmation", {
        appointment,
        doctorName: doctor.name,
        clinicName: selectedClinic.name,
      });
    } catch (error) {
      const message = bookingErrorMessage(error);
      if (isUnavailableSlotConflict(error) && selectedSlot) {
        setUnavailableSlots((current) =>
          current.includes(slotKey(selectedSlot))
            ? current
            : [...current, slotKey(selectedSlot)],
        );
        setSelectedSlotKey("");
        setSlotMessage(message);
      } else {
        setFormError(message);
      }
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  if (doctorLoading) {
    return <LoadingIndicator label="Preparing your appointment..." />;
  }

  if (!doctor || doctorError) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={doctorError} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadDoctor()}
            testID="retry-booking-doctor"
          />
        </View>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <Header onBack={() => navigation.goBack()} />
      <Text style={styles.eyebrow}>APPOINTMENT BOOKING</Text>
      <Text style={styles.title}>Choose your appointment</Text>
      <Text style={styles.subtitle}>
        Select a published time, clinic, and consultation type.
      </Text>

      <View style={styles.doctorSummary}>
        <View style={styles.doctorIcon}>
          <Ionicons color={colors.primaryDark} name="person-outline" size={21} />
        </View>
        <View style={styles.doctorSummaryCopy}>
          <Text style={styles.doctorName}>{doctor.name}</Text>
          <Text style={styles.doctorQualification}>{doctor.qualifications}</Text>
        </View>
      </View>

      {slotsLoading ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.loadingLabel}>Loading published times...</Text>
        </View>
      ) : slotsError ? (
        <View style={styles.stateCard}>
          <FeedbackMessage message={slotsError} tone="error" />
          <SecondaryButton
            label="Retry time slots"
            onPress={() => void loadSlots()}
            testID="retry-booking-slots"
          />
        </View>
      ) : slots.length === 0 ? (
        <View style={styles.stateCard}>
          <View style={styles.stateIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="calendar-outline"
              size={24}
            />
          </View>
          <Text style={styles.emptyTitle}>No published times</Text>
          <Text style={styles.emptyCopy}>
            This doctor has no published appointment times right now.
          </Text>
          <SecondaryButton
            label="Refresh times"
            onPress={() => void loadSlots()}
            testID="refresh-empty-slots"
          />
        </View>
      ) : (
        <>
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Select a date</Text>
            <ScrollView
              contentContainerStyle={styles.dateList}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {availableDates.map((date) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: date === selectedDate }}
                  key={date}
                  onPress={() => selectDate(date)}
                  style={[
                    styles.dateChip,
                    date === selectedDate && styles.selectedDateChip,
                  ]}
                  testID={`booking-date-${date}`}
                >
                  <Text
                    style={[
                      styles.dateChipLabel,
                      date === selectedDate && styles.selectedDateLabel,
                    ]}
                  >
                    {date}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <Text style={styles.sectionTitle}>Select a time</Text>
            <View style={styles.timeList}>
              {dateSlots.map((slot) => {
                const unavailable = unavailableSlots.includes(slotKey(slot));
                const selected = slotKey(slot) === selectedSlotKey;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{
                      selected,
                      disabled: unavailable,
                    }}
                    disabled={unavailable}
                    key={slotKey(slot)}
                    onPress={() => selectSlot(slot)}
                    style={[
                      styles.timeChip,
                      selected && styles.selectedTimeChip,
                      unavailable && styles.unavailableTimeChip,
                    ]}
                    testID={`booking-slot-${slot.date}-${slot.startTime}`}
                  >
                    <Text
                      style={[
                        styles.timeLabel,
                        selected && styles.selectedTimeLabel,
                        unavailable && styles.unavailableTimeLabel,
                      ]}
                    >
                      {slot.startTime} to {slot.endTime}
                    </Text>
                    <Text
                      style={[
                        styles.timeStatus,
                        selected && styles.selectedTimeLabel,
                        unavailable && styles.unavailableTimeLabel,
                      ]}
                    >
                      {unavailable ? "Unavailable" : "Published"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {slotMessage ? (
              <FeedbackMessage message={slotMessage} tone="error" />
            ) : null}
          </View>

          {doctor.clinics.length === 0 ? (
            <View style={styles.stateCard}>
              <FeedbackMessage
                message="No affiliated clinic is available for this doctor."
                tone="error"
              />
            </View>
          ) : (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Choose a clinic</Text>
              {doctor.clinics.map((clinic) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{
                    checked: clinic.id === selectedClinicId,
                  }}
                  key={clinic.id}
                  onPress={() => setSelectedClinicId(clinic.id)}
                  style={[
                    styles.optionRow,
                    clinic.id === selectedClinicId && styles.selectedOptionRow,
                  ]}
                  testID={`booking-clinic-${clinic.id}`}
                >
                  <View style={styles.optionIcon}>
                    <Ionicons
                      color={colors.primaryDark}
                      name="business-outline"
                      size={18}
                    />
                  </View>
                  <View style={styles.optionCopy}>
                    <Text style={styles.optionTitle}>{clinic.name}</Text>
                    <Text style={styles.optionSubtitle}>
                      {clinic.city} - {clinic.address}
                    </Text>
                  </View>
                  {clinic.id === selectedClinicId ? (
                    <Ionicons
                      color={colors.primaryDark}
                      name="checkmark-circle"
                      size={20}
                    />
                  ) : null}
                </Pressable>
              ))}
            </View>
          )}

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Consultation type</Text>
            <View style={styles.typeList}>
              {consultationTypes.map((type) => (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: type === consultationType }}
                  key={type}
                  onPress={() => setConsultationType(type)}
                  style={[
                    styles.typeOption,
                    type === consultationType && styles.selectedTypeOption,
                  ]}
                  testID={`booking-type-${type}`}
                >
                  <Ionicons
                    color={
                      type === consultationType
                        ? colors.primaryDark
                        : colors.inkSoft
                    }
                    name={
                      type === "in-person"
                        ? "people-outline"
                        : "videocam-outline"
                    }
                    size={18}
                  />
                  <Text
                    style={[
                      styles.typeLabel,
                      type === consultationType && styles.selectedTypeLabel,
                    ]}
                  >
                    {type === "in-person" ? "In-person" : "Telemedicine"}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Reason for visit</Text>
            <TextInput
              accessibilityLabel="Reason for appointment"
              maxLength={1000}
              multiline
              onChangeText={setReason}
              placeholder="Share a brief reason for your visit"
              placeholderTextColor={colors.muted}
              style={styles.reasonInput}
              testID="appointment-reason"
              textAlignVertical="top"
              value={reason}
            />
            <Text style={styles.reasonCount}>{reason.length}/1000</Text>
          </View>

          <View style={styles.submitCard}>
            {formError ? (
              <FeedbackMessage message={formError} tone="error" />
            ) : null}
            {selectedSlot && selectedClinic ? (
              <View style={styles.summary}>
                <Text style={styles.summaryTitle}>Appointment summary</Text>
                <Text style={styles.summaryText}>
                  {selectedSlot.date} - {selectedSlot.startTime} to{" "}
                  {selectedSlot.endTime}
                </Text>
                <Text style={styles.summaryText}>{selectedClinic.name}</Text>
              </View>
            ) : null}
            <PrimaryButton
              disabled={
                slotsLoading ||
                slotsError.length > 0 ||
                !selectedSlot ||
                !selectedClinic ||
                !consultationType
              }
              label="Request appointment"
              loading={isSubmitting}
              onPress={() => void submitBooking()}
              testID="submit-appointment"
            />
          </View>
        </>
      )}
    </ScreenLayout>
  );
}

function Header({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityLabel="Back to doctor details"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
        testID="back-to-doctor-details"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <Text style={styles.headerTitle}>Book an appointment</Text>
      <View style={styles.headerSpacer} />
    </View>
  );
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
  headerTitle: {
    color: colors.ink,
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    marginLeft: spacing.md,
  },
  headerSpacer: { width: spacing.md },
  eyebrow: {
    color: colors.primary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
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
  doctorSummary: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.lg,
    padding: spacing.md,
  },
  doctorIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  doctorSummaryCopy: { flex: 1, marginLeft: spacing.md },
  doctorName: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  doctorQualification: { color: colors.inkSoft, fontSize: 11, marginTop: 3 },
  loadingCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.lg,
    padding: spacing.lg,
  },
  loadingLabel: { color: colors.inkSoft, fontSize: 12, marginLeft: spacing.md },
  sectionCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  sectionTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: spacing.sm,
  },
  dateList: { gap: spacing.sm, paddingBottom: spacing.lg, paddingTop: spacing.xs },
  dateChip: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 38,
    paddingHorizontal: spacing.md,
  },
  selectedDateChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  dateChipLabel: { color: colors.inkSoft, fontSize: 11, fontWeight: "600" },
  selectedDateLabel: { color: colors.white },
  timeList: { gap: spacing.sm },
  timeChip: {
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: spacing.md,
  },
  selectedTimeChip: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  unavailableTimeChip: { backgroundColor: colors.errorSoft, borderColor: colors.error },
  timeLabel: { color: colors.ink, fontSize: 12, fontWeight: "600" },
  timeStatus: { color: colors.primaryDark, fontSize: 10, fontWeight: "700" },
  selectedTimeLabel: { color: colors.primaryDark },
  unavailableTimeLabel: { color: colors.error },
  clinicIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 12,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  optionRow: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: spacing.sm,
    minHeight: 62,
    padding: spacing.sm,
  },
  selectedOptionRow: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  optionIcon: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 11,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  optionCopy: { flex: 1, marginHorizontal: spacing.sm },
  optionTitle: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  optionSubtitle: { color: colors.inkSoft, fontSize: 10, marginTop: 3 },
  typeList: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  typeOption: {
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 44,
    paddingHorizontal: spacing.md,
  },
  selectedTypeOption: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  typeLabel: { color: colors.inkSoft, fontSize: 11, marginLeft: spacing.sm },
  selectedTypeLabel: { color: colors.primaryDark, fontWeight: "700" },
  reasonInput: {
    backgroundColor: colors.canvas,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 13,
    lineHeight: 19,
    minHeight: 100,
    padding: spacing.md,
  },
  reasonCount: {
    color: colors.muted,
    fontSize: 10,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  submitCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  summary: {
    backgroundColor: colors.canvas,
    borderRadius: radii.input,
    marginBottom: spacing.md,
    padding: spacing.md,
  },
  summaryTitle: { color: colors.ink, fontSize: 12, fontWeight: "700" },
  summaryText: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.xs,
  },
  stateCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.lg,
    padding: spacing.xl,
  },
  stateIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    height: 54,
    justifyContent: "center",
    width: 54,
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
});
