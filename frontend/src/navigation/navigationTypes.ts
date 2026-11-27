import type { PublicRegistrationRole, UserRole } from "../types/auth";
import type { AdminDoctorApplication } from "../types/admin";
import type { AppointmentRecord } from "../types/appointment";
import type { PublishedDoctorSlot } from "../types/availability";

export type RootStackParamList = {
  Login: { expectedRole?: UserRole } | undefined;
  Register: { role: PublicRegistrationRole };
  PatientDashboard: undefined;
  PatientProfile: undefined;
  PatientSpecialties: undefined;
  PatientClinics: undefined;
  PatientDoctorSearch:
    | {
        specialtyId?: string;
        specialtyName?: string;
        clinicId?: string;
        clinicName?: string;
      }
    | undefined;
  PatientDoctorDetails: { doctorId: string };
  PatientAppointments: undefined;
  PatientNotifications: undefined;
  PatientReviews: undefined;
  PatientAppointmentBooking: {
    doctorId: string;
    slot?: PublishedDoctorSlot;
  };
  PatientAppointmentConfirmation: {
    appointment: AppointmentRecord;
    doctorName: string;
    clinicName: string;
  };
  DoctorDashboard: undefined;
  DoctorProfile: undefined;
  DoctorVerification: undefined;
  DoctorAvailability: undefined;
  DoctorAppointments: undefined;
  AdminDashboard: undefined;
  AdminClinics: undefined;
  AdminDoctors: undefined;
  AdminPatients: undefined;
  AdminPatientDetails: { patientId: string };
  AdminSpecialties: undefined;
  AdminDoctorApplications: undefined;
  AdminDoctorReview: { doctor: AdminDoctorApplication };
  AdminReviews: undefined;
};
