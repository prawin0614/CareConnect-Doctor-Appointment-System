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
import { AdminSpecialtiesScreen } from "./AdminSpecialtiesScreen";
import {
  createAdminSpecialty,
  deactivateAdminSpecialty,
  getAdminSpecialties,
  updateAdminSpecialty,
} from "../../services/adminService";
import type { AdminSpecialty } from "../../types/admin";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/adminService", () => ({
  createAdminSpecialty: jest.fn(),
  deactivateAdminSpecialty: jest.fn(),
  getAdminSpecialties: jest.fn(),
  updateAdminSpecialty: jest.fn(),
}));

const mockedCreateSpecialty = jest.mocked(createAdminSpecialty);
const mockedDeactivateSpecialty = jest.mocked(deactivateAdminSpecialty);
const mockedGetSpecialties = jest.mocked(getAdminSpecialties);
const mockedUpdateSpecialty = jest.mocked(updateAdminSpecialty);

const specialty: AdminSpecialty = {
  id: "507f1f77bcf86cd799439020",
  name: "Cardiology",
  description: "Heart and vascular care.",
  active: true,
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

const inactiveSpecialty: AdminSpecialty = {
  ...specialty,
  id: "507f1f77bcf86cd799439021",
  name: "Legacy specialty",
  active: false,
};

function renderScreen() {
  return render(
    <AdminSpecialtiesScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );
}

describe("admin specialty management", () => {
  beforeEach(() => {
    mockedCreateSpecialty.mockReset();
    mockedDeactivateSpecialty.mockReset();
    mockedGetSpecialties.mockReset();
    mockedUpdateSpecialty.mockReset();
    mockedGetSpecialties.mockResolvedValue([specialty, inactiveSpecialty]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("lists active and inactive specialties returned by the admin API", async () => {
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-specialty-${specialty.id}`)).toBeTruthy(),
    );
    expect(getByText("Cardiology")).toBeTruthy();
    expect(getByText("Active")).toBeTruthy();
    expect(getByText("Legacy specialty")).toBeTruthy();
    expect(getByText("Inactive")).toBeTruthy();
    expect(
      queryByTestId(`deactivate-admin-specialty-${inactiveSpecialty.id}`),
    ).toBeNull();
  });

  it("validates and creates a specialty, then refreshes the list", async () => {
    const createdSpecialty: AdminSpecialty = {
      ...specialty,
      id: "507f1f77bcf86cd799439022",
      name: "Neurology",
      description: "Brain and nervous system care.",
    };
    mockedGetSpecialties
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([createdSpecialty]);
    mockedCreateSpecialty.mockResolvedValue(createdSpecialty);
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByText("No specialties yet")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("new-admin-specialty"));
    await fireEvent.changeText(getByTestId("admin-specialty-name"), "N");
    await fireEvent.press(getByTestId("save-admin-specialty"));
    expect(getByText("Name must be at least 2 characters long.")).toBeTruthy();
    expect(mockedCreateSpecialty).not.toHaveBeenCalled();

    await fireEvent.changeText(getByTestId("admin-specialty-name"), "  Neurology  ");
    await fireEvent.changeText(
      getByTestId("admin-specialty-description"),
      "  Brain and nervous system care.  ",
    );
    await fireEvent.press(getByTestId("save-admin-specialty"));

    await waitFor(() =>
      expect(getByText("Specialty created.")).toBeTruthy(),
    );
    expect(mockedCreateSpecialty).toHaveBeenCalledWith({
      name: "Neurology",
      description: "Brain and nervous system care.",
    });
    expect(mockedGetSpecialties).toHaveBeenCalledTimes(2);
    expect(getByTestId(`admin-specialty-${createdSpecialty.id}`)).toBeTruthy();
  });

  it("edits specialty name and description and refreshes the list", async () => {
    const updatedSpecialty: AdminSpecialty = {
      ...specialty,
      name: "Cardiovascular medicine",
      description: "Updated care description.",
      updatedAt: "2026-11-21T10:00:00.000Z",
    };
    mockedGetSpecialties
      .mockResolvedValueOnce([specialty])
      .mockResolvedValueOnce([updatedSpecialty]);
    mockedUpdateSpecialty.mockResolvedValue(updatedSpecialty);
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`edit-admin-specialty-${specialty.id}`)).toBeTruthy(),
    );
    await fireEvent.press(getByTestId(`edit-admin-specialty-${specialty.id}`));
    await fireEvent.changeText(
      getByTestId("admin-specialty-name"),
      "Cardiovascular medicine",
    );
    await fireEvent.changeText(
      getByTestId("admin-specialty-description"),
      "Updated care description.",
    );
    await fireEvent.press(getByTestId("save-admin-specialty"));

    await waitFor(() =>
      expect(getByText("Specialty updated.")).toBeTruthy(),
    );
    expect(mockedUpdateSpecialty).toHaveBeenCalledWith(specialty.id, {
      name: "Cardiovascular medicine",
      description: "Updated care description.",
    });
    expect(mockedGetSpecialties).toHaveBeenCalledTimes(2);
    expect(
      getByTestId(`admin-specialty-${specialty.id}`),
    ).toBeTruthy();
  });

  it("confirms deactivation, uses the soft-delete API, and refreshes", async () => {
    mockedGetSpecialties
      .mockResolvedValueOnce([specialty])
      .mockResolvedValueOnce([{ ...specialty, active: false }]);
    mockedDeactivateSpecialty.mockResolvedValue({
      ...specialty,
      active: false,
    });
    const alertSpy = jest
      .spyOn(Alert, "alert")
      .mockImplementation((_title, _message, buttons) => {
        buttons
          ?.find((button) => button.text === "Deactivate")
          ?.onPress?.();
      });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`deactivate-admin-specialty-${specialty.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(
      getByTestId(`deactivate-admin-specialty-${specialty.id}`),
    );
    expect(alertSpy).toHaveBeenCalledWith(
      "Deactivate specialty?",
      expect.stringContaining("This action cannot be undone here."),
      expect.any(Array),
    );
    await waitFor(() =>
      expect(getByText("Specialty deactivated.")).toBeTruthy(),
    );
    expect(mockedDeactivateSpecialty).toHaveBeenCalledWith(specialty.id);
    expect(mockedGetSpecialties).toHaveBeenCalledTimes(2);
    expect(getByText("Inactive")).toBeTruthy();
  });

  it("reports load errors and retries the specialty list", async () => {
    mockedGetSpecialties
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([specialty]);
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-admin-specialties")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-admin-specialties"));
    await waitFor(() =>
      expect(getByTestId(`admin-specialty-${specialty.id}`)).toBeTruthy(),
    );
    expect(mockedGetSpecialties).toHaveBeenCalledTimes(2);
  });

  it("shows API duplicate-name conflicts without treating them as success", async () => {
    mockedGetSpecialties.mockResolvedValue([]);
    mockedCreateSpecialty.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "Specialty name is already registered." },
      },
    });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByText("No specialties yet")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("new-admin-specialty"));
    await fireEvent.changeText(
      getByTestId("admin-specialty-name"),
      "Cardiology",
    );
    await fireEvent.press(getByTestId("save-admin-specialty"));

    await waitFor(() =>
      expect(
        getByText("Specialty name is already registered."),
      ).toBeTruthy(),
    );
    expect(mockedCreateSpecialty).toHaveBeenCalledTimes(1);
    expect(getByText("New specialty")).toBeTruthy();
  });
});
