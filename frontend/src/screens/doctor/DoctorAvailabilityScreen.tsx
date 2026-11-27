import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { FeedbackMessage } from "../../components/FeedbackMessage";
import { FormTextInput } from "../../components/FormTextInput";
import { LoadingIndicator } from "../../components/LoadingIndicator";
import { PrimaryButton } from "../../components/PrimaryButton";
import { ScreenLayout } from "../../components/ScreenLayout";
import { SecondaryButton } from "../../components/SecondaryButton";
import { colors, radii, spacing } from "../../constants/theme";
import type { RootStackParamList } from "../../navigation/navigationTypes";
import {
  createDoctorAvailability,
  deleteDoctorAvailability,
  getDoctorAvailabilities,
  updateDoctorAvailability,
} from "../../services/availabilityService";
import type {
  AvailabilityBreak,
  AvailabilityStatus,
  DoctorAvailability,
  DoctorAvailabilityInput,
} from "../../types/availability";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "DoctorAvailability">;

const weekDays = ["S", "M", "T", "W", "T", "F", "S"];
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function businessDateKey() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function calendarMonthFromKey(dateKey: string) {
  const [year, month] = dateKey.split("-").map(Number);
  return { year, month: month - 1 };
}

function dateKeyFor(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function shiftMonth(year: number, month: number, amount: number) {
  const shifted = new Date(Date.UTC(year, month + amount, 1));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() };
}

function compareAvailability(left: DoctorAvailability, right: DoctorAvailability) {
  return (
    left.date.localeCompare(right.date) ||
    left.startTime.localeCompare(right.startTime)
  );
}

export function DoctorAvailabilityScreen({ navigation }: Props) {
  const [availabilities, setAvailabilities] = useState<DoctorAvailability[]>([]);
  const [selectedDate, setSelectedDate] = useState(businessDateKey);
  const [displayMonth, setDisplayMonth] = useState(() =>
    calendarMonthFromKey(businessDateKey()),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [messageTone, setMessageTone] = useState<"error" | "success">("success");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<DoctorAvailability | null>(null);
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [slotDuration, setSlotDuration] = useState("");
  const [breaks, setBreaks] = useState<AvailabilityBreak[]>([]);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  const loadAvailabilities = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      setAvailabilities(await getDoctorAvailabilities());
    } catch (error) {
      setLoadError(
        getApiErrorMessage(error, "Unable to load your availability."),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAvailabilities();
  }, [loadAvailabilities]);

  const availabilityByDate = useMemo(
    () =>
      new Map(
        availabilities.map((availability) => [
          availability.date,
          availability.status,
        ]),
      ),
    [availabilities],
  );
  const dayRecords = availabilities.filter(
    (availability) => availability.date === selectedDate,
  );

  const openCreateForm = () => {
    setEditing(null);
    setStartTime("");
    setEndTime("");
    setSlotDuration("");
    setBreaks([]);
    setFormError("");
    setMessage("");
    setIsFormOpen(true);
  };

  const openEditForm = (availability: DoctorAvailability) => {
    setEditing(availability);
    setSelectedDate(availability.date);
    setDisplayMonth(calendarMonthFromKey(availability.date));
    setStartTime(availability.startTime);
    setEndTime(availability.endTime);
    setSlotDuration(String(availability.slotDuration));
    setBreaks(availability.breaks.map((currentBreak) => ({ ...currentBreak })));
    setFormError("");
    setMessage("");
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setFormError("");
    setIsFormOpen(false);
    setEditing(null);
  };

  const changeBreak = (
    index: number,
    field: keyof AvailabilityBreak,
    value: string,
  ) => {
    setBreaks((current) =>
      current.map((item, currentIndex) =>
        currentIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  };

  const buildInput = (status: AvailabilityStatus): DoctorAvailabilityInput | null => {
    const duration = Number(slotDuration);
    if (!selectedDate || !/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      setFormError("Select a valid calendar date.");
      return null;
    }
    if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
      setFormError("Enter start and end times using HH:mm.");
      return null;
    }
    if (startTime >= endTime) {
      setFormError("End time must be after start time.");
      return null;
    }
    if (!Number.isInteger(duration) || duration < 5 || duration > 240) {
      setFormError("Slot duration must be a whole number from 5 to 240 minutes.");
      return null;
    }
    if (breaks.length > 20) {
      setFormError("A schedule can include no more than 20 breaks.");
      return null;
    }
    const sortedBreaks = [...breaks].sort((left, right) =>
      left.startTime.localeCompare(right.startTime),
    );
    for (const [index, currentBreak] of sortedBreaks.entries()) {
      if (
        !timePattern.test(currentBreak.startTime) ||
        !timePattern.test(currentBreak.endTime) ||
        currentBreak.startTime >= currentBreak.endTime
      ) {
        setFormError("Enter each break using valid start and end times.");
        return null;
      }
      if (
        currentBreak.startTime < startTime ||
        currentBreak.endTime > endTime
      ) {
        setFormError("Breaks must be within the working hours.");
        return null;
      }
      if (
        index > 0 &&
        sortedBreaks[index - 1].endTime > currentBreak.startTime
      ) {
        setFormError("Breaks must not overlap.");
        return null;
      }
    }
    setFormError("");
    return {
      date: selectedDate,
      startTime,
      endTime,
      slotDuration: duration,
      breaks,
      status,
    };
  };

  const saveAvailability = async (status: AvailabilityStatus) => {
    if (savingRef.current) return;
    const input = buildInput(status);
    if (!input) return;

    savingRef.current = true;
    setIsSaving(true);
    setFormError("");
    setMessage("");
    try {
      const saved = editing
        ? await updateDoctorAvailability(editing.id, input)
        : await createDoctorAvailability(input);
      setAvailabilities((current) =>
        [...current.filter((item) => item.id !== saved.id), saved].sort(
          compareAvailability,
        ),
      );
      setSelectedDate(saved.date);
      setDisplayMonth(calendarMonthFromKey(saved.date));
      setMessage(
        status === "published"
          ? "Availability published."
          : "Availability saved as a draft.",
      );
      setMessageTone("success");
      setIsFormOpen(false);
      setEditing(null);
    } catch (error) {
      setFormError(
        getApiErrorMessage(error, "Unable to save this availability."),
      );
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  };

  const removeAvailability = (availability: DoctorAvailability) => {
    Alert.alert(
      "Delete availability?",
      "This schedule will be removed if it has no booked appointments.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => void confirmDelete(availability),
        },
      ],
    );
  };

  const confirmDelete = async (availability: DoctorAvailability) => {
    setMessage("");
    try {
      await deleteDoctorAvailability(availability.id);
      setAvailabilities((current) =>
        current.filter((item) => item.id !== availability.id),
      );
      setMessage("Availability deleted.");
      setMessageTone("success");
      if (editing?.id === availability.id) closeForm();
    } catch (error) {
      setMessage(
        getApiErrorMessage(error, "Unable to delete this availability."),
      );
      setMessageTone("error");
    }
  };

  const addBreak = () => {
    setBreaks((current) => [...current, { startTime: "", endTime: "" }]);
  };

  const changeMonth = (amount: number) => {
    setDisplayMonth((current) =>
      shiftMonth(current.year, current.month, amount),
    );
  };

  const daysInMonth = new Date(
    Date.UTC(displayMonth.year, displayMonth.month + 1, 0),
  ).getUTCDate();
  const firstWeekday = new Date(
    Date.UTC(displayMonth.year, displayMonth.month, 1),
  ).getUTCDay();
  const calendarCells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);
  const monthLabel = new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(displayMonth.year, displayMonth.month, 1)));

  if (isLoading) {
    return <LoadingIndicator label="Loading your availability calendar..." />;
  }

  return (
    <ScreenLayout contentStyle={styles.content}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Back to doctor dashboard"
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={styles.headerButton}
          testID="back-doctor-dashboard"
        >
          <Ionicons color={colors.ink} name="arrow-back" size={20} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>DOCTOR WORKSPACE</Text>
          <Text style={styles.headerTitle}>Availability</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <Text style={styles.subtitle}>
        Create and manage the dates and appointment times patients can view.
      </Text>

      {loadError ? (
        <View style={styles.stateCard}>
          <FeedbackMessage message={loadError} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadAvailabilities()}
            testID="retry-doctor-availability"
          />
        </View>
      ) : (
        <>
          <View style={styles.calendarCard}>
            <View style={styles.monthHeader}>
              <Pressable
                accessibilityLabel="Previous month"
                accessibilityRole="button"
                onPress={() => changeMonth(-1)}
                style={styles.monthButton}
                testID="previous-month"
              >
                <Ionicons color={colors.ink} name="chevron-back" size={18} />
              </Pressable>
              <Text style={styles.monthTitle}>{monthLabel}</Text>
              <Pressable
                accessibilityLabel="Next month"
                accessibilityRole="button"
                onPress={() => changeMonth(1)}
                style={styles.monthButton}
                testID="next-month"
              >
                <Ionicons color={colors.ink} name="chevron-forward" size={18} />
              </Pressable>
            </View>
            <View style={styles.calendarGrid}>
              {weekDays.map((day, index) => (
                <Text key={`${day}-${index}`} style={styles.weekDay}>
                  {day}
                </Text>
              ))}
              {calendarCells.map((day, index) => {
                if (day === null) {
                  return <View key={`empty-${index}`} style={styles.dayCell} />;
                }
                const date = dateKeyFor(
                  displayMonth.year,
                  displayMonth.month,
                  day,
                );
                const status = availabilityByDate.get(date);
                const selected = date === selectedDate;
                return (
                  <Pressable
                    accessibilityLabel={`${date}${status ? `, ${status}` : ""}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    key={date}
                    onPress={() => setSelectedDate(date)}
                    style={[
                      styles.dayCell,
                      selected && styles.selectedDay,
                    ]}
                    testID={`calendar-day-${date}`}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        selected && styles.selectedDayNumber,
                      ]}
                    >
                      {day}
                    </Text>
                    {status ? (
                      <View
                        style={[
                          styles.dayDot,
                          status === "published"
                            ? styles.publishedDot
                            : styles.draftDot,
                        ]}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.legend}>
              <Legend color={colors.primary} label="Published" />
              <Legend color="#B88128" label="Draft" />
            </View>
          </View>

          <FeedbackMessage message={message} tone={messageTone} />

          <View style={styles.dateHeading}>
            <View style={styles.dateCopy}>
              <Text style={styles.sectionTitle}>{selectedDate}</Text>
              <Text style={styles.sectionSubtitle}>
                {dayRecords.length
                  ? `${dayRecords.length} schedule`
                  : "No schedule for this date"}
              </Text>
            </View>
            {!isFormOpen && dayRecords.length === 0 ? (
              <Pressable
                accessibilityRole="button"
                onPress={openCreateForm}
                style={styles.addButton}
                testID="add-availability"
              >
                <Ionicons
                  color={colors.white}
                  name="add"
                  size={18}
                />
                <Text style={styles.addButtonLabel}>Add</Text>
              </Pressable>
            ) : null}
          </View>

          {dayRecords.map((availability) => (
            <AvailabilityCard
              availability={availability}
              key={availability.id}
              onDelete={() => removeAvailability(availability)}
              onEdit={() => openEditForm(availability)}
            />
          ))}

          {dayRecords.length === 0 && !isFormOpen ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ionicons
                  color={colors.primaryDark}
                  name="calendar-outline"
                  size={24}
                />
              </View>
              <Text style={styles.emptyTitle}>No availability added</Text>
              <Text style={styles.emptyCopy}>
                Add working hours and slot length for this date.
              </Text>
              <SecondaryButton
                label="Create availability"
                onPress={openCreateForm}
                testID="create-availability"
              />
            </View>
          ) : null}

          {isFormOpen ? (
            <View style={styles.formCard}>
              <View style={styles.formHeader}>
                <Text style={styles.formTitle}>
                  {editing ? "Edit availability" : "New availability"}
                </Text>
                <Pressable
                  accessibilityLabel="Close availability form"
                  accessibilityRole="button"
                  onPress={closeForm}
                  style={styles.closeButton}
                  testID="close-availability-form"
                >
                  <Ionicons color={colors.inkSoft} name="close" size={19} />
                </Pressable>
              </View>
              <Text style={styles.selectedDateLabel}>
                Schedule date: {selectedDate}
              </Text>
              <Text style={styles.publishNote}>
                Only approved doctor profiles can publish. Drafts remain private.
              </Text>
              <View style={styles.timeRow}>
                <View style={styles.timeInput}>
                  <FormTextInput
                    label="Start time"
                    onChangeText={setStartTime}
                    placeholder="HH:mm"
                    returnKeyType="next"
                    testID="availability-start-time"
                    value={startTime}
                  />
                </View>
                <View style={styles.timeInput}>
                  <FormTextInput
                    label="End time"
                    onChangeText={setEndTime}
                    placeholder="HH:mm"
                    returnKeyType="next"
                    testID="availability-end-time"
                    value={endTime}
                  />
                </View>
              </View>
              <FormTextInput
                keyboardType="number-pad"
                label="Slot duration (minutes)"
                onChangeText={setSlotDuration}
                placeholder="5 to 240"
                returnKeyType="done"
                testID="availability-slot-duration"
                value={slotDuration}
              />

              <View style={styles.breakHeading}>
                <View style={styles.breakCopy}>
                  <Text style={styles.breakTitle}>Breaks</Text>
                  <Text style={styles.breakSubtitle}>Optional, within working hours</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={breaks.length >= 20 || isSaving}
                  onPress={addBreak}
                  style={[
                    styles.addBreakButton,
                    (breaks.length >= 20 || isSaving) && styles.disabled,
                  ]}
                  testID="add-availability-break"
                >
                  <Ionicons
                    color={colors.primaryDark}
                    name="add-circle-outline"
                    size={18}
                  />
                  <Text style={styles.addBreakLabel}>Add break</Text>
                </Pressable>
              </View>
              {breaks.map((currentBreak, index) => (
                <View key={`break-${index}`} style={styles.breakRow}>
                  <View style={styles.breakFields}>
                    <FormTextInput
                      label={`Break ${index + 1} start`}
                      onChangeText={(value) =>
                        changeBreak(index, "startTime", value)
                      }
                      placeholder="HH:mm"
                      testID={`availability-break-${index}-start`}
                      value={currentBreak.startTime}
                    />
                    <FormTextInput
                      label={`Break ${index + 1} end`}
                      onChangeText={(value) =>
                        changeBreak(index, "endTime", value)
                      }
                      placeholder="HH:mm"
                      testID={`availability-break-${index}-end`}
                      value={currentBreak.endTime}
                    />
                  </View>
                  <Pressable
                    accessibilityLabel={`Remove break ${index + 1}`}
                    accessibilityRole="button"
                    disabled={isSaving}
                    onPress={() =>
                      setBreaks((current) =>
                        current.filter((_, currentIndex) => currentIndex !== index),
                      )
                    }
                    style={[styles.removeBreak, isSaving && styles.disabled]}
                    testID={`remove-availability-break-${index}`}
                  >
                    <Ionicons color={colors.error} name="trash-outline" size={18} />
                  </Pressable>
                </View>
              ))}

              <FeedbackMessage message={formError} tone="error" />
              <PrimaryButton
                label="Save as draft"
                loading={isSaving}
                onPress={() => void saveAvailability("draft")}
                testID="save-availability-draft"
              />
              <SecondaryButton
                label="Publish availability"
                disabled={isSaving}
                onPress={() => void saveAvailability("published")}
                testID="publish-availability"
              />
            </View>
          ) : null}
        </>
      )}
    </ScreenLayout>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
    </View>
  );
}

function AvailabilityCard({
  availability,
  onEdit,
  onDelete,
}: {
  availability: DoctorAvailability;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const published = availability.status === "published";
  return (
    <View style={styles.availabilityCard} testID={`availability-${availability.id}`}>
      <View style={styles.availabilityTop}>
        <View style={styles.timeIcon}>
          <Ionicons
            color={colors.primaryDark}
            name="time-outline"
            size={20}
          />
        </View>
        <View style={styles.availabilityCopy}>
          <Text style={styles.availabilityTime}>
            {availability.startTime} to {availability.endTime}
          </Text>
          <Text style={styles.availabilityDuration}>
            {availability.slotDuration}-minute slots
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            published ? styles.publishedBadge : styles.draftBadge,
          ]}
        >
          <Text
            style={[
              styles.statusLabel,
              published ? styles.publishedLabel : styles.draftLabel,
            ]}
          >
            {published ? "Published" : "Draft"}
          </Text>
        </View>
      </View>
      {availability.breaks.length ? (
        <Text style={styles.breakSummary}>
          Breaks:{" "}
          {availability.breaks
            .map((item) => `${item.startTime} to ${item.endTime}`)
            .join(", ")}
        </Text>
      ) : null}
      <View style={styles.cardActions}>
        <Pressable
          accessibilityRole="button"
          onPress={onEdit}
          style={styles.cardAction}
          testID={`edit-availability-${availability.id}`}
        >
          <Ionicons
            color={colors.primaryDark}
            name="create-outline"
            size={16}
          />
          <Text style={styles.editLabel}>Edit</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onDelete}
          style={styles.cardAction}
          testID={`delete-availability-${availability.id}`}
        >
          <Ionicons color={colors.error} name="trash-outline" size={16} />
          <Text style={styles.deleteLabel}>Delete</Text>
        </Pressable>
      </View>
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
    marginBottom: spacing.lg,
  },
  calendarCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.lg,
  },
  monthHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  monthButton: {
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderRadius: radii.pill,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  monthTitle: { color: colors.ink, fontSize: 15, fontWeight: "700" },
  calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
  weekDay: {
    color: colors.muted,
    flexBasis: "14.285%",
    fontSize: 10,
    fontWeight: "600",
    paddingBottom: spacing.sm,
    textAlign: "center",
  },
  dayCell: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: 13,
    borderWidth: 1,
    flexBasis: "14.285%",
    height: 42,
    justifyContent: "center",
    marginBottom: 2,
  },
  selectedDay: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayNumber: { color: colors.ink, fontSize: 12, fontWeight: "500" },
  selectedDayNumber: { color: colors.white, fontWeight: "700" },
  dayDot: {
    borderRadius: radii.pill,
    bottom: 3,
    height: 4,
    position: "absolute",
    width: 4,
  },
  publishedDot: { backgroundColor: colors.primary },
  draftDot: { backgroundColor: "#B88128" },
  legend: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.lg,
    marginTop: spacing.sm,
    paddingTop: spacing.md,
  },
  legendItem: { alignItems: "center", flexDirection: "row" },
  legendDot: { borderRadius: radii.pill, height: 7, width: 7 },
  legendLabel: { color: colors.inkSoft, fontSize: 10, marginLeft: spacing.xs },
  dateHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.xl,
  },
  dateCopy: { flex: 1 },
  sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  sectionSubtitle: { color: colors.inkSoft, fontSize: 11, marginTop: 3 },
  addButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    flexDirection: "row",
    minHeight: 42,
    paddingHorizontal: spacing.md,
  },
  addButtonLabel: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: spacing.xs,
  },
  availabilityCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.lg,
  },
  availabilityTop: { alignItems: "center", flexDirection: "row" },
  timeIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  availabilityCopy: { flex: 1, marginHorizontal: spacing.md },
  availabilityTime: { color: colors.ink, fontSize: 14, fontWeight: "700" },
  availabilityDuration: { color: colors.inkSoft, fontSize: 11, marginTop: 3 },
  statusBadge: { borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  publishedBadge: { backgroundColor: colors.primarySoft },
  draftBadge: { backgroundColor: "#FFF4E2" },
  statusLabel: { fontSize: 10, fontWeight: "700" },
  publishedLabel: { color: colors.primaryDark },
  draftLabel: { color: "#9B6B22" },
  breakSummary: {
    color: colors.inkSoft,
    fontSize: 11,
    lineHeight: 17,
    marginTop: spacing.md,
  },
  cardActions: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: spacing.xl,
    marginTop: spacing.md,
    paddingTop: spacing.md,
  },
  cardAction: { alignItems: "center", flexDirection: "row", paddingVertical: 3 },
  editLabel: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: "600",
    marginLeft: spacing.xs,
  },
  deleteLabel: {
    color: colors.error,
    fontSize: 11,
    fontWeight: "600",
    marginLeft: spacing.xs,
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
  emptyIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    height: 54,
    justifyContent: "center",
    width: 54,
  },
  emptyTitle: {
    color: colors.ink,
    fontSize: 15,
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
  formCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.lg,
    padding: spacing.lg,
  },
  formHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  formTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  closeButton: {
    alignItems: "center",
    backgroundColor: colors.canvas,
    borderRadius: radii.pill,
    height: 34,
    justifyContent: "center",
    width: 34,
  },
  selectedDateLabel: {
    color: colors.inkSoft,
    fontSize: 11,
    marginTop: spacing.xs,
  },
  publishNote: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 15,
    marginTop: spacing.xs,
  },
  timeRow: { flexDirection: "row", gap: spacing.md, marginTop: spacing.md },
  timeInput: { flex: 1 },
  breakHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: spacing.md,
    marginTop: spacing.sm,
  },
  breakCopy: { flex: 1 },
  breakTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  breakSubtitle: { color: colors.muted, fontSize: 10, marginTop: 3 },
  addBreakButton: { alignItems: "center", flexDirection: "row", padding: spacing.xs },
  addBreakLabel: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: "600",
    marginLeft: spacing.xs,
  },
  breakRow: { alignItems: "center", flexDirection: "row" },
  breakFields: { flex: 1, flexDirection: "row", gap: spacing.md },
  removeBreak: { padding: spacing.sm },
  disabled: { opacity: 0.4 },
  stateCard: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginTop: spacing.md,
    padding: spacing.xl,
  },
});
