import type { AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { apiClient } from "../api/client";
import {
  getClinicDetails,
  getDoctorDetails,
  listActiveClinics,
  listActiveSpecialties,
  searchDoctors,
} from "./discoveryService";

const mockedGet = jest.spyOn(apiClient, "get");

const publicDoctor = {
  id: "doctor-1",
  name: "Avery Morgan",
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 12,
  consultationFee: 1500,
  languagesSpoken: ["English"],
  consultationTypes: ["in-person"],
  bio: "Cardiology specialist.",
  photoUrl:
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
  isAvailable: true,
  specialties: [
    { _id: "specialty-1", name: "Cardiology", description: "Heart care" },
  ],
  clinics: [
    {
      _id: "clinic-1",
      name: "Central Clinic",
      address: "12 Main Street",
      city: "Chennai",
      postalCode: "600001",
    },
  ],
  reviewSummary: { averageRating: 4.8, reviewCount: 6 },
};

describe("patient discovery API", () => {
  beforeEach(() => {
    mockedGet.mockReset();
  });

  it("loads active specialties and clinics from their public endpoints", async () => {
    mockedGet
      .mockResolvedValueOnce({
        data: {
          specialties: [
            {
              id: "specialty-1",
              name: "Cardiology",
              description: "Heart care",
              active: true,
            },
          ],
        },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: {
          clinics: [
            {
              id: "clinic-1",
              name: "Central Clinic",
              address: "12 Main Street",
              city: "Chennai",
              postalCode: "600001",
              active: true,
              openingHours: { monday: { open: "09:00", close: "17:00" } },
            },
          ],
        },
      } as AxiosResponse);

    await expect(listActiveSpecialties()).resolves.toEqual([
      {
        id: "specialty-1",
        name: "Cardiology",
        description: "Heart care",
        active: true,
      },
    ]);
    await expect(listActiveClinics()).resolves.toEqual([
      {
        id: "clinic-1",
        name: "Central Clinic",
        address: "12 Main Street",
        city: "Chennai",
        postalCode: "600001",
        active: true,
        openingHours: { monday: { open: "09:00", close: "17:00" } },
      },
    ]);
    expect(mockedGet).toHaveBeenNthCalledWith(1, "/specialties");
    expect(mockedGet).toHaveBeenNthCalledWith(2, "/clinics");
  });

  it("searches only with supported filters and normalizes doctor relations", async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        doctors: [publicDoctor],
        pagination: { page: 2, limit: 10, total: 14, totalPages: 2 },
      },
    } as AxiosResponse);

    const result = await searchDoctors({
      name: "  Avery Morgan  ",
      specialtyId: "specialty-1",
      clinicId: "clinic-1",
      page: 2,
      limit: 10,
    });

    expect(mockedGet).toHaveBeenCalledWith("/doctors", {
      params: {
        page: 2,
        limit: 10,
        name: "Avery Morgan",
        specialtyId: "specialty-1",
        clinicId: "clinic-1",
      },
    });
    expect(result.doctors[0]).toMatchObject({
      id: "doctor-1",
      photoUrl: publicDoctor.photoUrl,
      specialties: [{ id: "specialty-1", name: "Cardiology" }],
      clinics: [{ id: "clinic-1", name: "Central Clinic" }],
    });
    expect(result.pagination).toEqual({
      page: 2,
      limit: 10,
      total: 14,
      totalPages: 2,
    });
  });

  it("loads approved doctor details and reports malformed API responses", async () => {
    mockedGet
      .mockResolvedValueOnce({
        data: { doctor: publicDoctor },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: { doctors: [], pagination: { page: 1, limit: 20 } },
      } as AxiosResponse);

    await expect(getDoctorDetails("doctor/1")).resolves.toMatchObject({
      id: "doctor-1",
      name: "Avery Morgan",
    });
    expect(mockedGet).toHaveBeenNthCalledWith(1, "/doctors/doctor%2F1");
    await expect(searchDoctors()).rejects.toThrow(
      "The server returned invalid doctor search results.",
    );
  });

  it("loads an active clinic name from its public detail endpoint", async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        clinic: {
          id: "clinic-1",
          name: "Central Clinic",
          address: "12 Main Street",
          city: "Chennai",
          postalCode: "600001",
          active: true,
        },
      },
    } as AxiosResponse);

    await expect(getClinicDetails("clinic/1")).resolves.toMatchObject({
      id: "clinic-1",
      name: "Central Clinic",
    });
    expect(mockedGet).toHaveBeenCalledWith("/clinics/clinic%2F1");
  });
});
