import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PatientAppointmentBookingScreen } from "./PatientAppointmentBookingScreen";
import { PatientAppointmentConfirmationScreen } from "./PatientAppointmentConfirmationScreen";
import { createAppointment } from "../../services/appointmentService";
import { getPublishedDoctorSlots } from "../../services/availabilityService";
import { getDoctorDetails } from "../../services/discoveryService";
import type { PublishedDoctorSlot } from "../../types/availability";
import type { PublicDoctor } from "../../types/discovery";
import type { AppointmentRecord } from "../../types/appointment";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/appointmentService", () => ({
  createAppointment: jest.fn(),
}));
jest.mock("../../services/availabilityService", () => ({
  getPublishedDoctorSlots: jest.fn(),
}));
jest.mock("../../services/discoveryService", () => ({
  getDoctorDetails: jest.fn(),
}));

const mockedCreateAppointment = jest.mocked(createAppointment);
const mockedGetPublishedDoctorSlots = jest.mocked(getPublishedDoctorSlots);
const mockedGetDoctorDetails = jest.mocked(getDoctorDetails);

const doctor: PublicDoctor = {
  id: "doctor-1",
  name: "Avery Morgan",
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 12,
  consultationFee: 1500,
  languagesSpoken: ["English"],
  consultationTypes: ["in-person", "telemedicine"],
  bio: "Cardiology specialist.",
  isAvailable: true,
  specialties: [{ id: "specialty-1", name: "Cardiology" }],
  clinics: [
    {
      id: "clinic-1",
      name: "Central Clinic",
      address: "12 Main Street",
      city: "Chennai",
      postalCode: "600001",
    },
  ],
  reviewSummary: { averageRating: 4.8, reviewCount: 6 },
};

const slot: PublishedDoctorSlot = {
  date: "2026-12-01",
  startTime: "09:00",
  endTime: "09:30",
};

const appointment: AppointmentRecord = {
  id: "appointment-1",
  patientId: "patient-1",
  doctorId: doctor.id,
  clinicId: "clinic-1",
  slotStart: "2026-12-01T09:00:00+05:30",
  slotEnd: "2026-12-01T09:30:00+05:30",
  status: "REQUESTED",
  reason: "Annual checkup",
  consultationType: "in-person",
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

function renderBooking(navigation = { goBack: jest.fn(), replace: jest.fn() }) {
  return render(
    <PatientAppointmentBookingScreen
      navigation={navigation as never}
      route={{
        params: { doctorId: doctor.id, slot },
      } as never}
    />,
  );
}

describe("patient appointment booking", () => {
  beforeEach(() => {
    mockedCreateAppointment.mockReset();
    mockedGetPublishedDoctorSlots.mockReset();
    mockedGetDoctorDetails.mockReset();
    mockedGetDoctorDetails.mockResolvedValue(doctor);
    mockedGetPublishedDoctorSlots.mockResolvedValue([slot]);
  });

  it("submits supported details and displays the actual booking confirmation", async () => {
    const navigation = { goBack: jest.fn(), replace: jest.fn() };
    mockedCreateAppointment.mockResolvedValue(appointment);
    const { getByTestId, getByText } = await renderBooking(navigation);

    await waitFor(() => expect(getByTestId("submit-appointment")).toBeTruthy());
    await fireEvent.changeText(
      getByTestId("appointment-reason"),
      "Annual checkup",
    );
    await fireEvent.press(getByTestId("submit-appointment"));

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        "PatientAppointmentConfirmation",
        {
          appointment,
          doctorName: doctor.name,
          clinicName: doctor.clinics[0].name,
        },
      ),
    );
    expect(mockedCreateAppointment).toHaveBeenCalledWith({
      doctorId: doctor.id,
      clinicId: "clinic-1",
      slotStart: "2026-12-01T09:00:00+05:30",
      slotEnd: "2026-12-01T09:30:00+05:30",
      reason: "Annual checkup",
      consultationType: "in-person",
    });

    const confirmationNavigation = {
      popToTop: jest.fn(),
      navigate: jest.fn(),
    };
    const {
      getByTestId: getConfirmationTestId,
      getByText: getConfirmationText,
    } = await render(
        <PatientAppointmentConfirmationScreen
          navigation={confirmationNavigation as never}
          route={{ params: {
            appointment,
            doctorName: doctor.name,
            clinicName: doctor.clinics[0].name,
          } } as never}
        />,
      );
    expect(getConfirmationTestId("confirmed-appointment-id").props.children).toBe(
      appointment.id,
    );
    expect(getConfirmationText("Appointment requested")).toBeTruthy();
    expect(getConfirmationText("Avery Morgan")).toBeTruthy();
    expect(getConfirmationText("Central Clinic")).toBeTruthy();
    expect(getConfirmationText("Annual checkup")).toBeTruthy();
    await fireEvent.press(
      getConfirmationTestId("appointment-confirmation-appointments"),
    );
    expect(confirmationNavigation.navigate).toHaveBeenCalledWith(
      "PatientAppointments",
    );
  });

  it("marks a slot unavailable after the booking API reports a slot conflict", async () => {
    mockedCreateAppointment.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "Requested appointment slot is already booked." },
      },
    });
    const { getByTestId, getByText } = await renderBooking();

    await waitFor(() => expect(getByTestId("submit-appointment")).toBeTruthy());
    await fireEvent.changeText(
      getByTestId("appointment-reason"),
      "Annual checkup",
    );
    await fireEvent.press(getByTestId("submit-appointment"));

    await waitFor(() =>
      expect(
        getByText(
          "This time was just booked or is no longer available. Select another time.",
        ),
      ).toBeTruthy(),
    );
    expect(getByText("Unavailable")).toBeTruthy();
    expect(getByTestId("submit-appointment").props.accessibilityState.disabled).toBe(
      true,
    );
  });

  it("prevents another submission while the first booking is pending", async () => {
    const navigation = { goBack: jest.fn(), replace: jest.fn() };
    let resolveBooking: (record: AppointmentRecord) => void = () => {};
    mockedCreateAppointment.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBooking = resolve;
        }),
    );
    const { getByTestId } = await renderBooking(navigation);

    await waitFor(() => expect(getByTestId("submit-appointment")).toBeTruthy());
    await fireEvent.changeText(
      getByTestId("appointment-reason"),
      "Annual checkup",
    );
    await fireEvent.press(getByTestId("submit-appointment"));
    await waitFor(() =>
      expect(
        getByTestId("submit-appointment").props.accessibilityState.busy,
      ).toBe(true),
    );
    await fireEvent.press(getByTestId("submit-appointment"));
    expect(mockedCreateAppointment).toHaveBeenCalledTimes(1);

    resolveBooking(appointment);
    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith(
        "PatientAppointmentConfirmation",
        expect.objectContaining({ appointment }),
      ),
    );
  });

  it("offers a retry when no published slots are available", async () => {
    mockedGetPublishedDoctorSlots
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([slot]);
    const { getByTestId, getByText } = await renderBooking();

    await waitFor(() => expect(getByText("No published times")).toBeTruthy());
    await fireEvent.press(getByTestId("refresh-empty-slots"));

    await waitFor(() =>
      expect(getByTestId("booking-slot-2026-12-01-09:00")).toBeTruthy(),
    );
    expect(mockedGetPublishedDoctorSlots).toHaveBeenCalledTimes(2);
  });

  it("shows a slot-loading error and retries the published slots request", async () => {
    mockedGetPublishedDoctorSlots
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([slot]);
    const { getByTestId, getByText } = await renderBooking();

    await waitFor(() =>
      expect(getByTestId("retry-booking-slots")).toBeTruthy(),
    );
    expect(getByText("Service unavailable")).toBeTruthy();
    await fireEvent.press(getByTestId("retry-booking-slots"));

    await waitFor(() =>
      expect(getByTestId("booking-slot-2026-12-01-09:00")).toBeTruthy(),
    );
    expect(mockedGetPublishedDoctorSlots).toHaveBeenCalledTimes(2);
  });
});
