import type { AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { apiClient } from "../api/client";
import {
  createPatientReview,
  getAdminReviews,
  getMyReviews,
  moderateReview,
} from "./reviewService";

const mockedGet = jest.spyOn(apiClient, "get");
const mockedPost = jest.spyOn(apiClient, "post");
const mockedPatch = jest.spyOn(apiClient, "patch");

const review = {
  id: "507f1f77bcf86cd799439041",
  appointmentId: "507f1f77bcf86cd799439021",
  doctorId: "507f1f77bcf86cd799439011",
  rating: 5,
  comment: "Clear and thoughtful care.",
  moderationStatus: "pending" as const,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

describe("review API", () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
    mockedPatch.mockReset();
  });

  it("submits only supported patient review fields", async () => {
    mockedPost.mockResolvedValueOnce({
      data: { message: "Review submitted.", review },
    } as AxiosResponse);

    await expect(
      createPatientReview({
        appointmentId: review.appointmentId,
        rating: 5,
        comment: review.comment,
      }),
    ).resolves.toEqual(review);
    expect(mockedPost).toHaveBeenCalledWith("/reviews", {
      appointmentId: review.appointmentId,
      rating: 5,
      comment: review.comment,
    });
  });

  it("loads the current patient's reviews and validates moderation fields", async () => {
    mockedGet.mockResolvedValueOnce({
      data: { reviews: [review] },
    } as AxiosResponse);

    await expect(getMyReviews()).resolves.toEqual([review]);
    expect(mockedGet).toHaveBeenCalledWith("/reviews/mine");
  });

  it("loads filtered and all admin reviews from the supported endpoints", async () => {
    mockedGet
      .mockResolvedValueOnce({
        data: { reviews: [review] },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: { reviews: [review] },
      } as AxiosResponse);

    await expect(getAdminReviews("pending")).resolves.toEqual([review]);
    await expect(getAdminReviews()).resolves.toEqual([review]);
    expect(mockedGet).toHaveBeenNthCalledWith(1, "/admin/reviews", {
      params: { moderationStatus: "pending" },
    });
    expect(mockedGet).toHaveBeenNthCalledWith(2, "/admin/reviews");
  });

  it("moderates a review with only the pending decision field", async () => {
    const approved = {
      ...review,
      moderationStatus: "approved" as const,
      moderationAction: "approved" as const,
      moderatedBy: "507f1f77bcf86cd799439099",
      moderatedAt: "2026-11-21T10:00:00.000Z",
    };
    mockedPatch.mockResolvedValueOnce({
      data: { message: "Review moderated.", review: approved },
    } as AxiosResponse);

    await expect(
      moderateReview(review.id, "approved"),
    ).resolves.toEqual(approved);
    expect(mockedPatch).toHaveBeenCalledWith(
      `/admin/reviews/${review.id}/moderation`,
      { moderationStatus: "approved" },
    );
  });

  it("rejects malformed review responses", async () => {
    mockedGet.mockResolvedValueOnce({
      data: { reviews: [{ ...review, rating: 7 }] },
    } as AxiosResponse);

    await expect(getMyReviews()).rejects.toThrow(
      "The server returned invalid patient reviews.",
    );
  });
});
