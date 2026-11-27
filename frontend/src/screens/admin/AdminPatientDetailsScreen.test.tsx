import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { AdminPatientDetailsScreen } from "./AdminPatientDetailsScreen";
import {
  getAdminPatientDetails,
  updateAdminPatientStatus,
} from "../../services/adminService";
import type {
  AdminPatient,
  AdminPatientDetails,
} from "../../types/admin";
import type { AppointmentRecord } from "../../types/appointment";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/adminService", () => ({
  getAdminPatientDetails: jest.fn(),
  updateAdminPatientStatus: jest.fn(),
}));

const mockedGetPatientDetails = jest.mocked(getAdminPatientDetails);
const mockedUpdatePatientStatus = jest.mocked(updateAdminPatientStatus);

const patient: AdminPatient = {
  id: "patient-1",
  name: "Maya Patel",
  email: "maya@example.com",
  role: "patient",
  isActive: true,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-21T10:00:00.000Z",
};
const appointment: AppointmentRecord = {
  id: "appointment-1",
  patientId: patient.id,
  doctorId: "doctor-1",
  clinicId: "clinic-1",
  slotStart: "2026-12-01T04:00:00.000Z",
  slotEnd: "2026-12-01T04:30:00.000Z",
  status: "CONFIRMED",
  reason: "Annual checkup",
  consultationType: "in-person",
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};
const details: AdminPatientDetails = { patient, appointments: [appointment] };

async function renderScreen() {
  return await render(
    <AdminPatientDetailsScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{ params: { patientId: patient.id } } as never}
    />,
  );
}

describe("admin patient details and account management", () => {
  beforeEach(() => {
    mockedGetPatientDetails.mockReset().mockResolvedValue(details);
    mockedUpdatePatientStatus.mockReset();
  });

  it("shows only safe account data and appointment fields returned by the API", async () => {
    const { getAllByText, getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-patient-appointment-${appointment.id}`)).toBeTruthy(),
    );
    expect(getAllByText("Maya Patel").length).toBeGreaterThan(0);
    expect(getAllByText("maya@example.com").length).toBeGreaterThan(0);
    expect(getByText("Annual checkup")).toBeTruthy();
    expect(getByText("doctor-1")).toBeTruthy();
    expect(getByText("clinic-1")).toBeTruthy();
    expect(getByText("CONFIRMED")).toBeTruthy();
  });

  it("requires a reason and confirms status updates with the backend", async () => {
    const inactivePatient = { ...patient, isActive: false };
    mockedUpdatePatientStatus.mockResolvedValue(inactivePatient);
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("open-patient-status-action")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("open-patient-status-action"));
    await fireEvent.press(getByTestId("confirm-patient-status"));
    expect(
      getByText("Reason must be between 2 and 500 characters."),
    ).toBeTruthy();
    expect(mockedUpdatePatientStatus).not.toHaveBeenCalled();

    await fireEvent.changeText(
      getByTestId("patient-status-reason"),
      "Duplicate account review",
    );
    await fireEvent.press(getByTestId("confirm-patient-status"));

    await waitFor(() =>
      expect(getByText("Patient account deactivated.")).toBeTruthy(),
    );
    expect(mockedUpdatePatientStatus).toHaveBeenCalledWith(patient.id, {
      isActive: false,
      reason: "Duplicate account review",
    });
    expect(getByText("Inactive")).toBeTruthy();
  });

  it("keeps the confirmation open and reports a backend conflict", async () => {
    mockedUpdatePatientStatus.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "Patient account status changed by another admin." },
      },
    });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("open-patient-status-action")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("open-patient-status-action"));
    await fireEvent.changeText(
      getByTestId("patient-status-reason"),
      "Administrative account review",
    );
    await fireEvent.press(getByTestId("confirm-patient-status"));

    await waitFor(() =>
      expect(
        getByText("Patient account status changed by another admin."),
      ).toBeTruthy(),
    );
    expect(getByTestId("patient-status-reason")).toBeTruthy();
  });
});
