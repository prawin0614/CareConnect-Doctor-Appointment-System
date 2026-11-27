import type { ConsultationType, DoctorVerificationStatus } from "./doctor";
import type { AppointmentRecord } from "./appointment";

export interface AdminDashboardData {
  totalPatients: number;
  activeDoctors: number;
  pendingDoctors: number;
  appointmentsByStatus: Record<string, number>;
  cancellationCount: number;
}

export interface AdminDoctorApplication {
  id: string;
  userId: string;
  specialtyIds: string[];
  qualifications: string;
  registrationNumber: string;
  experience: number;
  consultationFee: number;
  clinicIds: string[];
  languagesSpoken: string[];
  consultationTypes: ConsultationType[];
  verificationStatus: DoctorVerificationStatus;
  bio?: string;
  photoUrl?: string;
  isAvailable?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminSpecialty {
  id: string;
  name: string;
  description?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAdminSpecialtyInput {
  name: string;
  description?: string;
}

export interface UpdateAdminSpecialtyInput {
  name?: string;
  description?: string;
}

export type AdminClinicDay =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export interface AdminClinicOpeningHours {
  [day: string]: {
    open: string;
    close: string;
  };
}

export interface AdminClinic {
  id: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
  contactPhone?: string;
  contactEmail?: string;
  latitude?: number;
  longitude?: number;
  openingHours?: AdminClinicOpeningHours;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminClinicInput {
  name: string;
  address: string;
  city: string;
  postalCode: string;
  contactPhone?: string;
  contactEmail?: string;
  latitude?: number;
  longitude?: number;
  openingHours?: AdminClinicOpeningHours;
}

export type UpdateAdminClinicInput = Partial<AdminClinicInput>;

export interface AdminPatient {
  id: string;
  name: string;
  email: string;
  role: "patient";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPatientQuery {
  page?: number;
  limit?: number;
  search?: string;
}

export interface AdminPatientPage {
  patients: AdminPatient[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminPatientDetails {
  patient: AdminPatient;
  appointments: AppointmentRecord[];
}

export interface UpdateAdminPatientStatusInput {
  isActive: boolean;
  reason: string;
}
