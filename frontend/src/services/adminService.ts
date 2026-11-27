import { apiClient } from "../api/client";
import type {
  AdminClinic,
  AdminClinicInput,
  AdminClinicOpeningHours,
  AdminDashboardData,
  AdminDoctorApplication,
  AdminPatient,
  AdminPatientDetails,
  AdminPatientPage,
  AdminPatientQuery,
  AdminSpecialty,
  CreateAdminSpecialtyInput,
  UpdateAdminPatientStatusInput,
  UpdateAdminClinicInput,
  UpdateAdminSpecialtyInput,
} from "../types/admin";
import type { AppointmentRecord } from "../types/appointment";
import type { ConsultationType, DoctorVerificationStatus } from "../types/doctor";

const verificationStatuses: DoctorVerificationStatus[] = [
  "pending",
  "approved",
  "rejected",
];
const consultationTypes: ConsultationType[] = ["in-person", "telemedicine"];
const appointmentStatuses = [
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
] as const;
const clinicDays = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isDateTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isClinicOpeningHours(
  value: unknown,
): value is AdminClinicOpeningHours {
  return (
    isRecord(value) &&
    Object.entries(value).every(
      ([day, hours]) =>
        clinicDays.some((supportedDay) => supportedDay === day) &&
        isRecord(hours) &&
        typeof hours.open === "string" &&
        timePattern.test(hours.open) &&
        typeof hours.close === "string" &&
        timePattern.test(hours.close) &&
        hours.open < hours.close,
    )
  );
}

function isClinicFields(value: Record<string, unknown>) {
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.address === "string" &&
    typeof value.city === "string" &&
    typeof value.postalCode === "string" &&
    (value.contactPhone === undefined ||
      typeof value.contactPhone === "string") &&
    (value.contactEmail === undefined ||
      typeof value.contactEmail === "string") &&
    (value.latitude === undefined ||
      (typeof value.latitude === "number" &&
        Number.isFinite(value.latitude))) &&
    (value.longitude === undefined ||
      (typeof value.longitude === "number" &&
        Number.isFinite(value.longitude))) &&
    (value.openingHours === undefined ||
      isClinicOpeningHours(value.openingHours))
  );
}

function isAdminClinic(value: unknown): value is AdminClinic {
  return (
    isRecord(value) &&
    isClinicFields(value) &&
    typeof value.active === "boolean" &&
    isDateTime(value.createdAt) &&
    isDateTime(value.updatedAt)
  );
}

function clinicFromResponse(value: unknown): AdminClinic {
  if (!isRecord(value) || !isAdminClinic(value.clinic)) {
    throw new Error("The server returned an invalid clinic.");
  }
  return value.clinic;
}

function isAdminPatient(value: unknown): value is AdminPatient {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.email === "string" &&
    value.role === "patient" &&
    typeof value.isActive === "boolean" &&
    isDateTime(value.createdAt) &&
    isDateTime(value.updatedAt)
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

function patientPageFromResponse(value: unknown): AdminPatientPage {
  if (
    !isRecord(value) ||
    !Array.isArray(value.patients) ||
    !value.patients.every(isAdminPatient) ||
    !isRecord(value.pagination) ||
    !isNonNegativeInteger(value.pagination.page) ||
    !isNonNegativeInteger(value.pagination.limit) ||
    !isNonNegativeInteger(value.pagination.total) ||
    !isNonNegativeInteger(value.pagination.totalPages)
  ) {
    throw new Error("The server returned invalid patient data.");
  }
  return {
    patients: value.patients,
    pagination: {
      page: value.pagination.page,
      limit: value.pagination.limit,
      total: value.pagination.total,
      totalPages: value.pagination.totalPages,
    },
  };
}

function patientDetailsFromResponse(value: unknown): AdminPatientDetails {
  if (
    !isRecord(value) ||
    !isAdminPatient(value.patient) ||
    !Array.isArray(value.appointments) ||
    !value.appointments.every(isAppointmentRecord)
  ) {
    throw new Error("The server returned invalid patient details.");
  }
  return {
    patient: value.patient,
    appointments: value.appointments,
  };
}

function isAdminSpecialty(value: unknown): value is AdminSpecialty {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.description === undefined ||
      typeof value.description === "string") &&
    typeof value.active === "boolean" &&
    isDateTime(value.createdAt) &&
    isDateTime(value.updatedAt)
  );
}

function specialtyFromResponse(value: unknown): AdminSpecialty {
  if (!isRecord(value) || !isAdminSpecialty(value.specialty)) {
    throw new Error("The server returned an invalid specialty.");
  }
  return value.specialty;
}

function isDashboardData(value: unknown): value is AdminDashboardData {
  if (!isRecord(value) || !isRecord(value.appointmentsByStatus)) return false;
  const appointmentCounts = Object.values(value.appointmentsByStatus);
  return (
    isNonNegativeInteger(value.totalPatients) &&
    isNonNegativeInteger(value.activeDoctors) &&
    isNonNegativeInteger(value.pendingDoctors) &&
    isNonNegativeInteger(value.cancellationCount) &&
    appointmentCounts.every(isNonNegativeInteger)
  );
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isSecurePhotoUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isDoctorApplication(value: unknown): value is AdminDoctorApplication {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.userId === "string" &&
    isStringArray(value.specialtyIds) &&
    typeof value.qualifications === "string" &&
    typeof value.registrationNumber === "string" &&
    typeof value.experience === "number" &&
    typeof value.consultationFee === "number" &&
    isStringArray(value.clinicIds) &&
    isStringArray(value.languagesSpoken) &&
    Array.isArray(value.consultationTypes) &&
    value.consultationTypes.every((type) =>
      consultationTypes.some((supportedType) => type === supportedType),
    ) &&
    verificationStatuses.some((status) => value.verificationStatus === status) &&
    (value.bio === undefined || typeof value.bio === "string") &&
    (value.photoUrl === undefined || isSecurePhotoUrl(value.photoUrl)) &&
    (value.isAvailable === undefined || typeof value.isAvailable === "boolean")
  );
}

function doctorFromResponse(value: unknown): AdminDoctorApplication {
  if (!isRecord(value) || !isDoctorApplication(value.doctor)) {
    throw new Error("The server returned an invalid doctor application.");
  }
  return value.doctor;
}

export async function getAdminDashboard(): Promise<AdminDashboardData> {
  const { data } = await apiClient.get<unknown>("/admin/dashboard");
  if (!isRecord(data) || !isDashboardData(data.dashboard)) {
    throw new Error("The server returned invalid admin dashboard statistics.");
  }
  return data.dashboard;
}

export async function getPendingDoctorApplications(): Promise<
  AdminDoctorApplication[]
> {
  const { data } = await apiClient.get<unknown>("/admin/doctors/pending");
  if (
    !isRecord(data) ||
    !Array.isArray(data.doctors) ||
    !data.doctors.every(isDoctorApplication)
  ) {
    throw new Error("The server returned invalid pending doctor applications.");
  }
  return data.doctors;
}

export async function updateDoctorVerification(
  doctorId: string,
  verificationStatus: Exclude<DoctorVerificationStatus, "pending">,
): Promise<AdminDoctorApplication> {
  const { data } = await apiClient.patch<unknown>(
    `/admin/doctors/${encodeURIComponent(doctorId)}/verification`,
    { verificationStatus },
  );
  const doctor = doctorFromResponse(data);
  if (doctor.verificationStatus !== verificationStatus) {
    throw new Error("The server returned a different verification status.");
  }
  return doctor;
}

export async function getAdminSpecialties(): Promise<AdminSpecialty[]> {
  const { data } = await apiClient.get<unknown>("/admin/specialties");
  if (
    !isRecord(data) ||
    !Array.isArray(data.specialties) ||
    !data.specialties.every(isAdminSpecialty)
  ) {
    throw new Error("The server returned invalid specialty data.");
  }
  return data.specialties;
}

export async function createAdminSpecialty(
  input: CreateAdminSpecialtyInput,
): Promise<AdminSpecialty> {
  const name = input.name.trim();
  const description = input.description?.trim();
  const body = {
    name,
    ...(description ? { description } : {}),
  };
  const { data } = await apiClient.post<unknown>(
    "/admin/specialties",
    body,
  );
  return specialtyFromResponse(data);
}

export async function updateAdminSpecialty(
  specialtyId: string,
  input: UpdateAdminSpecialtyInput,
): Promise<AdminSpecialty> {
  const body = {
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(input.description !== undefined
      ? { description: input.description.trim() }
      : {}),
  };
  if (Object.keys(body).length === 0) {
    throw new Error("At least one specialty field must be provided.");
  }
  const { data } = await apiClient.patch<unknown>(
    `/admin/specialties/${encodeURIComponent(specialtyId)}`,
    body,
  );
  return specialtyFromResponse(data);
}

export async function deactivateAdminSpecialty(
  specialtyId: string,
): Promise<AdminSpecialty> {
  const { data } = await apiClient.patch<unknown>(
    `/admin/specialties/${encodeURIComponent(specialtyId)}/deactivate`,
  );
  const specialty = specialtyFromResponse(data);
  if (specialty.active) {
    throw new Error("The server did not deactivate the specialty.");
  }
  return specialty;
}

export async function getAdminClinics(): Promise<AdminClinic[]> {
  const { data } = await apiClient.get<unknown>("/admin/clinics");
  if (
    !isRecord(data) ||
    !Array.isArray(data.clinics) ||
    !data.clinics.every(isAdminClinic)
  ) {
    throw new Error("The server returned invalid clinic data.");
  }
  return data.clinics;
}

function clinicBody(input: AdminClinicInput | UpdateAdminClinicInput) {
  return {
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(input.address !== undefined ? { address: input.address.trim() } : {}),
    ...(input.city !== undefined ? { city: input.city.trim() } : {}),
    ...(input.postalCode !== undefined
      ? { postalCode: input.postalCode.trim() }
      : {}),
    ...(input.contactPhone?.trim()
      ? { contactPhone: input.contactPhone.trim() }
      : {}),
    ...(input.contactEmail?.trim()
      ? { contactEmail: input.contactEmail.trim() }
      : {}),
    ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
    ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
    ...(input.openingHours !== undefined
      ? { openingHours: input.openingHours }
      : {}),
  };
}

function isClinicCreateResponse(value: unknown): boolean {
  return (
    isRecord(value) &&
    isClinicFields(value) &&
    isDateTime(value.createdAt)
  );
}

export async function createAdminClinic(
  input: AdminClinicInput,
): Promise<void> {
  const { data } = await apiClient.post<unknown>(
    "/clinics",
    clinicBody(input),
  );
  if (!isRecord(data) || !isClinicCreateResponse(data.clinic)) {
    throw new Error("The server returned invalid clinic details.");
  }
}

export async function updateAdminClinic(
  clinicId: string,
  input: UpdateAdminClinicInput,
): Promise<AdminClinic> {
  const body = clinicBody(input);
  if (Object.keys(body).length === 0) {
    throw new Error("At least one clinic field must be provided.");
  }
  const { data } = await apiClient.patch<unknown>(
    `/admin/clinics/${encodeURIComponent(clinicId)}`,
    body,
  );
  return clinicFromResponse(data);
}

export async function deactivateAdminClinic(
  clinicId: string,
): Promise<AdminClinic> {
  const { data } = await apiClient.patch<unknown>(
    `/admin/clinics/${encodeURIComponent(clinicId)}/deactivate`,
  );
  const clinic = clinicFromResponse(data);
  if (clinic.active) {
    throw new Error("The server did not deactivate the clinic.");
  }
  return clinic;
}

export async function getAdminPatients(
  query: AdminPatientQuery = {},
): Promise<AdminPatientPage> {
  const params = {
    page: query.page ?? 1,
    limit: query.limit ?? 20,
    ...(query.search?.trim() ? { search: query.search.trim() } : {}),
  };
  const { data } = await apiClient.get<unknown>("/admin/patients", { params });
  return patientPageFromResponse(data);
}

export async function getAdminPatientDetails(
  patientId: string,
): Promise<AdminPatientDetails> {
  const { data } = await apiClient.get<unknown>(
    `/admin/patients/${encodeURIComponent(patientId)}`,
  );
  return patientDetailsFromResponse(data);
}

export async function updateAdminPatientStatus(
  patientId: string,
  input: UpdateAdminPatientStatusInput,
): Promise<AdminPatient> {
  const { data } = await apiClient.patch<unknown>(
    `/admin/patients/${encodeURIComponent(patientId)}/status`,
    {
      isActive: input.isActive,
      reason: input.reason.trim(),
    },
  );
  if (!isRecord(data) || !isAdminPatient(data.patient)) {
    throw new Error("The server returned an invalid patient account.");
  }
  if (data.patient.isActive !== input.isActive) {
    throw new Error("The server returned a different patient account status.");
  }
  return data.patient;
}
