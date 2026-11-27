export type NotificationReminderType = "24h" | "1h";

export interface PatientNotification {
  _id: string;
  appointmentId: string;
  reminderType: NotificationReminderType;
  scheduledFor: string;
  deliveredAt: string;
  createdAt: string;
}

export interface NotificationHistoryPage {
  notifications: PatientNotification[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
