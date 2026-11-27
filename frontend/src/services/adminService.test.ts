import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { apiClient } from "../api/client";
import {
  createAdminClinic,
  createAdminSpecialty,
  deactivateAdminClinic,
  deactivateAdminSpecialty,
  getAdminClinics,
  getAdminPatientDetails,
  getAdminPatients,
  getAdminSpecialties,
  getAdminDashboard,
  getPendingDoctorApplications,
  updateAdminClinic,
  updateAdminPatientStatus,
  updateAdminSpecialty,
  updateDoctorVerification,
} from "./adminService";

const mockedGet = jest.spyOn(apiClient, "get");
const mockedPost = jest.spyOn(apiClient, "post");
const mockedPatch = jest.spyOn(apiClient, "patch");

const specialty = {
  id: "507f1f77bcf86cd799439020",
  name: "Cardiology",
  description: "Heart and vascular care.",
  active: true,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

const clinic = {
  id: "507f1f77bcf86cd799439030",
  name: "Central Clinic",
  address: "12 Main Street",
  city: "Chennai",
  postalCode: "600001",
  contactPhone: "+91 98765 43210",
  contactEmail: "care@example.com",
  latitude: 13.08,
  longitude: 80.27,
  openingHours: { monday: { open: "09:00", close: "17:00" } },
  active: true,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

const patient = {
  id: "507f1f77bcf86cd799439040",
  name: "Maya Patel",
  email: "maya@example.com",
  role: "patient",
  isActive: true,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

const patientAppointment = {
  id: "507f1f77bcf86cd799439041",
  patientId: patient.id,
  doctorId: "507f1f77bcf86cd799439042",
  clinicId: clinic.id,
  slotStart: "2026-12-01T04:00:00.000Z",
  slotEnd: "2026-12-01T04:30:00.000Z",
  status: "CONFIRMED",
  reason: "Annual checkup",
  consultationType: "in-person",
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

const application = {
  id: "507f1f77bcf86cd799439011",
  userId: "507f1f77bcf86cd799439012",
  specialtyIds: ["507f1f77bcf86cd799439013"],
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 8,
  consultationFee: 1200,
  clinicIds: ["507f1f77bcf86cd799439014"],
  languagesSpoken: ["English"],
  consultationTypes: ["in-person"],
  verificationStatus: "pending",
  bio: "Cardiology specialist.",
  photoUrl:
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
  isAvailable: true,
};

describe("admin dashboard and doctor approval API", () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
    mockedPatch.mockReset();
  });

  it("retrieves actual dashboard statistics and pending applications", async () => {
    const dashboard = {
      totalPatients: 42,
      activeDoctors: 9,
      pendingDoctors: 2,
      appointmentsByStatus: { CONFIRMED: 3, COMPLETED: 5, CANCELLED: 1 },
      cancellationCount: 1,
    };
    mockedGet
      .mockResolvedValueOnce({ data: { dashboard } } as AxiosResponse)
      .mockResolvedValueOnce({
        data: { doctors: [application] },
      } as AxiosResponse);

    await expect(getAdminDashboard()).resolves.toEqual(dashboard);
    await expect(getPendingDoctorApplications()).resolves.toEqual([application]);
    expect(mockedGet).toHaveBeenNthCalledWith(1, "/admin/dashboard");
    expect(mockedGet).toHaveBeenNthCalledWith(2, "/admin/doctors/pending");
  });

  it.each(["approved", "rejected"] as const)(
    "sends the admin's %s decision to the supported endpoint",
    async (verificationStatus) => {
      const updatedApplication = { ...application, verificationStatus };
      mockedPatch.mockResolvedValue({
        data: {
          message: "Doctor verification status updated successfully.",
          doctor: updatedApplication,
        },
      } as AxiosResponse);

      await expect(
        updateDoctorVerification(application.id, verificationStatus),
      ).resolves.toMatchObject({ verificationStatus });
      expect(mockedPatch).toHaveBeenCalledWith(
        `/admin/doctors/${application.id}/verification`,
        { verificationStatus },
      );
    },
  );

  it("treats a failed dashboard request as an error rather than zero statistics", async () => {
    const error = new AxiosError("Request failed");
    error.response = {
      status: 500,
      statusText: "Internal Server Error",
      headers: {},
      config: { headers: {} },
      data: { message: "Unable to retrieve admin dashboard summary." },
    } as AxiosResponse;
    mockedGet.mockRejectedValue(error);

    await expect(getAdminDashboard()).rejects.toBe(error);
  });

  it("lists all specialties, including inactive records", async () => {
    const inactiveSpecialty = { ...specialty, active: false };
    mockedGet.mockResolvedValueOnce({
      data: {
        message: "Specialties retrieved successfully.",
        specialties: [specialty, inactiveSpecialty],
      },
    } as AxiosResponse);

    await expect(getAdminSpecialties()).resolves.toEqual([
      specialty,
      inactiveSpecialty,
    ]);
    expect(mockedGet).toHaveBeenCalledWith("/admin/specialties");
  });

  it("creates a specialty with only the supported fields", async () => {
    mockedPost.mockResolvedValueOnce({
      data: { message: "Specialty created successfully.", specialty },
    } as AxiosResponse);

    await expect(
      createAdminSpecialty({
        name: "  Cardiology  ",
        description: "  Heart and vascular care.  ",
      }),
    ).resolves.toEqual(specialty);
    expect(mockedPost).toHaveBeenCalledWith("/admin/specialties", {
      name: "Cardiology",
      description: "Heart and vascular care.",
    });
  });

  it("updates supported specialty fields", async () => {
    const updatedSpecialty = {
      ...specialty,
      name: "Cardiovascular medicine",
      updatedAt: "2026-11-21T10:00:00.000Z",
    };
    mockedPatch.mockResolvedValueOnce({
      data: { message: "Specialty updated successfully.", specialty: updatedSpecialty },
    } as AxiosResponse);

    await expect(
      updateAdminSpecialty(specialty.id, {
        name: "  Cardiovascular medicine ",
        description: " Heart and vascular care. ",
      }),
    ).resolves.toEqual(updatedSpecialty);
    expect(mockedPatch).toHaveBeenCalledWith(
      `/admin/specialties/${specialty.id}`,
      {
        name: "Cardiovascular medicine",
        description: "Heart and vascular care.",
      },
    );
  });

  it("deactivates instead of hard-deleting a specialty", async () => {
    const inactiveSpecialty = { ...specialty, active: false };
    mockedPatch.mockResolvedValueOnce({
      data: {
        message: "Specialty deactivated successfully.",
        specialty: inactiveSpecialty,
      },
    } as AxiosResponse);

    await expect(deactivateAdminSpecialty(specialty.id)).resolves.toEqual(
      inactiveSpecialty,
    );
    expect(mockedPatch).toHaveBeenCalledWith(
      `/admin/specialties/${specialty.id}/deactivate`,
    );
  });

  it("rejects malformed specialty responses", async () => {
    mockedGet.mockResolvedValueOnce({
      data: { specialties: [{ ...specialty, active: "yes" }] },
    } as AxiosResponse);

    await expect(getAdminSpecialties()).rejects.toThrow(
      "The server returned invalid specialty data.",
    );
  });

  it("lists active and inactive admin clinics", async () => {
    const inactiveClinic = { ...clinic, active: false };
    mockedGet.mockResolvedValueOnce({
      data: { message: "Clinics retrieved successfully.", clinics: [clinic, inactiveClinic] },
    } as AxiosResponse);

    await expect(getAdminClinics()).resolves.toEqual([clinic, inactiveClinic]);
    expect(mockedGet).toHaveBeenCalledWith("/admin/clinics");
  });

  it("creates clinics through the admin-authorized public clinic route", async () => {
    const createResponse = {
      id: clinic.id,
      name: clinic.name,
      address: clinic.address,
      city: clinic.city,
      postalCode: clinic.postalCode,
      contactPhone: clinic.contactPhone,
      contactEmail: clinic.contactEmail,
      latitude: clinic.latitude,
      longitude: clinic.longitude,
      openingHours: clinic.openingHours,
      createdAt: clinic.createdAt,
    };
    mockedPost.mockResolvedValueOnce({
      data: { message: "Clinic created successfully.", clinic: createResponse },
    } as AxiosResponse);

    await expect(
      createAdminClinic({
        name: " Central Clinic ",
        address: " 12 Main Street ",
        city: " Chennai ",
        postalCode: " 600001 ",
        contactPhone: " +91 98765 43210 ",
        contactEmail: " care@example.com ",
        latitude: clinic.latitude,
        longitude: clinic.longitude,
        openingHours: clinic.openingHours,
      }),
    ).resolves.toBeUndefined();
    expect(mockedPost).toHaveBeenCalledWith("/clinics", {
      name: "Central Clinic",
      address: "12 Main Street",
      city: "Chennai",
      postalCode: "600001",
      contactPhone: "+91 98765 43210",
      contactEmail: "care@example.com",
      latitude: clinic.latitude,
      longitude: clinic.longitude,
      openingHours: clinic.openingHours,
    });
  });

  it("updates clinics and deactivates them through supported admin routes", async () => {
    const updatedClinic = {
      ...clinic,
      name: "Central Care Clinic",
      updatedAt: "2026-11-21T10:00:00.000Z",
    };
    const inactiveClinic = { ...updatedClinic, active: false };
    mockedPatch
      .mockResolvedValueOnce({
        data: { message: "Clinic updated successfully.", clinic: updatedClinic },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: { message: "Clinic deactivated successfully.", clinic: inactiveClinic },
      } as AxiosResponse);

    await expect(
      updateAdminClinic(clinic.id, { name: " Central Care Clinic " }),
    ).resolves.toEqual(updatedClinic);
    await expect(deactivateAdminClinic(clinic.id)).resolves.toEqual(inactiveClinic);
    expect(mockedPatch).toHaveBeenNthCalledWith(
      1,
      `/admin/clinics/${clinic.id}`,
      { name: "Central Care Clinic" },
    );
    expect(mockedPatch).toHaveBeenNthCalledWith(
      2,
      `/admin/clinics/${clinic.id}/deactivate`,
    );
  });

  it("searches patients with supported pagination and name/email filters", async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        patients: [patient],
        pagination: { page: 2, limit: 5, total: 6, totalPages: 2 },
      },
    } as AxiosResponse);

    await expect(
      getAdminPatients({ page: 2, limit: 5, search: "  Maya " }),
    ).resolves.toMatchObject({
      patients: [patient],
      pagination: { page: 2, limit: 5, total: 6, totalPages: 2 },
    });
    expect(mockedGet).toHaveBeenCalledWith("/admin/patients", {
      params: { page: 2, limit: 5, search: "Maya" },
    });
  });

  it("loads patient details and appointment history", async () => {
    mockedGet.mockResolvedValueOnce({
      data: { patient, appointments: [patientAppointment] },
    } as AxiosResponse);

    await expect(getAdminPatientDetails(patient.id)).resolves.toEqual({
      patient,
      appointments: [patientAppointment],
    });
    expect(mockedGet).toHaveBeenCalledWith(`/admin/patients/${patient.id}`);
  });

  it("updates patient account status with the required audit reason", async () => {
    const inactivePatient = { ...patient, isActive: false };
    mockedPatch.mockResolvedValueOnce({
      data: {
        message: "Patient account deactivated successfully.",
        patient: inactivePatient,
      },
    } as AxiosResponse);

    await expect(
      updateAdminPatientStatus(patient.id, {
        isActive: false,
        reason: "  Duplicate account review  ",
      }),
    ).resolves.toEqual(inactivePatient);
    expect(mockedPatch).toHaveBeenCalledWith(
      `/admin/patients/${patient.id}/status`,
      { isActive: false, reason: "Duplicate account review" },
    );
  });
});
