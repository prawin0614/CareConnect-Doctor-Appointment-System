import { Alert } from "react-native";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import { AdminClinicsScreen } from "./AdminClinicsScreen";
import {
  createAdminClinic,
  deactivateAdminClinic,
  getAdminClinics,
  updateAdminClinic,
} from "../../services/adminService";
import type { AdminClinic } from "../../types/admin";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/adminService", () => ({
  createAdminClinic: jest.fn(),
  deactivateAdminClinic: jest.fn(),
  getAdminClinics: jest.fn(),
  updateAdminClinic: jest.fn(),
}));

const mockedCreateClinic = jest.mocked(createAdminClinic);
const mockedDeactivateClinic = jest.mocked(deactivateAdminClinic);
const mockedGetClinics = jest.mocked(getAdminClinics);
const mockedUpdateClinic = jest.mocked(updateAdminClinic);

const clinic: AdminClinic = {
  id: "clinic-1",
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

async function renderScreen() {
  return await render(
    <AdminClinicsScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );
}

describe("admin clinic management", () => {
  beforeEach(() => {
    mockedCreateClinic.mockReset();
    mockedDeactivateClinic.mockReset();
    mockedGetClinics.mockReset().mockResolvedValue([clinic]);
    mockedUpdateClinic.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("lists actual clinic fields and active status", async () => {
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-clinic-${clinic.id}`)).toBeTruthy(),
    );
    expect(getByText("Central Clinic")).toBeTruthy();
    expect(getByText("12 Main Street")).toBeTruthy();
    expect(getByText("Chennai · 600001")).toBeTruthy();
    expect(getByText("+91 98765 43210")).toBeTruthy();
    expect(getByText("Active")).toBeTruthy();
  });

  it("validates and creates a clinic using supported fields", async () => {
    const createdClinic: AdminClinic = {
      ...clinic,
      id: "clinic-2",
      name: "Harbour Clinic",
      contactPhone: undefined,
      contactEmail: undefined,
      latitude: undefined,
      longitude: undefined,
      openingHours: undefined,
    };
    mockedGetClinics
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([createdClinic]);
    mockedCreateClinic.mockResolvedValue();
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() => expect(getByText("No clinics yet")).toBeTruthy());
    await fireEvent.press(getByTestId("new-admin-clinic"));
    await fireEvent.press(getByTestId("save-admin-clinic"));
    expect(
      getByText("Name must be between 2 and 200 characters."),
    ).toBeTruthy();
    expect(mockedCreateClinic).not.toHaveBeenCalled();

    await fireEvent.changeText(getByTestId("clinic-name"), " Harbour Clinic ");
    await fireEvent.changeText(
      getByTestId("clinic-address"),
      " 22 Marina Road ",
    );
    await fireEvent.changeText(getByTestId("clinic-city"), " Chennai ");
    await fireEvent.changeText(getByTestId("clinic-postal-code"), " 600002 ");
    await fireEvent.changeText(
      getByTestId("clinic-hours-monday-open"),
      "09:00",
    );
    await fireEvent.changeText(
      getByTestId("clinic-hours-monday-close"),
      "17:00",
    );
    await fireEvent.press(getByTestId("save-admin-clinic"));

    await waitFor(() => expect(getByText("Clinic created.")).toBeTruthy());
    expect(mockedCreateClinic).toHaveBeenCalledWith({
      name: "Harbour Clinic",
      address: "22 Marina Road",
      city: "Chennai",
      postalCode: "600002",
      openingHours: { monday: { open: "09:00", close: "17:00" } },
    });
    expect(mockedGetClinics).toHaveBeenCalledTimes(2);
    expect(getByTestId(`admin-clinic-${createdClinic.id}`)).toBeTruthy();
  });

  it("edits a clinic and preserves existing optional fields", async () => {
    const updatedClinic: AdminClinic = {
      ...clinic,
      name: "Central Care Clinic",
      updatedAt: "2026-11-21T10:00:00.000Z",
    };
    mockedGetClinics
      .mockResolvedValueOnce([clinic])
      .mockResolvedValueOnce([updatedClinic]);
    mockedUpdateClinic.mockResolvedValue(updatedClinic);
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`edit-admin-clinic-${clinic.id}`)).toBeTruthy(),
    );
    await fireEvent.press(getByTestId(`edit-admin-clinic-${clinic.id}`));
    await fireEvent.changeText(
      getByTestId("clinic-name"),
      "Central Care Clinic",
    );
    await fireEvent.press(getByTestId("save-admin-clinic"));

    await waitFor(() => expect(getByText("Clinic updated.")).toBeTruthy());
    expect(mockedUpdateClinic).toHaveBeenCalledWith(
      clinic.id,
      expect.objectContaining({
        name: "Central Care Clinic",
        contactPhone: clinic.contactPhone,
        contactEmail: clinic.contactEmail,
        latitude: clinic.latitude,
        longitude: clinic.longitude,
        openingHours: clinic.openingHours,
      }),
    );
    expect(mockedGetClinics).toHaveBeenCalledTimes(2);
  });

  it("confirms clinic deactivation and refreshes the list", async () => {
    const inactiveClinic = { ...clinic, active: false };
    mockedGetClinics
      .mockResolvedValueOnce([clinic])
      .mockResolvedValueOnce([inactiveClinic]);
    mockedDeactivateClinic.mockResolvedValue(inactiveClinic);
    const alertSpy = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_title, _message, buttons) => {
        buttons?.find((button) => button.text === "Deactivate")?.onPress?.();
      });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`deactivate-admin-clinic-${clinic.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(getByTestId(`deactivate-admin-clinic-${clinic.id}`));
    expect(alertSpy).toHaveBeenCalledWith(
      "Deactivate clinic?",
      expect.stringContaining("Existing history will be preserved."),
      expect.any(Array),
    );

    await waitFor(() =>
      expect(getByText("Clinic deactivated.")).toBeTruthy(),
    );
    expect(mockedDeactivateClinic).toHaveBeenCalledWith(clinic.id);
    expect(mockedGetClinics).toHaveBeenCalledTimes(2);
    expect(getByText("Inactive")).toBeTruthy();
  });

  it("retries after clinic list loading fails", async () => {
    mockedGetClinics
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([clinic]);
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-admin-clinics")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-admin-clinics"));
    await waitFor(() =>
      expect(getByTestId(`admin-clinic-${clinic.id}`)).toBeTruthy(),
    );
    expect(mockedGetClinics).toHaveBeenCalledTimes(2);
  });
});
