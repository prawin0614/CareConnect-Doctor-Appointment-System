import axios from "axios";
import { apiClient } from "../api/client";
import type {
  ConsultationType,
  DoctorOption,
  DoctorProfile,
  DoctorProfileInput,
  DoctorProfileUpdateInput,
  DoctorVerificationStatus,
} from "../types/doctor";

const verificationStatuses: DoctorVerificationStatus[] = [
  "pending",
  "approved",
  "rejected",
];
const consultationTypes: ConsultationType[] = ["in-person", "telemedicine"];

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

function isDoctorOption(value: unknown): value is DoctorOption {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.active === undefined || typeof value.active === "boolean")
  );
}

function profileOptions(value: unknown): DoctorOption[] | null | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) return null;
  const options = value.map((option): DoctorOption | null => {
    if (!isRecord(option) || typeof option.name !== "string") return null;
    const id =
      typeof option.id === "string"
        ? option.id
        : typeof option._id === "string"
          ? option._id
          : null;
    return id
      ? {
          id,
          name: option.name,
          ...(typeof option.active === "boolean"
            ? { active: option.active }
            : {}),
        }
      : null;
  });
  return options.every((option) => option !== null)
    ? options.filter((option): option is DoctorOption => option !== null)
    : null;
}

function isDoctorProfile(value: unknown): value is DoctorProfile {
  if (!isRecord(value)) return false;
  const specialties = profileOptions(value.specialties);
  const clinics = profileOptions(value.clinics);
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
    verificationStatuses.some(
      (status) => value.verificationStatus === status,
    ) &&
    (value.bio === undefined || typeof value.bio === "string") &&
    (value.photoUrl === undefined || isSecurePhotoUrl(value.photoUrl)) &&
    specialties !== null &&
    clinics !== null
  );
}

function doctorFromResponse(value: unknown): DoctorProfile {
  if (!isRecord(value) || !isDoctorProfile(value.doctor)) {
    throw new Error("The server returned an invalid doctor profile.");
  }
  const specialties = profileOptions(value.doctor.specialties);
  const clinics = profileOptions(value.doctor.clinics);
  return {
    ...value.doctor,
    ...(specialties ? { specialties } : {}),
    ...(clinics ? { clinics } : {}),
  };
}

function optionsFromResponse(
  value: unknown,
  field: "specialties" | "clinics",
): DoctorOption[] {
  if (!isRecord(value)) {
    throw new Error(`The server returned invalid ${field}.`);
  }
  const options = value[field];
  if (!Array.isArray(options) || !options.every(isDoctorOption)) {
    throw new Error(`The server returned invalid ${field}.`);
  }
  return options;
}

export async function listActiveSpecialties(): Promise<DoctorOption[]> {
  const { data } = await apiClient.get<unknown>("/specialties");
  return optionsFromResponse(data, "specialties");
}

export async function listActiveClinics(): Promise<DoctorOption[]> {
  const { data } = await apiClient.get<unknown>("/clinics");
  return optionsFromResponse(data, "clinics");
}

export async function getDoctorProfile(): Promise<DoctorProfile | null> {
  try {
    const { data } = await apiClient.get<unknown>("/doctors/profile");
    return doctorFromResponse(data);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function createDoctorProfile(
  profile: DoctorProfileInput,
): Promise<DoctorProfile> {
  const { data } = await apiClient.post<unknown>("/doctors/profile", profile);
  return doctorFromResponse(data);
}

export async function updateDoctorProfile(
  changes: DoctorProfileUpdateInput,
): Promise<DoctorProfile> {
  const { data } = await apiClient.patch<unknown>("/doctors/profile", changes);
  return doctorFromResponse(data);
}
