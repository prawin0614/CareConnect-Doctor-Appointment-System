export type AvailabilityStatus = "draft" | "published";

export interface AvailabilityBreak {
  startTime: string;
  endTime: string;
}

export interface DoctorAvailability {
  id: string;
  doctorId: string;
  date: string;
  startTime: string;
  endTime: string;
  slotDuration: number;
  breaks: AvailabilityBreak[];
  status: AvailabilityStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DoctorAvailabilityInput {
  date: string;
  startTime: string;
  endTime: string;
  slotDuration: number;
  breaks: AvailabilityBreak[];
  status: AvailabilityStatus;
}

export interface PublishedDoctorSlot {
  date: string;
  startTime: string;
  endTime: string;
}
