import type { AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { apiClient } from "../api/client";
import {
  createDoctorAvailability,
  deleteDoctorAvailability,
  getDoctorAvailabilities,
  getPublishedDoctorSlots,
  updateDoctorAvailability,
} from "./availabilityService";
import type { DoctorAvailabilityInput } from "../types/availability";

const mockedGet = jest.spyOn(apiClient, "get");
const mockedPost = jest.spyOn(apiClient, "post");
const mockedPatch = jest.spyOn(apiClient, "patch");
const mockedDelete = jest.spyOn(apiClient, "delete");

const availability = {
  id: "availability-1",
  doctorId: "doctor-1",
  date: "2026-12-01T00:00:00.000Z",
  startTime: "09:00",
  endTime: "17:00",
  slotDuration: 30,
  breaks: [{ startTime: "12:00", endTime: "13:00" }],
  status: "draft",
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

const input: DoctorAvailabilityInput = {
  date: "2026-12-01",
  startTime: "09:00",
  endTime: "17:00",
  slotDuration: 30,
  breaks: [{ startTime: "12:00", endTime: "13:00" }],
  status: "published",
};

describe("availability API", () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
    mockedPatch.mockReset();
    mockedDelete.mockReset();
  });

  it("loads the doctor's schedules and normalizes backend date values", async () => {
    mockedGet.mockResolvedValueOnce({
      data: { availabilities: [availability] },
    } as AxiosResponse);

    await expect(getDoctorAvailabilities()).resolves.toEqual([
      { ...availability, date: "2026-12-01" },
    ]);
    expect(mockedGet).toHaveBeenCalledWith("/doctors/availability");
  });

  it("creates, updates, and deletes through the doctor-only availability routes", async () => {
    mockedPost.mockResolvedValueOnce({
      data: {
        message: "Doctor availability created successfully.",
        availability: { ...availability, status: "published" },
      },
    } as AxiosResponse);
    mockedPatch.mockResolvedValueOnce({
      data: {
        message: "Doctor availability updated successfully.",
        availability: { ...availability, status: "published" },
      },
    } as AxiosResponse);
    mockedDelete.mockResolvedValueOnce({ status: 204 } as AxiosResponse);

    await expect(createDoctorAvailability(input)).resolves.toMatchObject({
      status: "published",
    });
    await expect(
      updateDoctorAvailability("availability-1", input),
    ).resolves.toMatchObject({ status: "published" });
    await expect(deleteDoctorAvailability("availability-1")).resolves.toBeUndefined();

    expect(mockedPost).toHaveBeenCalledWith("/doctors/availability", input);
    expect(mockedPatch).toHaveBeenCalledWith(
      "/doctors/availability/availability-1",
      input,
    );
    expect(mockedDelete).toHaveBeenCalledWith(
      "/doctors/availability/availability-1",
    );
  });

  it("loads published slots and rejects unsupported response shapes", async () => {
    mockedGet
      .mockResolvedValueOnce({
        data: {
          doctorId: "doctor-1",
          slots: [
            {
              date: "2026-12-01",
              startTime: "09:00",
              endTime: "09:30",
            },
          ],
        },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: { availabilities: [{ ...availability, status: "cancelled" }] },
      } as AxiosResponse);

    await expect(getPublishedDoctorSlots("doctor-1")).resolves.toEqual([
      {
        date: "2026-12-01",
        startTime: "09:00",
        endTime: "09:30",
      },
    ]);
    expect(mockedGet).toHaveBeenNthCalledWith(
      1,
      "/doctors/doctor-1/slots",
    );
    await expect(getDoctorAvailabilities()).rejects.toThrow(
      "The server returned invalid doctor availability.",
    );
  });
});
