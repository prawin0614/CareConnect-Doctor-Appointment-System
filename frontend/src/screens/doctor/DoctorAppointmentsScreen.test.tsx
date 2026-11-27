import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { DoctorAppointmentsScreen } from "./DoctorAppointmentsScreen";
import {
  getDoctorAppointments,
  updateDoctorAppointmentStatus,
} from "../../services/appointmentService";
import { getClinicDetails } from "../../services/discoveryService";
import type { AppointmentRecord } from "../../types/appointment";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/appointmentService", () => ({
  getDoctorAppointments: jest.fn(),
  updateDoctorAppointmentStatus: jest.fn(),
}));
jest.mock("../../services/discoveryService", () => ({
  getClinicDetails: jest.fn(),
}));

const mockedGetDoctorAppointments = jest.mocked(getDoctorAppointments);
const mockedUpdateDoctorAppointmentStatus = jest.mocked(
  updateDoctorAppointmentStatus,
);
const mockedGetClinicDetails = jest.mocked(getClinicDetails);

const requestedAppointment: AppointmentRecord = {
  id: "507f1f77bcf86cd799439021",
  patientId: "507f1f77bcf86cd799439031",
  doctorId: "507f1f77bcf86cd799439011",
  clinicId: "507f1f77bcf86cd799439012",
  slotStart: "2026-12-01T03:30:00.000Z",
  slotEnd: "2026-12-01T04:00:00.000Z",
  status: "REQUESTED",
  reason: "Annual checkup",
  consultationType: "in-person",
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

function renderScreen() {
  return render(
    <DoctorAppointmentsScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );
}

describe("doctor appointments", () => {
  beforeEach(() => {
    mockedGetDoctorAppointments.mockReset();
    mockedUpdateDoctorAppointmentStatus.mockReset();
    mockedGetClinicDetails.mockReset();
    mockedGetClinicDetails.mockResolvedValue({
      id: requestedAppointment.clinicId,
      name: "Central Clinic",
      address: "12 Main Street",
      city: "Chennai",
      postalCode: "600001",
      active: true,
    });
    mockedGetDoctorAppointments.mockResolvedValue([requestedAppointment]);
  });

  it("shows incoming appointment data and the backend patient reference", async () => {
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`doctor-appointment-card-${requestedAppointment.id}`),
      ).toBeTruthy(),
    );
    expect(getByText("Patient appointment")).toBeTruthy();
    expect(getByText(requestedAppointment.patientId)).toBeTruthy();
    expect(getByText("Central Clinic")).toBeTruthy();
    expect(getByText("Annual checkup")).toBeTruthy();
    expect(getByText("In-person")).toBeTruthy();
    expect(getByText("Requested")).toBeTruthy();
  });

  it("confirms an incoming request and refreshes the doctor appointment list", async () => {
    const confirmedAppointment: AppointmentRecord = {
      ...requestedAppointment,
      status: "CONFIRMED",
    };
    mockedGetDoctorAppointments
      .mockResolvedValueOnce([requestedAppointment])
      .mockResolvedValueOnce([confirmedAppointment]);
    mockedUpdateDoctorAppointmentStatus.mockResolvedValue(
      confirmedAppointment,
    );
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(
          `doctor-appointment-action-${requestedAppointment.id}-confirmed`,
        ),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(
        `doctor-appointment-action-${requestedAppointment.id}-confirmed`,
      ),
    );

    await waitFor(() => expect(getByText("Appointment confirmed.")).toBeTruthy());
    expect(mockedUpdateDoctorAppointmentStatus).toHaveBeenCalledWith(
      requestedAppointment.id,
      "CONFIRMED",
    );
    expect(mockedGetDoctorAppointments).toHaveBeenCalledTimes(2);
  });

  it("rejects an incoming request using the permitted DECLINED transition", async () => {
    mockedUpdateDoctorAppointmentStatus.mockResolvedValue({
      ...requestedAppointment,
      status: "DECLINED",
    });
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(
          `doctor-appointment-action-${requestedAppointment.id}-declined`,
        ),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(
        `doctor-appointment-action-${requestedAppointment.id}-declined`,
      ),
    );

    await waitFor(() =>
      expect(mockedUpdateDoctorAppointmentStatus).toHaveBeenCalledWith(
        requestedAppointment.id,
        "DECLINED",
      ),
    );
  });

  it("prevents duplicate status updates while the first request is pending", async () => {
    let resolveUpdate: (record: AppointmentRecord) => void = () => {};
    mockedUpdateDoctorAppointmentStatus.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveUpdate = resolve;
        }),
    );
    const { getByTestId, getByText } = await renderScreen();
    const confirmButton = `doctor-appointment-action-${requestedAppointment.id}-confirmed`;

    await waitFor(() => expect(getByTestId(confirmButton)).toBeTruthy());
    await fireEvent.press(getByTestId(confirmButton));
    await waitFor(() =>
      expect(getByTestId(confirmButton).props.accessibilityState.busy).toBe(
        true,
      ),
    );
    await fireEvent.press(getByTestId(confirmButton));
    expect(mockedUpdateDoctorAppointmentStatus).toHaveBeenCalledTimes(1);

    resolveUpdate({ ...requestedAppointment, status: "CONFIRMED" });
    await waitFor(() => expect(getByText("Appointment confirmed.")).toBeTruthy());
  });

  it("marks an in-consultation appointment completed only through its supported transition", async () => {
    const inConsultation: AppointmentRecord = {
      ...requestedAppointment,
      status: "IN_CONSULTATION",
    };
    const completed: AppointmentRecord = {
      ...inConsultation,
      status: "COMPLETED",
    };
    mockedGetDoctorAppointments
      .mockResolvedValueOnce([inConsultation])
      .mockResolvedValueOnce([completed]);
    mockedUpdateDoctorAppointmentStatus.mockResolvedValue(completed);
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("doctor-appointments-filter-all")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("doctor-appointments-filter-all"));
    await waitFor(() =>
      expect(
        getByTestId(`doctor-appointment-card-${inConsultation.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(
        `doctor-appointment-action-${inConsultation.id}-completed`,
      ),
    );

    await waitFor(() =>
      expect(getByText("Appointment marked completed.")).toBeTruthy(),
    );
    expect(mockedUpdateDoctorAppointmentStatus).toHaveBeenCalledWith(
      inConsultation.id,
      "COMPLETED",
    );
    expect(mockedGetDoctorAppointments).toHaveBeenCalledTimes(2);
  });

  it("refreshes after a transition conflict and displays the actual refreshed status", async () => {
    mockedGetDoctorAppointments
      .mockResolvedValueOnce([requestedAppointment])
      .mockResolvedValueOnce([
        { ...requestedAppointment, status: "CONFIRMED" },
      ]);
    mockedUpdateDoctorAppointmentStatus.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "Appointment status transition is not permitted." },
      },
    });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(
          `doctor-appointment-action-${requestedAppointment.id}-confirmed`,
        ),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(
        `doctor-appointment-action-${requestedAppointment.id}-confirmed`,
      ),
    );

    await waitFor(() =>
      expect(
        getByText(
          "This appointment has changed and that action is no longer available. The list has been refreshed.",
        ),
      ).toBeTruthy(),
    );
    expect(mockedGetDoctorAppointments).toHaveBeenCalledTimes(2);
  });

  it("provides an empty state and retries a failed appointment request", async () => {
    mockedGetDoctorAppointments
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([]);
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-doctor-appointments")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-doctor-appointments"));
    await waitFor(() => expect(getByText("No incoming appointments")).toBeTruthy());
    expect(mockedGetDoctorAppointments).toHaveBeenCalledTimes(2);
  });
});
