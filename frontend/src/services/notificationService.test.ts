import type { AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { apiClient } from "../api/client";
import { getPatientNotifications } from "./notificationService";

const mockedGet = jest.spyOn(apiClient, "get");

const notification = {
  _id: "507f1f77bcf86cd799439041",
  appointmentId: "507f1f77bcf86cd799439021",
  reminderType: "24h" as const,
  scheduledFor: "2026-11-26T04:30:00.000Z",
  deliveredAt: "2026-11-26T04:30:10.000Z",
  createdAt: "2026-11-25T10:00:00.000Z",
};

describe("patient notification API", () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it("loads every page from the authenticated patient notification endpoint", async () => {
    const secondNotification = {
      ...notification,
      _id: "507f1f77bcf86cd799439042",
      appointmentId: "507f1f77bcf86cd799439022",
      reminderType: "1h" as const,
    };
    mockedGet
      .mockResolvedValueOnce({
        data: {
          notifications: [notification],
          pagination: { page: 1, limit: 100, total: 2, totalPages: 2 },
        },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: {
          notifications: [secondNotification],
          pagination: { page: 2, limit: 100, total: 2, totalPages: 2 },
        },
      } as AxiosResponse);

    await expect(getPatientNotifications()).resolves.toEqual([
      notification,
      secondNotification,
    ]);
    expect(mockedGet).toHaveBeenNthCalledWith(1, "/notifications", {
      params: { page: 1, limit: 100 },
    });
    expect(mockedGet).toHaveBeenNthCalledWith(2, "/notifications", {
      params: { page: 2, limit: 100 },
    });
  });

  it("returns an empty list when there are no delivered notifications", async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        notifications: [],
        pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
      },
    } as AxiosResponse);

    await expect(getPatientNotifications()).resolves.toEqual([]);
    expect(mockedGet).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed notification data instead of inventing display fields", async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        notifications: [{ ...notification, reminderType: "weekly" }],
        pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
      },
    } as AxiosResponse);

    await expect(getPatientNotifications()).rejects.toThrow(
      "The server returned invalid notification history.",
    );
  });
});
