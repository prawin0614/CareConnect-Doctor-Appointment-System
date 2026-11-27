import { apiClient } from "../api/client";
import type {
  AppointmentHistoryPage,
  AppointmentRecord,
  AppointmentStatus,
  CreateAppointmentInput,
  DoctorAppointmentStatusUpdate,
  RescheduleAppointmentInput,
} from "../types/appointment";
import type { ConsultationType } from "../types/doctor";

const appointmentStatuses: AppointmentStatus[] = [
  "REQUESTED",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
  "CANCELLED",
  "RESCHEDULED",
  "DECLINED",
  "NO_SHOW",
  "PAYMENT_PENDING",
];
const consultationTypes: ConsultationType[] = ["in-person", "telemedicine"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isDateTime(value: unknown): value is string {
  return (
    typeof value === "string" &&
    !Number.isNaN(Date.parse(value))
  );
}

function isAppointmentRecord(value: unknown): value is AppointmentRecord {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.patientId === "string" &&
    typeof value.doctorId === "string" &&
    typeof value.clinicId === "string" &&
    isDateTime(value.slotStart) &&
    isDateTime(value.slotEnd) &&
    appointmentStatuses.some((status) => value.status === status) &&
    typeof value.reason === "string" &&
    (value.cancellationReason === undefined ||
      typeof value.cancellationReason === "string") &&
    consultationTypes.some((type) => value.consultationType === type) &&
    isDateTime(value.createdAt) &&
    isDateTime(value.updatedAt)
  );
}

export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<AppointmentRecord> {
  const { data } = await apiClient.post<unknown>("/appointments", input);
  if (!isRecord(data) || !isAppointmentRecord(data.appointment)) {
    throw new Error("The server returned invalid appointment details.");
  }
  return data.appointment;
}

function historyPageFromResponse(value: unknown): AppointmentHistoryPage {
  if (
    !isRecord(value) ||
    !Array.isArray(value.appointments) ||
    !value.appointments.every(isAppointmentRecord) ||
    !isRecord(value.pagination) ||
    typeof value.pagination.page !== "number" ||
    typeof value.pagination.limit !== "number" ||
    typeof value.pagination.total !== "number" ||
    typeof value.pagination.totalPages !== "number"
  ) {
    throw new Error("The server returned invalid appointment history.");
  }
  return {
    appointments: value.appointments,
    pagination: {
      page: value.pagination.page,
      limit: value.pagination.limit,
      total: value.pagination.total,
      totalPages: value.pagination.totalPages,
    },
  };
}

async function getAppointmentHistoryPage(
  page: number,
  limit: number,
): Promise<AppointmentHistoryPage> {
  const { data } = await apiClient.get<unknown>("/appointments", {
    params: { page, limit },
  });
  return historyPageFromResponse(data);
}

async function getAppointmentsForCurrentUser(): Promise<AppointmentRecord[]> {
  const limit = 100;
  const firstPage = await getAppointmentHistoryPage(1, limit);
  const appointments = [...firstPage.appointments];
  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const nextPage = await getAppointmentHistoryPage(page, limit);
    appointments.push(...nextPage.appointments);
  }
  return appointments;
}

export function getPatientAppointments(): Promise<AppointmentRecord[]> {
  return getAppointmentsForCurrentUser();
}

export function getDoctorAppointments(): Promise<AppointmentRecord[]> {
  return getAppointmentsForCurrentUser();
}

export async function cancelPatientAppointment(
  appointmentId: string,
): Promise<AppointmentRecord> {
  const { data } = await apiClient.patch<unknown>(
    `/appointments/${encodeURIComponent(appointmentId)}/cancel`,
    {},
  );
  if (!isRecord(data) || !isAppointmentRecord(data.appointment)) {
    throw new Error("The server returned invalid appointment details.");
  }
  return data.appointment;
}

export async function updateDoctorAppointmentStatus(
  appointmentId: string,
  status: DoctorAppointmentStatusUpdate,
): Promise<AppointmentRecord> {
  const { data } = await apiClient.patch<unknown>(
    `/appointments/${encodeURIComponent(appointmentId)}/status`,
    { status },
  );
  if (!isRecord(data) || !isAppointmentRecord(data.appointment)) {
    throw new Error("The server returned invalid appointment details.");
  }
  return data.appointment;
}

export async function reschedulePatientAppointment(
  appointmentId: string,
  input: RescheduleAppointmentInput,
): Promise<AppointmentRecord> {
  const { data } = await apiClient.patch<unknown>(
    `/appointments/${encodeURIComponent(appointmentId)}/reschedule`,
    input,
  );
  if (!isRecord(data) || !isAppointmentRecord(data.appointment)) {
    throw new Error("The server returned invalid appointment details.");
  }
  return data.appointment;
}
