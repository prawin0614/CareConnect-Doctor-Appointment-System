import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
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
import { getAdminReviews, moderateReview } from "../../services/reviewService";
import type {
  ReviewModerationDecision,
  ReviewModerationStatus,
  ReviewRecord,
} from "../../types/review";
import { getApiErrorMessage } from "../../utils/apiError";

type Props = NativeStackScreenProps<RootStackParamList, "AdminReviews">;
type ReviewFilter = "pending" | "approved" | "rejected" | "all";

const filters: { key: ReviewFilter; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
  { key: "all", label: "All" },
];

function moderationLabel(status: ReviewModerationStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

export function AdminReviewsScreen({ navigation }: Props) {
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [filter, setFilter] = useState<ReviewFilter>("pending");
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [isModerating, setIsModerating] = useState(false);
  const [moderatingReviewId, setModeratingReviewId] = useState("");
  const moderationLock = useRef(false);

  const loadReviews = useCallback(
    async (status: ReviewFilter = filter) => {
      setIsLoading(true);
      setError("");
      try {
        const records = await getAdminReviews(
          status === "all" ? undefined : status,
        );
        setReviews(records);
        setHasLoaded(true);
        return true;
      } catch (loadError) {
        setError(
          getApiErrorMessage(loadError, "Unable to load reviews for moderation."),
        );
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [filter],
  );

  useEffect(() => {
    void loadReviews(filter);
  }, [filter, loadReviews]);

  const updateModeration = async (
    review: ReviewRecord,
    moderationStatus: ReviewModerationDecision,
  ) => {
    if (moderationLock.current) return;
    moderationLock.current = true;
    setIsModerating(true);
    setModeratingReviewId(review.id);
    setActionError("");
    setActionMessage("");
    try {
      await moderateReview(review.id, moderationStatus);
      const refreshed = await loadReviews(filter);
      const successMessage =
        moderationStatus === "approved" ? "Review approved." : "Review rejected.";
      setActionMessage(
        refreshed
          ? successMessage
          : `${successMessage} The review list could not be refreshed; please retry.`,
      );
    } catch (moderationError) {
      const isConflict =
        axios.isAxiosError(moderationError) &&
        moderationError.response?.status === 409;
      if (isConflict) {
        const refreshed = await loadReviews(filter);
        setActionError(
          refreshed
            ? "This review has already changed. The list has been refreshed."
            : "This review has changed. Refresh the list and try again.",
        );
      } else {
        setActionError(
          getApiErrorMessage(
            moderationError,
            "Unable to update review moderation.",
          ),
        );
      }
    } finally {
      moderationLock.current = false;
      setIsModerating(false);
      setModeratingReviewId("");
    }
  };

  if (isLoading && !hasLoaded) {
    return <LoadingIndicator label="Loading reviews..." />;
  }

  if (!hasLoaded && error) {
    return (
      <ScreenLayout contentStyle={styles.content}>
        <Header onBack={() => navigation.goBack()} />
        <View style={styles.stateCard}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Try again"
            onPress={() => void loadReviews(filter)}
            testID="retry-admin-reviews"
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
        onRefresh={() => void loadReviews(filter)}
      />
      <Text style={styles.eyebrow}>ADMINISTRATION</Text>
      <Text style={styles.title}>Review moderation</Text>
      <Text style={styles.subtitle}>
        Review patient feedback and make decisions on pending submissions.
      </Text>

      {error ? (
        <View style={styles.inlineNotice}>
          <FeedbackMessage message={error} tone="error" />
          <SecondaryButton
            label="Retry loading"
            onPress={() => void loadReviews(filter)}
            testID="retry-admin-reviews"
          />
        </View>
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
            testID={`admin-reviews-filter-${item.key}`}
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

      {reviews.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              color={colors.primaryDark}
              name="checkmark-done-outline"
              size={24}
            />
          </View>
          <Text style={styles.emptyTitle}>
            {filter === "all" ? "No reviews found" : `No ${filter} reviews`}
          </Text>
          <Text style={styles.emptyCopy}>
            New patient reviews will appear here when submitted.
          </Text>
        </View>
      ) : (
        reviews.map((review) => {
          const canModerate = review.moderationStatus === "pending";
          return (
            <View
              key={review.id}
              style={styles.reviewCard}
              testID={`admin-review-${review.id}`}
            >
              <View style={styles.cardHeading}>
                <View style={styles.reviewIcon}>
                  <Ionicons color="#735CA8" name="star-outline" size={20} />
                </View>
                <View style={styles.cardHeadingCopy}>
                  <Text style={styles.cardTitle}>Patient review</Text>
                  <Text style={styles.cardSubtitle}>
                    Submitted {formatDate(review.createdAt)}
                  </Text>
                </View>
                <StatusBadge status={review.moderationStatus} />
              </View>

              <View style={styles.ratingRow}>
                <RatingDisplay rating={review.rating} />
                <Text style={styles.ratingValue}>
                  {review.rating} / 5
                </Text>
              </View>
              {review.comment ? (
                <Text style={styles.comment}>{review.comment}</Text>
              ) : (
                <Text style={styles.noComment}>No written comment</Text>
              )}

              <View style={styles.metadata}>
                <Metadata label="Appointment ID" value={review.appointmentId} />
                <Metadata label="Doctor ID" value={review.doctorId} />
                <Metadata label="Review ID" value={review.id} />
              </View>

              {review.moderatedAt ? (
                <Text style={styles.moderationDate}>
                  Moderated {formatDate(review.moderatedAt)}
                </Text>
              ) : null}

              {canModerate ? (
                <View style={styles.actions}>
                  {(["approved", "rejected"] as const).map((decision) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{
                        disabled: isModerating,
                        busy:
                          isModerating && moderatingReviewId === review.id,
                      }}
                      disabled={isModerating}
                      key={decision}
                      onPress={() =>
                        void updateModeration(review, decision)
                      }
                      style={[
                        decision === "rejected"
                          ? styles.rejectButton
                          : styles.approveButton,
                        isModerating && styles.disabled,
                      ]}
                      testID={`moderate-review-${review.id}-${decision}`}
                    >
                      {isModerating && moderatingReviewId === review.id ? (
                        <ActivityIndicator
                          color={
                            decision === "rejected"
                              ? colors.error
                              : colors.white
                          }
                          size="small"
                        />
                      ) : (
                        <Text
                          style={
                            decision === "rejected"
                              ? styles.rejectLabel
                              : styles.approveLabel
                          }
                        >
                          {decision === "approved" ? "Approve" : "Reject"}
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
        accessibilityLabel="Back to admin dashboard"
        accessibilityRole="button"
        onPress={onBack}
        style={styles.headerButton}
        testID="admin-reviews-back"
      >
        <Ionicons color={colors.ink} name="arrow-back" size={20} />
      </Pressable>
      <View style={styles.headerCopy}>
        <Text style={styles.headerEyebrow}>ADMIN PORTAL</Text>
        <Text style={styles.headerTitle}>Review queue</Text>
      </View>
      {onRefresh ? (
        <Pressable
          accessibilityLabel="Refresh reviews"
          accessibilityRole="button"
          disabled={isRefreshing}
          onPress={onRefresh}
          style={styles.headerButton}
          testID="refresh-admin-reviews"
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

function StatusBadge({ status }: { status: ReviewModerationStatus }) {
  const tone =
    status === "approved" || status === "visible"
      ? "success"
      : status === "rejected" || status === "hidden"
        ? "error"
        : "pending";
  return (
    <View style={[styles.statusBadge, styles[`${tone}StatusBadge`]]}>
      <Text style={[styles.statusLabel, styles[`${tone}StatusLabel`]]}>
        {moderationLabel(status)}
      </Text>
    </View>
  );
}

function RatingDisplay({ rating }: { rating: number }) {
  return (
    <View style={styles.ratingStars}>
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

function Metadata({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metadataRow}>
      <Text style={styles.metadataLabel}>{label}</Text>
      <Text selectable style={styles.metadataValue}>
        {value}
      </Text>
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
  reviewCard: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.card,
    borderWidth: 1,
    marginBottom: spacing.md,
    padding: spacing.lg,
  },
  cardHeading: { alignItems: "center", flexDirection: "row" },
  reviewIcon: {
    alignItems: "center",
    backgroundColor: "#F0EEFA",
    borderRadius: 13,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  cardHeadingCopy: { flex: 1, marginLeft: spacing.md },
  cardTitle: { color: colors.ink, fontSize: 13, fontWeight: "700" },
  cardSubtitle: { color: colors.inkSoft, fontSize: 10, marginTop: 3 },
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
  ratingRow: { alignItems: "center", flexDirection: "row", marginTop: spacing.md },
  ratingStars: { flexDirection: "row", gap: 2 },
  ratingValue: { color: colors.inkSoft, fontSize: 10, marginLeft: spacing.sm },
  comment: {
    color: colors.ink,
    fontSize: 12,
    lineHeight: 19,
    marginTop: spacing.md,
  },
  noComment: { color: colors.muted, fontSize: 11, marginTop: spacing.md },
  metadata: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
  },
  metadataRow: { marginTop: spacing.xs },
  metadataLabel: { color: colors.muted, fontSize: 9, fontWeight: "600" },
  metadataValue: { color: colors.inkSoft, fontSize: 10, marginTop: 2 },
  moderationDate: { color: colors.muted, fontSize: 10, marginTop: spacing.md },
  actions: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  approveButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: radii.button,
    flex: 1,
    justifyContent: "center",
    minHeight: 46,
  },
  approveLabel: { color: colors.white, fontSize: 12, fontWeight: "700" },
  rejectButton: {
    alignItems: "center",
    borderColor: colors.error,
    borderRadius: radii.button,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 46,
  },
  rejectLabel: { color: colors.error, fontSize: 12, fontWeight: "700" },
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
