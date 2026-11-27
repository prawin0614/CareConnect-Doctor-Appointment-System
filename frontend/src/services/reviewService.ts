import { apiClient } from "../api/client";
import type {
  CreateReviewInput,
  ReviewModerationAction,
  ReviewModerationDecision,
  ReviewModerationStatus,
  ReviewRecord,
} from "../types/review";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isDateTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isModerationStatus(
  value: unknown,
): value is ReviewModerationStatus {
  return (
    value === "pending" ||
    value === "approved" ||
    value === "rejected" ||
    value === "visible" ||
    value === "hidden"
  );
}

function isModerationAction(
  value: unknown,
): value is ReviewModerationAction {
  return (
    value === "approved" ||
    value === "rejected" ||
    value === "visible" ||
    value === "hidden"
  );
}

function isReview(value: unknown): value is ReviewRecord {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.appointmentId === "string" &&
    typeof value.doctorId === "string" &&
    typeof value.rating === "number" &&
    Number.isInteger(value.rating) &&
    value.rating >= 1 &&
    value.rating <= 5 &&
    (value.comment === undefined || typeof value.comment === "string") &&
    isModerationStatus(value.moderationStatus) &&
    (value.moderatedBy === undefined ||
      typeof value.moderatedBy === "string") &&
    (value.moderatedAt === undefined || isDateTime(value.moderatedAt)) &&
    (value.moderationAction === undefined ||
      isModerationAction(value.moderationAction)) &&
    isDateTime(value.createdAt) &&
    isDateTime(value.updatedAt)
  );
}

function reviewFromResponse(value: unknown): ReviewRecord {
  if (!isRecord(value) || !isReview(value.review)) {
    throw new Error("The server returned invalid review details.");
  }
  return value.review;
}

export async function createPatientReview(
  input: CreateReviewInput,
): Promise<ReviewRecord> {
  const { data } = await apiClient.post<unknown>("/reviews", input);
  return reviewFromResponse(data);
}

export async function getMyReviews(): Promise<ReviewRecord[]> {
  const { data } = await apiClient.get<unknown>("/reviews/mine");
  if (
    !isRecord(data) ||
    !Array.isArray(data.reviews) ||
    !data.reviews.every(isReview)
  ) {
    throw new Error("The server returned invalid patient reviews.");
  }
  return data.reviews;
}

export async function getAdminReviews(
  moderationStatus?: ReviewModerationStatus,
): Promise<ReviewRecord[]> {
  const { data } = moderationStatus
    ? await apiClient.get<unknown>("/admin/reviews", {
        params: { moderationStatus },
      })
    : await apiClient.get<unknown>("/admin/reviews");
  if (
    !isRecord(data) ||
    !Array.isArray(data.reviews) ||
    !data.reviews.every(isReview)
  ) {
    throw new Error("The server returned invalid review moderation data.");
  }
  return data.reviews;
}

export async function moderateReview(
  reviewId: string,
  moderationStatus: ReviewModerationDecision,
): Promise<ReviewRecord> {
  const { data } = await apiClient.patch<unknown>(
    `/admin/reviews/${encodeURIComponent(reviewId)}/moderation`,
    { moderationStatus },
  );
  const review = reviewFromResponse(data);
  if (review.moderationStatus !== moderationStatus) {
    throw new Error("The server returned a different review moderation status.");
  }
  return review;
}
