import { apiClient } from "../api/client";
import type {
  NotificationHistoryPage,
  NotificationReminderType,
  PatientNotification,
} from "../types/notification";

const PAGE_LIMIT = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isDateTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isReminderType(value: unknown): value is NotificationReminderType {
  return value === "24h" || value === "1h";
}

function isPatientNotification(
  value: unknown,
): value is PatientNotification {
  return (
    isRecord(value) &&
    typeof value._id === "string" &&
    typeof value.appointmentId === "string" &&
    isReminderType(value.reminderType) &&
    isDateTime(value.scheduledFor) &&
    isDateTime(value.deliveredAt) &&
    isDateTime(value.createdAt)
  );
}

function historyPageFromResponse(value: unknown): NotificationHistoryPage {
  if (
    !isRecord(value) ||
    !Array.isArray(value.notifications) ||
    !value.notifications.every(isPatientNotification) ||
    !isRecord(value.pagination) ||
    typeof value.pagination.page !== "number" ||
    !Number.isInteger(value.pagination.page) ||
    typeof value.pagination.limit !== "number" ||
    !Number.isInteger(value.pagination.limit) ||
    typeof value.pagination.total !== "number" ||
    !Number.isInteger(value.pagination.total) ||
    typeof value.pagination.totalPages !== "number" ||
    !Number.isInteger(value.pagination.totalPages)
  ) {
    throw new Error("The server returned invalid notification history.");
  }
  return {
    notifications: value.notifications,
    pagination: {
      page: value.pagination.page,
      limit: value.pagination.limit,
      total: value.pagination.total,
      totalPages: value.pagination.totalPages,
    },
  };
}

async function getNotificationHistoryPage(
  page: number,
): Promise<NotificationHistoryPage> {
  const { data } = await apiClient.get<unknown>("/notifications", {
    params: { page, limit: PAGE_LIMIT },
  });
  return historyPageFromResponse(data);
}

export async function getPatientNotifications(): Promise<
  PatientNotification[]
> {
  const firstPage = await getNotificationHistoryPage(1);
  const notifications = [...firstPage.notifications];
  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const nextPage = await getNotificationHistoryPage(page);
    notifications.push(...nextPage.notifications);
  }
  return notifications;
}
