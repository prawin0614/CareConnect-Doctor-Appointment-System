import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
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
import { getPatientAppointments } from "../../services/appointmentService";
import {
  getClinicDetails,
  getDoctorDetails,
} from "../../services/discoveryService";
import { createPatientReview, getMyReviews } from "../../services/reviewService";
import type { AppointmentRecord } from "../../types/appointment";
import type { ReviewRecord } from "../../types/review";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "PatientReviews">;
type ReviewSection = "eligible" | "submitted";

const reviewSections: { key: ReviewSection; label: string }[] = [
  { key: "eligible", label: "To review" },
  { key: "submitted", label: "My reviews" },
];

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

export function PatientReviewsScreen({ navigation }: Props) {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [doctorNames, setDoctorNames] = useState<Record<string, string>>({});
  const [clinicNames, setClinicNames] = useState<Record<string, string>>({});
  const [detailsWarning, setDetailsWarning] = useState("");
  const [section, setSection] = useState<ReviewSection>("eligible");
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [openReviewAppointmentId, setOpenReviewAppointmentId] = useState("");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);

  const loadReviewData = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [appointmentRecords, reviewRecords] = await Promise.all([
        getPatientAppointments(),
        getMyReviews(),
      ]);
      const doctorIds = [
        ...new Set([
          ...appointmentRecords.map((appointment) => appointment.doctorId),
          ...reviewRecords.map((review) => review.doctorId),
        ]),
      ];
      const clinicIds = [
        ...new Set(appointmentRecords.map((appointment) => appointment.clinicId)),
      ];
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
              getApiErrorMessage(lookupError, "Doctor details are unavailable."),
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
              getApiErrorMessage(lookupError, "Clinic details are unavailable."),
            );
          }
        }),
      ]);

      setAppointments(appointmentRecords);
      setReviews(reviewRecords);
      setDoctorNames(resolvedDoctorNames);
      setClinicNames(resolvedClinicNames);
      setDetailsWarning(
        lookupErrors.length
          ? `Some provider details could not be loaded. Their API IDs are shown instead. ${lookupErrors[0]}`
          : "",
      );
      setOpenReviewAppointmentId("");
      setHasLoaded(true);
      return true;
    } catch (loadError) {
      setError(getApiErrorMessage(loadError, "Unable to load your reviews."));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReviewData();
  }, [loadReviewData]);

  const reviewByAppointmentId = useMemo(
    () => new Map(reviews.map((review) => [review.appointmentId, review])),
    [reviews],
  );
  const appointmentById = useMemo(
    () => new Map(appointments.map((appointment) => [appointment.id, appointment])),
    [appointments],
  );
  const completedAppointments = appointments.filter(
    (appointment) => appointment.status === "COMPLETED",
  );
  const eligibleAppointments = completedAppointments.filter(
    (appointment) => !reviewByAppointmentId.has(appointment.id),
  );

  const openForm = (appointment: AppointmentRecord) => {
    setActionError("");
    setActionMessage("");
    setRating(0);
    setComment("");
    setOpenReviewAppointmentId(appointment.id);
  };

  const submitReview = async (appointment: AppointmentRecord) => {
    if (submitLock.current) return;
    if (rating < 1 || rating > 5) {
      setActionError("Select a rating from 1 to 5 stars.");
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setActionError("");
    setActionMessage("");
    try {
      const trimmedComment = comment.trim();
      const review = await createPatientReview({
        appointmentId: appointment.id,
        rating,
        ...(trimmedComment ? { comment: trimmedComment } : {}),
      });
      setReviews((current) => [review, ...current]);
      setOpenReviewAppointmentId("");
      const refreshed = await loadReviewData();
      setActionMessage(
        refreshed
          ? "Review submitted. It is pending moderation."
          : "Review submitted. Its moderation status is shown; the list could not be refreshed.",
      );
    } catch (submitError) {
      const isConflict =
        axios.isAxiosError(submitError) &&
        submitError.response?.status === 409;
      setActionError(
        isConflict
          ? getApiErrorMessage(
              submitError,
              "This appointment is no longer eligible for a review.",
            )
          : getApiErrorMessage(submitError, "Unable to submit your review."),
      );
      if (isConflict) {
        setOpenReviewAppointmentId("");
        void loadReviewData();
      }
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading your reviews..." />;
  }

  if (!hasLoaded && error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadReviewData()}
            testID="retry-patient-reviews"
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
        onRefresh={() => void loadReviewData()}
      />
      <Text style={styles.eyebrow}>YOUR FEEDBACK</Text>
      <Text style={styles.title}>Reviews</Text>
      <Text style={styles.subtitle}>
        Share feedback on completed visits and track its moderation status.
      </Text>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadReviewData()}
            testID="retry-patient-reviews"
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

      <View style={styles.sectionList}>
        {reviewSections.map((item) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: section === item.key }}
            key={item.key}
            onPress={() => setSection(item.key)}
            style={[
              styles.sectionChip,
              section === item.key && styles.selectedSectionChip,
            ]}
            testID={`patient-review-section-${item.key}`}
          >
            <Text
              style={[
                styles.sectionLabel,
                section === item.key && styles.selectedSectionLabel,
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {section === "eligible" ? (
        eligibleAppointments.length === 0 ? (
          <EmptyState
            title={
              completedAppointments.length
                ? "Your completed visits are reviewed"
                : "No completed visits to review"
            }
            message={
              completedAppointments.length
                ? "Submitted reviews appear in My reviews with their moderation status."
                : "You can leave a review after an appointment is marked completed."
            }
          />
        ) : (
          eligibleAppointments.map((appointment) => {
            const expanded = openReviewAppointmentId === appointment.id;
            return (
              <View
                key={appointment.id}
                style={styles.reviewCard}
                testID={`review-eligible-${appointment.id}`}
              >
                <View style={styles.cardHeading}>
                  <View style={styles.cardIcon}>
                    <Ionicons
                      color={colors.primaryDark}
                      name="person-outline"
                      size={20}
                    />
                  </View>
                  <View style={styles.cardHeadingCopy}>
                    <Text style={styles.cardTitle}>
                      {doctorNames[appointment.doctorId] ??
                        `Doctor (${appointment.doctorId})`}
                    </Text>
                    <Text style={styles.cardSubtitle}>
                      {clinicNames[appointment.clinicId] ??
                        `Clinic (${appointment.clinicId})`}
                    </Text>
                  </View>
                  <StatusBadge status="completed" />
                </View>
                <Detail
                  label="Completed visit"
                  value={formatAppointmentDateTime(
                    appointment.slotStart,
                    appointment.slotEnd,
                  )}
                />
                <Text selectable style={styles.appointmentId}>
                  Appointment ID: {appointment.id}
                </Text>

                {expanded ? (
                  <View style={styles.form}>
                    <Text style={styles.formTitle}>Rate your visit</Text>
                    <RatingControl
                      rating={rating}
                      onChange={setRating}
                      testIDPrefix={`review-rating-${appointment.id}`}
                    />
                    <Text style={styles.fieldLabel}>Comment (optional)</Text>
                    <TextInput
                      accessibilityLabel="Review comment"
                      maxLength={2000}
                      multiline
                      onChangeText={setComment}
                      placeholder="Share any details about your visit"
                      placeholderTextColor={colors.muted}
                      style={styles.commentInput}
                      testID={`review-comment-${appointment.id}`}
                      textAlignVertical="top"
                      value={comment}
                    />
                    <Text style={styles.characterCount}>
                      {comment.length}/2000
                    </Text>
                    <PrimaryButton
                      disabled={rating === 0 || isSubmitting}
                      label="Submit review"
                      loading={isSubmitting}
                      onPress={() => void submitReview(appointment)}
                      testID={`submit-review-${appointment.id}`}
                    />
                  </View>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => openForm(appointment)}
                    style={styles.reviewAction}
                    testID={`write-review-${appointment.id}`}
                  >
                    <Ionicons
                      color={colors.primaryDark}
                      name="star-outline"
                      size={17}
                    />
                    <Text style={styles.reviewActionLabel}>Write a review</Text>
                  </Pressable>
                )}
              </View>
            );
          })
        )
      ) : reviews.length === 0 ? (
        <EmptyState
          title="No submitted reviews"
          message="Reviews you submit will appear here with their moderation status."
        />
      ) : (
        reviews.map((review) => {
          const appointment = appointmentById.get(review.appointmentId);
          return (
            <View
              key={review.id}
              style={styles.reviewCard}
              testID={`review-submitted-${review.id}`}
            >
              <View style={styles.cardHeading}>
                <View style={styles.cardIcon}>
                  <Ionicons
                    color={colors.primaryDark}
                    name="star-outline"
                    size={20}
                  />
                </View>
                <View style={styles.cardHeadingCopy}>
                  <Text style={styles.cardTitle}>
                    {doctorNames[review.doctorId] ??
                      `Doctor (${review.doctorId})`}
                  </Text>
                  <Text style={styles.cardSubtitle}>
                    {appointment
                      ? formatAppointmentDateTime(
                          appointment.slotStart,
                          appointment.slotEnd,
                        )
                      : `Appointment ${review.appointmentId}`}
                  </Text>
                </View>
                <StatusBadge status={review.moderationStatus} />
              </View>
              <View style={styles.ratingSummary}>
                <RatingDisplay rating={review.rating} />
                <Text style={styles.ratingCopy}>
                  {review.rating} out of 5
                </Text>
              </View>
              {review.comment ? (
                <Text style={styles.reviewComment}>{review.comment}</Text>
              ) : null}
              <Text selectable style={styles.appointmentId}>
                Review ID: {review.id}
              </Text>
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
        accessibilityLabel="Back"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
        testID="patient-reviews-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>PATIENT PORTAL</Text>
        <Text style={styles.headerTitle}>Reviews</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh reviews"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-patient-reviews"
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

function StatusBadge({
  status,
}: {
  status: "completed" | ReviewRecord["moderationStatus"];
}) {
  const tone =
    status === "approved" || status === "visible" || status === "completed"
      ? "success"
      : status === "rejected" || status === "hidden"
        ? "error"
        : "pending";
  return (
    <View style={[styles.statusBadge, styles[`${tone}StatusBadge`]]}>
      <Text style={[styles.statusLabel, styles[`${tone}StatusLabel`]]}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Text>
    </View>
  );
}

function RatingControl({
  rating,
  onChange,
  testIDPrefix,
}: {
  rating: number;
  onChange: (value: number) => void;
  testIDPrefix: string;
}) {
  return (
    <View style={styles.ratingControl}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Pressable
          accessibilityLabel={`Rate ${value} out of 5`}
          accessibilityRole="radio"
          accessibilityState={{ checked: rating === value }}
          key={value}
          onPress={() => onChange(value)}
          style={styles.ratingButton}
          testID={`${testIDPrefix}-${value}`}
        >
          <Ionicons
            color={value <= rating ? "#B88128" : colors.border}
            name={value <= rating ? "star" : "star-outline"}
            size={28}
          />
        </Pressable>
      ))}
    </View>
  );
}

function RatingDisplay({ rating }: { rating: number }) {
  return (
    <View style={styles.ratingDisplay}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Ionicons
          color={value <= rating ? "#B88128" : colors.border}
          key={value}
          name={value <= rating ? "star" : "star-outline"}
          size={15}
        />
      ))}
    </View>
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

function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIcon}>
        <Ionicons color={colors.primaryDark} name="star-outline" size={23} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{message}</Text>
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
  sectionList: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.md,
    marginTop: spacing.lg,
  },
  sectionChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.pill,
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 38,
    paddingHorizontal: spacing.md,
  },
  selectedSectionChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  sectionLabel: { color: colors.inkSoft, fontSize: 11, fontWeight: "600" },
  selectedSectionLabel: { color: colors.white },
  reviewCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  cardHeading: { alignItems: "center", flexDirection: "row" },
  cardIcon: {
    alignItems: "center",
    backgroundColor: colors.primarySoft,
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  cardHeadingCopy: { flex: 1, marginLeft: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  cardSubtitle: { color: colors.inkSoft, fontSize: 10, lineHeight: 15, marginTop: 2 },
  statusBadge: {
    borderRadius: radii.pill,
    marginLeft: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  successStatusBadge: { backgroundColor: colors.successSoft },
  errorStatusBadge: { backgroundColor: colors.errorSoft },
  pendingStatusBadge: { backgroundColor: "#FFF4E2" },
  statusLabel: { fontSize: 9, fontWeight: "700" },
  successStatusLabel: { color: colors.success },
  errorStatusLabel: { color: colors.error },
  pendingStatusLabel: { color: "#9B6B22" },
  detail: { marginTop: spacing.md },
  detailLabel: { color: colors.muted, fontSize: 10, fontWeight: "600" },
  detailValue: { color: colors.ink, fontSize: 11, lineHeight: 17, marginTop: 2 },
  appointmentId: { color: colors.muted, fontSize: 9, marginTop: spacing.md },
  reviewAction: {
    alignItems: "center",
    borderColor: colors.border,
    borderRadius: radii.button,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "center",
    marginTop: spacing.md,
    minHeight: 46,
  },
  reviewActionLabel: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: spacing.xs,
  },
  form: {
    backgroundColor: colors.canvas,
    borderRadius: radii.input,
    marginTop: spacing.md,
    padding: spacing.md,
  },
  formTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  ratingControl: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  ratingButton: { alignItems: "center", justifyContent: "center", minHeight: 42, minWidth: 38 },
  fieldLabel: {
    color: colors.inkSoft,
    fontSize: 11,
    fontWeight: "600",
    marginTop: spacing.md,
  },
  commentInput: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.input,
    borderWidth: 1,
    color: colors.ink,
    fontSize: 12,
    minHeight: 100,
    marginTop: spacing.xs,
    padding: spacing.md,
  },
  characterCount: {
    color: colors.muted,
    fontSize: 9,
    marginTop: spacing.xs,
    textAlign: "right",
  },
  ratingSummary: { alignItems: "center", flexDirection: "row", marginTop: spacing.md },
  ratingDisplay: { flexDirection: "row", gap: 2 },
  ratingCopy: { color: colors.inkSoft, fontSize: 10, marginLeft: spacing.sm },
  reviewComment: {
    color: colors.ink,
    fontSize: 12,
    lineHeight: 18,
    marginTop: spacing.md,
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
    textAlign: "center",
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
