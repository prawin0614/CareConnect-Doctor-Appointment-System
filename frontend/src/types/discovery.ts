export interface Specialty {
  id: string;
  name: string;
  active: boolean;
  description?: string;
}

export interface ClinicOpeningHours {
  [day: string]: {
    open: string;
    close: string;
  };
}

export interface Clinic {
  id: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
  active: boolean;
  contactPhone?: string;
  contactEmail?: string;
  openingHours?: ClinicOpeningHours;
}

export interface DoctorSpecialty {
  id: string;
  name: string;
  description?: string;
}

export interface DoctorClinic {
  id: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
}

export interface PublicDoctor {
  id: string;
  name: string;
  qualifications: string;
  registrationNumber: string;
  experience: number;
  consultationFee: number;
  languagesSpoken: string[];
  consultationTypes: ("in-person" | "telemedicine")[];
  bio?: string;
  photoUrl?: string;
  isAvailable: boolean;
  specialties: DoctorSpecialty[];
  clinics: DoctorClinic[];
  reviewSummary: {
    averageRating: number | null;
    reviewCount: number;
  };
}

export interface DoctorSearchQuery {
  page?: number;
  limit?: number;
  name?: string;
  specialtyId?: string;
  clinicId?: string;
}

export interface DoctorSearchResult {
  doctors: PublicDoctor[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
