import { Alert } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PatientAppointmentsScreen } from "./PatientAppointmentsScreen";
import {
  cancelPatientAppointment,
  getPatientAppointments,
  reschedulePatientAppointment,
} from "../../services/appointmentService";
import { getPublishedDoctorSlots } from "../../services/availabilityService";
import {
  getClinicDetails,
  getDoctorDetails,
} from "../../services/discoveryService";
import type { AppointmentRecord } from "../../types/appointment";
import type { PublicDoctor } from "../../types/discovery";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/appointmentService", () => ({
  cancelPatientAppointment: jest.fn(),
  getPatientAppointments: jest.fn(),
  reschedulePatientAppointment: jest.fn(),
}));
jest.mock("../../services/availabilityService", () => ({
  getPublishedDoctorSlots: jest.fn(),
}));
jest.mock("../../services/discoveryService", () => ({
  getClinicDetails: jest.fn(),
  getDoctorDetails: jest.fn(),
}));

const mockedCancelPatientAppointment = jest.mocked(cancelPatientAppointment);
const mockedGetPatientAppointments = jest.mocked(getPatientAppointments);
const mockedReschedulePatientAppointment = jest.mocked(
  reschedulePatientAppointment,
);
const mockedGetPublishedDoctorSlots = jest.mocked(getPublishedDoctorSlots);
const mockedGetClinicDetails = jest.mocked(getClinicDetails);
const mockedGetDoctorDetails = jest.mocked(getDoctorDetails);

const doctor: PublicDoctor = {
  id: "507f1f77bcf86cd799439011",
  name: "Avery Morgan",
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 12,
  consultationFee: 1500,
  languagesSpoken: ["English"],
  consultationTypes: ["in-person"],
  bio: "Cardiology specialist.",
  isAvailable: true,
  specialties: [{ id: "507f1f77bcf86cd799439014", name: "Cardiology" }],
  clinics: [],
  reviewSummary: { averageRating: null, reviewCount: 0 },
};

const upcomingAppointment: AppointmentRecord = {
  id: "507f1f77bcf86cd799439021",
  patientId: "507f1f77bcf86cd799439031",
  doctorId: doctor.id,
  clinicId: "507f1f77bcf86cd799439012",
  slotStart: "2026-12-01T03:30:00.000Z",
  slotEnd: "2026-12-01T04:00:00.000Z",
  status: "REQUESTED",
  reason: "Annual checkup",
  consultationType: "in-person",
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

const completedAppointment: AppointmentRecord = {
  ...upcomingAppointment,
  id: "507f1f77bcf86cd799439022",
  slotStart: "2026-10-01T03:30:00.000Z",
  slotEnd: "2026-10-01T04:00:00.000Z",
  status: "COMPLETED",
};

const cancelledAppointment: AppointmentRecord = {
  ...upcomingAppointment,
  id: "507f1f77bcf86cd799439023",
  slotStart: "2026-09-01T03:30:00.000Z",
  slotEnd: "2026-09-01T04:00:00.000Z",
  status: "CANCELLED",
  cancellationReason: "Patient request",
};

function renderScreen() {
  return render(
    <PatientAppointmentsScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );
}

describe("patient appointments", () => {
  beforeEach(() => {
    mockedCancelPatientAppointment.mockReset();
    mockedGetPatientAppointments.mockReset();
    mockedReschedulePatientAppointment.mockReset();
    mockedGetPublishedDoctorSlots.mockReset();
    mockedGetClinicDetails.mockReset();
    mockedGetDoctorDetails.mockReset();
    mockedGetDoctorDetails.mockResolvedValue(doctor);
    mockedGetClinicDetails.mockResolvedValue({
      id: upcomingAppointment.clinicId,
      name: "Central Clinic",
      address: "12 Main Street",
      city: "Chennai",
      postalCode: "600001",
      active: true,
    });
    mockedGetPatientAppointments.mockResolvedValue([upcomingAppointment]);
  });

  it("shows API-backed appointment details and category filters", async () => {
    mockedGetPatientAppointments.mockResolvedValue([
      upcomingAppointment,
      completedAppointment,
      cancelledAppointment,
    ]);
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`appointment-card-${upcomingAppointment.id}`)).toBeTruthy(),
    );
    expect(getByText("Avery Morgan")).toBeTruthy();
    expect(getByText("Central Clinic")).toBeTruthy();
    expect(getByText("Requested")).toBeTruthy();
    expect(getByText("Annual checkup")).toBeTruthy();
    expect(getByText("In-person")).toBeTruthy();
    expect(
      queryByTestId(`appointment-card-${completedAppointment.id}`),
    ).toBeNull();

    await fireEvent.press(getByTestId("appointments-filter-completed"));
    expect(
      getByTestId(`appointment-card-${completedAppointment.id}`),
    ).toBeTruthy();
    await fireEvent.press(getByTestId("appointments-filter-cancelled"));
    expect(
      getByTestId(`appointment-card-${cancelledAppointment.id}`),
    ).toBeTruthy();
    expect(getByText("Patient request")).toBeTruthy();
  });

  it("navigates from appointment history to patient reviews", async () => {
    const navigate = jest.fn();
    const { getByTestId } = await render(
      <PatientAppointmentsScreen
        navigation={{ goBack: jest.fn(), navigate } as never}
        route={{} as never}
      />,
    );

    await waitFor(() =>
      expect(
        getByTestId(`appointment-card-${upcomingAppointment.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("patient-reviews-link"));
    expect(navigate).toHaveBeenCalledWith("PatientReviews");
  });

  it("requires cancellation confirmation and refreshes the patient history", async () => {
    mockedGetPatientAppointments
      .mockResolvedValueOnce([upcomingAppointment])
      .mockResolvedValueOnce([cancelledAppointment]);
    mockedCancelPatientAppointment.mockResolvedValue(cancelledAppointment);
    const alertSpy = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_title, _message, buttons) => {
        buttons
          ?.find((button) => button.text === "Cancel appointment")
          ?.onPress?.();
      });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`cancel-appointment-${upcomingAppointment.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(`cancel-appointment-${upcomingAppointment.id}`),
    );
    expect(alertSpy).toHaveBeenCalledWith(
      "Cancel appointment?",
      expect.any(String),
      expect.any(Array),
    );
    await waitFor(() => expect(getByText("Appointment cancelled.")).toBeTruthy());
    expect(mockedCancelPatientAppointment).toHaveBeenCalledWith(
      upcomingAppointment.id,
    );
    expect(mockedGetPatientAppointments).toHaveBeenCalledTimes(2);
  });

  it("reschedules through a published slot and refreshes appointment history", async () => {
    const rescheduledAppointment: AppointmentRecord = {
      ...upcomingAppointment,
      slotStart: "2026-12-02T05:30:00.000Z",
      slotEnd: "2026-12-02T06:00:00.000Z",
    };
    mockedGetPatientAppointments
      .mockResolvedValueOnce([upcomingAppointment])
      .mockResolvedValueOnce([rescheduledAppointment]);
    mockedGetPublishedDoctorSlots.mockResolvedValue([
      { date: "2026-12-01", startTime: "09:00", endTime: "09:30" },
      { date: "2026-12-02", startTime: "11:00", endTime: "11:30" },
    ]);
    mockedReschedulePatientAppointment.mockResolvedValue(
      rescheduledAppointment,
    );
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`reschedule-appointment-${upcomingAppointment.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(`reschedule-appointment-${upcomingAppointment.id}`),
    );
    await waitFor(() =>
      expect(getByTestId("reschedule-slot-2026-12-02-11:00")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("reschedule-slot-2026-12-02-11:00"));
    await fireEvent.press(
      getByTestId(`confirm-reschedule-${upcomingAppointment.id}`),
    );

    await waitFor(() =>
      expect(getByText("Appointment rescheduled.")).toBeTruthy(),
    );
    expect(mockedReschedulePatientAppointment).toHaveBeenCalledWith(
      upcomingAppointment.id,
      {
        slotStart: "2026-12-02T11:00:00+05:30",
        slotEnd: "2026-12-02T11:30:00+05:30",
      },
    );
    expect(mockedGetPatientAppointments).toHaveBeenCalledTimes(2);
  });

  it("reports reschedule conflicts and refreshes published slots", async () => {
    mockedGetPublishedDoctorSlots.mockResolvedValue([
      { date: "2026-12-02", startTime: "11:00", endTime: "11:30" },
    ]);
    mockedReschedulePatientAppointment.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "Requested appointment slot is already booked." },
      },
    });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`reschedule-appointment-${upcomingAppointment.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(`reschedule-appointment-${upcomingAppointment.id}`),
    );
    await waitFor(() =>
      expect(getByTestId("reschedule-slot-2026-12-02-11:00")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("reschedule-slot-2026-12-02-11:00"));
    await fireEvent.press(
      getByTestId(`confirm-reschedule-${upcomingAppointment.id}`),
    );

    await waitFor(() =>
      expect(
        getByText(
          "That appointment time is no longer available. Choose another published time.",
        ),
      ).toBeTruthy(),
    );
    await waitFor(() =>
      expect(mockedGetPublishedDoctorSlots).toHaveBeenCalledTimes(2),
    );
  });

  it("prevents duplicate reschedule submissions while the request is pending", async () => {
    let resolveReschedule: (record: AppointmentRecord) => void = () => {};
    mockedGetPublishedDoctorSlots.mockResolvedValue([
      { date: "2026-12-02", startTime: "11:00", endTime: "11:30" },
    ]);
    mockedReschedulePatientAppointment.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveReschedule = resolve;
        }),
    );
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`reschedule-appointment-${upcomingAppointment.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(`reschedule-appointment-${upcomingAppointment.id}`),
    );
    await waitFor(() =>
      expect(getByTestId("reschedule-slot-2026-12-02-11:00")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("reschedule-slot-2026-12-02-11:00"));
    await fireEvent.press(
      getByTestId(`confirm-reschedule-${upcomingAppointment.id}`),
    );
    await waitFor(() =>
      expect(
        getByTestId(`confirm-reschedule-${upcomingAppointment.id}`).props
          .accessibilityState.busy,
      ).toBe(true),
    );
    await fireEvent.press(
      getByTestId(`confirm-reschedule-${upcomingAppointment.id}`),
    );
    expect(mockedReschedulePatientAppointment).toHaveBeenCalledTimes(1);

    resolveReschedule(upcomingAppointment);
    await waitFor(() =>
      expect(getByText("Appointment rescheduled.")).toBeTruthy(),
    );
  });

  it("shows appointment history errors and retries the backend request", async () => {
    mockedGetPatientAppointments
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([upcomingAppointment]);
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-appointments")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-appointments"));
    await waitFor(() =>
      expect(
        getByTestId(`appointment-card-${upcomingAppointment.id}`),
      ).toBeTruthy(),
    );
    expect(mockedGetPatientAppointments).toHaveBeenCalledTimes(2);
  });
});
