import { apiClient } from "../api/client";
import type {
  AvailabilityBreak,
  AvailabilityStatus,
  DoctorAvailability,
  DoctorAvailabilityInput,
  PublishedDoctorSlot,
} from "../types/availability";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function isTime(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
  );
}

function isAvailabilityStatus(
  value: unknown,
): value is AvailabilityStatus {
  return value === "draft" || value === "published";
}

function dateKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
      ? value
      : null;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? null
    : parsed.toISOString().slice(0, 10);
}

function isAvailabilityBreak(value: unknown): value is AvailabilityBreak {
  return (
    isRecord(value) &&
    isTime(value.startTime) &&
    isTime(value.endTime)
  );
}

function normalizeAvailability(value: unknown): DoctorAvailability | null {
  if (!isRecord(value)) return null;
  const normalizedDate = dateKey(value.date);
  if (
    typeof value.id !== "string" ||
    typeof value.doctorId !== "string" ||
    !normalizedDate ||
    !isTime(value.startTime) ||
    !isTime(value.endTime) ||
    typeof value.slotDuration !== "number" ||
    !Array.isArray(value.breaks) ||
    !value.breaks.every(isAvailabilityBreak) ||
    !isAvailabilityStatus(value.status) ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  ) {
    return null;
  }
  return {
    id: value.id,
    doctorId: value.doctorId,
    date: normalizedDate,
    startTime: value.startTime,
    endTime: value.endTime,
    slotDuration: value.slotDuration,
    breaks: value.breaks,
    status: value.status,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function availabilityFromResponse(value: unknown): DoctorAvailability {
  if (!isRecord(value)) {
    throw new Error("The server returned an invalid availability response.");
  }
  const availability = normalizeAvailability(value.availability);
  if (!availability) {
    throw new Error("The server returned invalid availability details.");
  }
  return availability;
}

export async function getDoctorAvailabilities(): Promise<
  DoctorAvailability[]
> {
  const { data } = await apiClient.get<unknown>("/doctors/availability");
  if (
    !isRecord(data) ||
    !Array.isArray(data.availabilities) ||
    !data.availabilities.every(
      (availability) => normalizeAvailability(availability) !== null,
    )
  ) {
    throw new Error("The server returned invalid doctor availability.");
  }
  return data.availabilities.map((availability) => {
    const normalized = normalizeAvailability(availability);
    if (!normalized) {
      throw new Error("The server returned invalid availability details.");
    }
    return normalized;
  });
}

export async function createDoctorAvailability(
  input: DoctorAvailabilityInput,
): Promise<DoctorAvailability> {
  const { data } = await apiClient.post<unknown>(
    "/doctors/availability",
    input,
  );
  return availabilityFromResponse(data);
}

export async function updateDoctorAvailability(
  availabilityId: string,
  input: DoctorAvailabilityInput,
): Promise<DoctorAvailability> {
  const { data } = await apiClient.patch<unknown>(
    `/doctors/availability/${encodeURIComponent(availabilityId)}`,
    input,
  );
  return availabilityFromResponse(data);
}

export async function deleteDoctorAvailability(
  availabilityId: string,
): Promise<void> {
  await apiClient.delete(
    `/doctors/availability/${encodeURIComponent(availabilityId)}`,
  );
}

function normalizePublishedSlot(value: unknown): PublishedDoctorSlot | null {
  if (!isRecord(value)) return null;
  const date = dateKey(value.date);
  if (!date || !isTime(value.startTime) || !isTime(value.endTime)) {
    return null;
  }
  return { date, startTime: value.startTime, endTime: value.endTime };
}

export async function getPublishedDoctorSlots(
  doctorId: string,
): Promise<PublishedDoctorSlot[]> {
  const { data } = await apiClient.get<unknown>(
    `/doctors/${encodeURIComponent(doctorId)}/slots`,
  );
  if (
    !isRecord(data) ||
    typeof data.doctorId !== "string" ||
    !Array.isArray(data.slots) ||
    !data.slots.every((slot) => normalizePublishedSlot(slot) !== null)
  ) {
    throw new Error("The server returned invalid doctor slots.");
  }
  return data.slots.map((slot) => {
    const normalized = normalizePublishedSlot(slot);
    if (!normalized) {
      throw new Error("The server returned an invalid doctor slot.");
    }
    return normalized;
  });
}
