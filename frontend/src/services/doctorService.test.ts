import { AxiosError, type AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { apiClient } from "../api/client";
import type { DoctorProfileInput } from "../types/doctor";
import {
  createDoctorProfile,
  getDoctorProfile,
  listActiveClinics,
  listActiveSpecialties,
  updateDoctorProfile,
} from "./doctorService";

const mockedGet = jest.spyOn(apiClient, "get");
const mockedPost = jest.spyOn(apiClient, "post");
const mockedPatch = jest.spyOn(apiClient, "patch");

const profile = {
  id: "507f1f77bcf86cd799439014",
  userId: "507f1f77bcf86cd799439013",
  specialtyIds: ["507f1f77bcf86cd799439011"],
  specialties: [{ _id: "507f1f77bcf86cd799439011", name: "Cardiology" }],
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123456",
  experience: 12,
  consultationFee: 1500,
  clinicIds: ["507f1f77bcf86cd799439012"],
  clinics: [{ _id: "507f1f77bcf86cd799439012", name: "Central Clinic" }],
  languagesSpoken: ["English"],
  consultationTypes: ["in-person"],
  verificationStatus: "pending",
  bio: "Cardiology specialist.",
  photoUrl:
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
  isAvailable: true,
};

describe("doctor profile API", () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
    mockedPatch.mockReset();
  });

  it("loads the current profile and active selection options from supported endpoints", async () => {
    mockedGet
      .mockResolvedValueOnce({
        data: { message: "Doctor profile retrieved successfully.", doctor: profile },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: {
          specialties: [
            { id: "507f1f77bcf86cd799439011", name: "Cardiology", active: true },
          ],
        },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: {
          clinics: [
            { id: "507f1f77bcf86cd799439012", name: "Central Clinic", active: true },
          ],
        },
      } as AxiosResponse);

    const currentProfile = await getDoctorProfile();
    const specialties = await listActiveSpecialties();
    const clinics = await listActiveClinics();

    expect(currentProfile?.verificationStatus).toBe("pending");
    expect(currentProfile?.specialties).toEqual([
      { id: "507f1f77bcf86cd799439011", name: "Cardiology" },
    ]);
    expect(specialties).toEqual([
      { id: "507f1f77bcf86cd799439011", name: "Cardiology", active: true },
    ]);
    expect(clinics).toEqual([
      { id: "507f1f77bcf86cd799439012", name: "Central Clinic", active: true },
    ]);
    expect(mockedGet).toHaveBeenNthCalledWith(1, "/doctors/profile");
    expect(mockedGet).toHaveBeenNthCalledWith(2, "/specialties");
    expect(mockedGet).toHaveBeenNthCalledWith(3, "/clinics");
  });

  it("treats only the profile endpoint's 404 as no profile", async () => {
    const notFound = new AxiosError("Request failed");
    notFound.response = {
      status: 404,
      statusText: "Not Found",
      headers: {},
      config: { headers: {} },
      data: { message: "Doctor profile not found." },
    } as AxiosResponse;
    mockedGet.mockRejectedValue(notFound);

    await expect(getDoctorProfile()).resolves.toBeNull();
    expect(mockedGet).toHaveBeenCalledWith("/doctors/profile");
  });

  it("creates and updates profiles using the supported profile endpoints", async () => {
    const input: DoctorProfileInput = {
      specialtyIds: ["507f1f77bcf86cd799439011"],
      qualifications: "MD Cardiology",
      registrationNumber: "MED-123456",
      experience: 12,
      consultationFee: 1500,
      clinicIds: ["507f1f77bcf86cd799439012"],
      languagesSpoken: ["English"],
      consultationTypes: ["in-person"],
      bio: "Cardiology specialist.",
    };
    mockedPost.mockResolvedValue({
      data: { message: "Doctor profile created successfully.", doctor: profile },
    } as AxiosResponse);
    mockedPatch.mockResolvedValue({
      data: {
        message: "Doctor profile updated successfully.",
        doctor: { ...profile, qualifications: "MD, DM Cardiology" },
      },
    } as AxiosResponse);

    await expect(createDoctorProfile(input)).resolves.toMatchObject({
      verificationStatus: "pending",
    });
    await expect(
      updateDoctorProfile({ photoUrl: profile.photoUrl }),
    ).resolves.toMatchObject({ photoUrl: profile.photoUrl });
    expect(mockedPost).toHaveBeenCalledWith("/doctors/profile", input);
    expect(mockedPatch).toHaveBeenCalledWith("/doctors/profile", {
      photoUrl: profile.photoUrl,
    });
  });
});
