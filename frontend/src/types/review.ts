export type ReviewModerationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "visible"
  | "hidden";

export type ReviewModerationDecision = "approved" | "rejected";
export type ReviewModerationAction =
  | "approved"
  | "rejected"
  | "visible"
  | "hidden";

export interface ReviewRecord {
  id: string;
  appointmentId: string;
  doctorId: string;
  rating: number;
  comment?: string;
  moderationStatus: ReviewModerationStatus;
  moderatedBy?: string;
  moderatedAt?: string;
  moderationAction?: ReviewModerationAction;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReviewInput {
  appointmentId: string;
  rating: number;
  comment?: string;
}
