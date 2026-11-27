import type { AxiosResponse } from "axios";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { apiClient } from "../api/client";
import {
  cancelPatientAppointment,
  createAppointment,
  getDoctorAppointments,
  getPatientAppointments,
  reschedulePatientAppointment,
  updateDoctorAppointmentStatus,
} from "./appointmentService";
import type {
  AppointmentRecord,
  CreateAppointmentInput,
} from "../types/appointment";

const mockedGet = jest.spyOn(apiClient, "get");
const mockedPost = jest.spyOn(apiClient, "post");
const mockedPatch = jest.spyOn(apiClient, "patch");

const input: CreateAppointmentInput = {
  doctorId: "doctor-1",
  clinicId: "clinic-1",
  slotStart: "2026-12-01T09:00:00+05:30",
  slotEnd: "2026-12-01T09:30:00+05:30",
  reason: "Annual checkup",
  consultationType: "in-person",
};

const appointment: AppointmentRecord = {
  id: "appointment-1",
  patientId: "patient-1",
  doctorId: input.doctorId,
  clinicId: input.clinicId,
  slotStart: input.slotStart,
  slotEnd: input.slotEnd,
  status: "REQUESTED",
  reason: input.reason,
  consultationType: input.consultationType,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

describe("appointment API", () => {
  beforeEach(() => {
    mockedGet.mockReset();
    mockedPost.mockReset();
    mockedPatch.mockReset();
  });

  it("creates an appointment with the supported request fields", async () => {
    mockedPost.mockResolvedValueOnce({
      data: { message: "Appointment created.", appointment },
    } as AxiosResponse);

    await expect(createAppointment(input)).resolves.toEqual(appointment);
    expect(mockedPost).toHaveBeenCalledWith("/appointments", input);
    expect(mockedPost.mock.calls[0][1]).not.toHaveProperty("patientId");
  });

  it("rejects malformed appointment responses", async () => {
    mockedPost.mockResolvedValueOnce({
      data: { appointment: { ...appointment, status: "UNKNOWN" } },
    } as AxiosResponse);

    await expect(createAppointment(input)).rejects.toThrow(
      "The server returned invalid appointment details.",
    );
  });

  it("loads every page of patient-owned history without relationship filters", async () => {
    const completedAppointment = {
      ...appointment,
      id: "appointment-2",
      status: "COMPLETED",
    };
    mockedGet
      .mockResolvedValueOnce({
        data: {
          appointments: [appointment],
          pagination: { page: 1, limit: 100, total: 2, totalPages: 2 },
        },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: {
          appointments: [completedAppointment],
          pagination: { page: 2, limit: 100, total: 2, totalPages: 2 },
        },
      } as AxiosResponse);

    await expect(getPatientAppointments()).resolves.toEqual([
      appointment,
      completedAppointment,
    ]);
    expect(mockedGet).toHaveBeenNthCalledWith(1, "/appointments", {
      params: { page: 1, limit: 100 },
    });
    expect(mockedGet).toHaveBeenNthCalledWith(2, "/appointments", {
      params: { page: 2, limit: 100 },
    });
  });

  it("cancels and reschedules through the patient appointment endpoints", async () => {
    const cancelled = { ...appointment, status: "CANCELLED" };
    const rescheduled = {
      ...appointment,
      slotStart: "2026-12-03T10:00:00+05:30",
      slotEnd: "2026-12-03T10:30:00+05:30",
    };
    mockedPatch
      .mockResolvedValueOnce({
        data: { message: "Appointment cancelled.", appointment: cancelled },
      } as AxiosResponse)
      .mockResolvedValueOnce({
        data: { message: "Appointment rescheduled.", appointment: rescheduled },
      } as AxiosResponse);

    await expect(cancelPatientAppointment(appointment.id)).resolves.toEqual(
      cancelled,
    );
    await expect(
      reschedulePatientAppointment(appointment.id, {
        slotStart: rescheduled.slotStart,
        slotEnd: rescheduled.slotEnd,
      }),
    ).resolves.toEqual(rescheduled);
    expect(mockedPatch).toHaveBeenNthCalledWith(
      1,
      `/appointments/${appointment.id}/cancel`,
      {},
    );
    expect(mockedPatch).toHaveBeenNthCalledWith(
      2,
      `/appointments/${appointment.id}/reschedule`,
      {
        slotStart: rescheduled.slotStart,
        slotEnd: rescheduled.slotEnd,
      },
    );
  });

  it("uses the doctor-owned history and supported status-update endpoint", async () => {
    mockedGet.mockResolvedValueOnce({
      data: {
        appointments: [appointment],
        pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
      },
    } as AxiosResponse);
    mockedPatch.mockResolvedValueOnce({
      data: {
        message: "Appointment status updated.",
        appointment: { ...appointment, status: "CONFIRMED" },
      },
    } as AxiosResponse);

    await expect(getDoctorAppointments()).resolves.toEqual([appointment]);
    await expect(
      updateDoctorAppointmentStatus(appointment.id, "CONFIRMED"),
    ).resolves.toMatchObject({ status: "CONFIRMED" });
    expect(mockedGet).toHaveBeenCalledWith("/appointments", {
      params: { page: 1, limit: 100 },
    });
    expect(mockedPatch).toHaveBeenCalledWith(
      `/appointments/${appointment.id}/status`,
      { status: "CONFIRMED" },
    );
  });
});
