import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { AdminPatientsScreen } from "./AdminPatientsScreen";
import { getAdminPatients } from "../../services/adminService";
import type { AdminPatient, AdminPatientPage } from "../../types/admin";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("@react-navigation/native", () => ({
  useFocusEffect: (callback: () => void) => {
    const react = jest.requireActual<typeof import("react")>("react");
    react.useEffect(callback, [callback]);
  },
}));
jest.mock("../../services/adminService", () => ({
  getAdminPatients: jest.fn(),
}));

const mockedGetPatients = jest.mocked(getAdminPatients);
const patient: AdminPatient = {
  id: "patient-1",
  name: "Maya Patel",
  email: "maya@example.com",
  role: "patient",
  isActive: true,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};
const page: AdminPatientPage = {
  patients: [patient],
  pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
};

async function renderScreen() {
  const navigate = jest.fn();
  const view = await render(
    <AdminPatientsScreen
      navigation={{ goBack: jest.fn(), navigate } as never}
      route={{} as never}
    />,
  );
  return { ...view, navigate };
}

describe("admin patient directory", () => {
  beforeEach(() => {
    mockedGetPatients.mockReset().mockResolvedValue(page);
  });

  it("lists patient account details and opens the detail screen", async () => {
    const { getByTestId, getByText, navigate } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-patient-${patient.id}`)).toBeTruthy(),
    );
    expect(getByText("Maya Patel")).toBeTruthy();
    expect(getByText("maya@example.com")).toBeTruthy();
    expect(getByText("Active")).toBeTruthy();
    await fireEvent.press(getByTestId(`admin-patient-${patient.id}`));
    expect(navigate).toHaveBeenCalledWith("AdminPatientDetails", {
      patientId: patient.id,
    });
  });

  it("searches the supported name/email field and uses pagination", async () => {
    const searchPage: AdminPatientPage = {
      ...page,
      pagination: { page: 1, limit: 20, total: 21, totalPages: 2 },
    };
    const secondPage: AdminPatientPage = {
      ...page,
      pagination: { page: 2, limit: 20, total: 21, totalPages: 2 },
    };
    mockedGetPatients
      .mockResolvedValueOnce(page)
      .mockResolvedValueOnce(searchPage)
      .mockResolvedValueOnce(secondPage);
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-patient-${patient.id}`)).toBeTruthy(),
    );
    await fireEvent.changeText(
      getByTestId("admin-patient-search"),
      " maya@example.com ",
    );
    await fireEvent.press(getByTestId("search-admin-patients"));
    await waitFor(() =>
      expect(mockedGetPatients).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        search: "maya@example.com",
      }),
    );

    await fireEvent.press(getByTestId("admin-patients-next-page"));
    await waitFor(() =>
      expect(mockedGetPatients).toHaveBeenLastCalledWith({
        page: 2,
        limit: 20,
        search: "maya@example.com",
      }),
    );
  });

  it("reports directory errors and retries", async () => {
    mockedGetPatients
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce(page);
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-admin-patients")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-admin-patients"));
    await waitFor(() =>
      expect(getByTestId(`admin-patient-${patient.id}`)).toBeTruthy(),
    );
    expect(mockedGetPatients).toHaveBeenCalledTimes(2);
  });
});
