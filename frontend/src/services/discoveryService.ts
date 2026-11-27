import { apiClient } from "../api/client";
import type {
  Clinic,
  ClinicOpeningHours,
  DoctorSearchQuery,
  DoctorSearchResult,
  PublicDoctor,
  Specialty,
} from "../types/discovery";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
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

function isClinicOpeningHours(value: unknown): value is ClinicOpeningHours {
  if (!isRecord(value)) return false;
  return Object.values(value).every(
    (hours) =>
      isRecord(hours) &&
      typeof hours.open === "string" &&
      typeof hours.close === "string",
  );
}

function isSpecialty(value: unknown): value is Specialty {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.description === undefined ||
      typeof value.description === "string") &&
    value.active === true
  );
}

function isClinic(value: unknown): value is Clinic {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.address === "string" &&
    typeof value.city === "string" &&
    typeof value.postalCode === "string" &&
    value.active === true &&
    (value.contactPhone === undefined ||
      typeof value.contactPhone === "string") &&
    (value.contactEmail === undefined ||
      typeof value.contactEmail === "string") &&
    (value.openingHours === undefined ||
      isClinicOpeningHours(value.openingHours))
  );
}

function relationId(value: Record<string, unknown>) {
  if (typeof value.id === "string") return value.id;
  if (typeof value._id === "string") return value._id;
  return null;
}

function normalizeDoctor(value: unknown): PublicDoctor | null {
  if (!isRecord(value)) return null;
  const specialties = Array.isArray(value.specialties)
    ? value.specialties.map((specialty) => {
        if (!isRecord(specialty)) return null;
        const id = relationId(specialty);
        if (!id || typeof specialty.name !== "string") return null;
        return {
          id,
          name: specialty.name,
          ...(typeof specialty.description === "string"
            ? { description: specialty.description }
            : {}),
        };
      })
    : null;
  const clinics = Array.isArray(value.clinics)
    ? value.clinics.map((clinic) => {
        if (!isRecord(clinic)) return null;
        const id = relationId(clinic);
        if (
          !id ||
          typeof clinic.name !== "string" ||
          typeof clinic.address !== "string" ||
          typeof clinic.city !== "string" ||
          typeof clinic.postalCode !== "string"
        ) {
          return null;
        }
        return {
          id,
          name: clinic.name,
          address: clinic.address,
          city: clinic.city,
          postalCode: clinic.postalCode,
        };
      })
    : null;

  if (
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.qualifications !== "string" ||
    typeof value.registrationNumber !== "string" ||
    typeof value.experience !== "number" ||
    typeof value.consultationFee !== "number" ||
    !isStringArray(value.languagesSpoken) ||
    !Array.isArray(value.consultationTypes) ||
    !value.consultationTypes.every(
      (type) => type === "in-person" || type === "telemedicine",
    ) ||
    typeof value.isAvailable !== "boolean" ||
    specialties === null ||
    !specialties.every((specialty) => specialty !== null) ||
    clinics === null ||
    !clinics.every((clinic) => clinic !== null) ||
    !isRecord(value.reviewSummary) ||
    !(
      value.reviewSummary.averageRating === null ||
      typeof value.reviewSummary.averageRating === "number"
    ) ||
    typeof value.reviewSummary.reviewCount !== "number" ||
    (value.bio !== undefined && typeof value.bio !== "string") ||
    (value.photoUrl !== undefined && !isSecurePhotoUrl(value.photoUrl))
  ) {
    return null;
  }

  return {
    id: value.id,
    name: value.name,
    qualifications: value.qualifications,
    registrationNumber: value.registrationNumber,
    experience: value.experience,
    consultationFee: value.consultationFee,
    languagesSpoken: value.languagesSpoken,
    consultationTypes: value.consultationTypes,
    ...(typeof value.bio === "string" ? { bio: value.bio } : {}),
    ...(isSecurePhotoUrl(value.photoUrl) ? { photoUrl: value.photoUrl } : {}),
    isAvailable: value.isAvailable,
    specialties: specialties.filter((specialty) => specialty !== null),
    clinics: clinics.filter((clinic) => clinic !== null),
    reviewSummary: {
      averageRating: value.reviewSummary.averageRating,
      reviewCount: value.reviewSummary.reviewCount,
    },
  };
}

export async function listActiveSpecialties(): Promise<Specialty[]> {
  const { data } = await apiClient.get<unknown>("/specialties");
  if (
    !isRecord(data) ||
    !Array.isArray(data.specialties) ||
    !data.specialties.every(isSpecialty)
  ) {
    throw new Error("The server returned invalid active specialties.");
  }
  return data.specialties;
}

export async function listActiveClinics(): Promise<Clinic[]> {
  const { data } = await apiClient.get<unknown>("/clinics");
  if (
    !isRecord(data) ||
    !Array.isArray(data.clinics) ||
    !data.clinics.every(isClinic)
  ) {
    throw new Error("The server returned invalid active clinics.");
  }
  return data.clinics;
}

export async function getClinicDetails(clinicId: string): Promise<Clinic> {
  const { data } = await apiClient.get<unknown>(
    `/clinics/${encodeURIComponent(clinicId)}`,
  );
  if (!isRecord(data)) {
    throw new Error("The server returned invalid clinic details.");
  }
  const clinic = data.clinic;
  if (!isClinic(clinic)) {
    throw new Error("The server returned invalid clinic details.");
  }
  return clinic;
}

export async function searchDoctors(
  query: DoctorSearchQuery = {},
): Promise<DoctorSearchResult> {
  const params = {
    page: query.page ?? 1,
    limit: query.limit ?? 20,
    ...(query.name?.trim() ? { name: query.name.trim() } : {}),
    ...(query.specialtyId ? { specialtyId: query.specialtyId } : {}),
    ...(query.clinicId ? { clinicId: query.clinicId } : {}),
  };
  const { data } = await apiClient.get<unknown>("/doctors", { params });
  if (
    !isRecord(data) ||
    !Array.isArray(data.doctors) ||
    !data.doctors.every((doctor) => normalizeDoctor(doctor) !== null) ||
    !isRecord(data.pagination) ||
    typeof data.pagination.page !== "number" ||
    typeof data.pagination.limit !== "number" ||
    typeof data.pagination.total !== "number" ||
    typeof data.pagination.totalPages !== "number"
  ) {
    throw new Error("The server returned invalid doctor search results.");
  }
  return {
    doctors: data.doctors.map((doctor) => {
      const normalized = normalizeDoctor(doctor);
      if (!normalized) {
        throw new Error("The server returned an invalid doctor profile.");
      }
      return normalized;
    }),
    pagination: {
      page: data.pagination.page,
      limit: data.pagination.limit,
      total: data.pagination.total,
      totalPages: data.pagination.totalPages,
    },
  };
}

export async function getDoctorDetails(
  doctorId: string,
): Promise<PublicDoctor> {
  const { data } = await apiClient.get<unknown>(
    `/doctors/${encodeURIComponent(doctorId)}`,
  );
  if (!isRecord(data)) {
    throw new Error("The server returned invalid doctor details.");
  }
  const doctor = normalizeDoctor(data.doctor);
  if (!doctor) {
    throw new Error("The server returned invalid doctor details.");
  }
  return doctor;
}
