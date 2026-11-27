export type DoctorVerificationStatus = "pending" | "approved" | "rejected";
export type ConsultationType = "in-person" | "telemedicine";

export interface DoctorOption {
  id: string;
  name: string;
  active?: boolean;
}

export interface DoctorProfileInput {
  specialtyIds: string[];
  qualifications: string;
  registrationNumber: string;
  experience: number;
  consultationFee: number;
  clinicIds: string[];
  languagesSpoken: string[];
  consultationTypes: ConsultationType[];
  bio?: string;
}

export interface DoctorProfile extends DoctorProfileInput {
  id: string;
  userId: string;
  verificationStatus: DoctorVerificationStatus;
  specialties?: DoctorOption[];
  clinics?: DoctorOption[];
  name?: string;
  email?: string;
  photoUrl?: string;
  isAvailable?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type DoctorProfileUpdateInput = Partial<DoctorProfileInput> & {
  photoUrl?: string;
};
