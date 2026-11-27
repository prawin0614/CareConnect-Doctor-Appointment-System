import type { ConsultationType } from "./doctor";

export type AppointmentStatus =
  | "REQUESTED"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_CONSULTATION"
  | "COMPLETED"
  | "CANCELLED"
  | "RESCHEDULED"
  | "DECLINED"
  | "NO_SHOW"
  | "PAYMENT_PENDING";

export type DoctorAppointmentStatusUpdate =
  | "CONFIRMED"
  | "DECLINED"
  | "CHECKED_IN"
  | "IN_CONSULTATION"
  | "COMPLETED"
  | "NO_SHOW";

export interface CreateAppointmentInput {
  doctorId: string;
  clinicId: string;
  slotStart: string;
  slotEnd: string;
  reason: string;
  consultationType: ConsultationType;
}

export interface AppointmentRecord {
  id: string;
  patientId: string;
  doctorId: string;
  clinicId: string;
  slotStart: string;
  slotEnd: string;
  status: AppointmentStatus;
  reason: string;
  cancellationReason?: string;
  consultationType: ConsultationType;
  createdAt: string;
  updatedAt: string;
}

export interface RescheduleAppointmentInput {
  slotStart: string;
  slotEnd: string;
}

export interface AppointmentHistoryPage {
  appointments: AppointmentRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
