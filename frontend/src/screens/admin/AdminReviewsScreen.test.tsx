import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { AdminReviewsScreen } from "./AdminReviewsScreen";
import { getAdminReviews, moderateReview } from "../../services/reviewService";
import type { ReviewRecord } from "../../types/review";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/reviewService", () => ({
  getAdminReviews: jest.fn(),
  moderateReview: jest.fn(),
}));

const mockedGetAdminReviews = jest.mocked(getAdminReviews);
const mockedModerateReview = jest.mocked(moderateReview);

const pendingReview: ReviewRecord = {
  id: "507f1f77bcf86cd799439041",
  appointmentId: "507f1f77bcf86cd799439021",
  doctorId: "507f1f77bcf86cd799439011",
  rating: 5,
  comment: "Clear and thoughtful care.",
  moderationStatus: "pending",
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

function renderScreen() {
  return render(
    <AdminReviewsScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );
}

describe("admin review moderation", () => {
  beforeEach(() => {
    mockedGetAdminReviews.mockReset();
    mockedModerateReview.mockReset();
    mockedGetAdminReviews.mockResolvedValue([pendingReview]);
  });

  it("approves a pending review and refreshes the queue", async () => {
    mockedGetAdminReviews
      .mockResolvedValueOnce([pendingReview])
      .mockResolvedValueOnce([]);
    mockedModerateReview.mockResolvedValue({
      ...pendingReview,
      moderationStatus: "approved",
      moderationAction: "approved",
      moderatedBy: "507f1f77bcf86cd799439099",
      moderatedAt: "2026-11-21T10:00:00.000Z",
    });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-review-${pendingReview.id}`)).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(`moderate-review-${pendingReview.id}-approved`),
    );
    await waitFor(() =>
      expect(getByText("Review approved.")).toBeTruthy(),
    );
    expect(mockedModerateReview).toHaveBeenCalledWith(
      pendingReview.id,
      "approved",
    );
    expect(mockedGetAdminReviews).toHaveBeenCalledTimes(2);
    expect(
      getByTestId("admin-reviews-filter-pending").props.accessibilityState
        .selected,
    ).toBe(true);
  });

  it("rejects a pending review through the supported moderation action", async () => {
    mockedModerateReview.mockResolvedValue({
      ...pendingReview,
      moderationStatus: "rejected",
      moderationAction: "rejected",
      moderatedBy: "507f1f77bcf86cd799439099",
      moderatedAt: "2026-11-21T10:00:00.000Z",
    });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-review-${pendingReview.id}`)).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(`moderate-review-${pendingReview.id}-rejected`),
    );
    await waitFor(() =>
      expect(getByText("Review rejected.")).toBeTruthy(),
    );
    expect(mockedModerateReview).toHaveBeenCalledWith(
      pendingReview.id,
      "rejected",
    );
  });

  it("refreshes the queue after an API conflict", async () => {
    mockedGetAdminReviews
      .mockResolvedValueOnce([pendingReview])
      .mockResolvedValueOnce([]);
    mockedModerateReview.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "Review is no longer pending." },
      },
    });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-review-${pendingReview.id}`)).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(`moderate-review-${pendingReview.id}-approved`),
    );
    await waitFor(() =>
      expect(
        getByText("This review has already changed. The list has been refreshed."),
      ).toBeTruthy(),
    );
    expect(mockedGetAdminReviews).toHaveBeenCalledTimes(2);
  });

  it("shows loading errors and retries the pending review list", async () => {
    mockedGetAdminReviews
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([]);
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-admin-reviews")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-admin-reviews"));
    await waitFor(() => expect(getByText("No pending reviews")).toBeTruthy());
    expect(mockedGetAdminReviews).toHaveBeenCalledTimes(2);
  });
});
