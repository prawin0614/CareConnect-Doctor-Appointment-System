import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { PatientProfileScreen } from "./PatientProfileScreen";
import {
  getPatientProfile,
  updatePatientProfile,
} from "../../services/authService";
import { useSession } from "../../services/SessionContext";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/SessionContext", () => ({ useSession: jest.fn() }));
jest.mock("../../services/authService", () => ({
  getPatientProfile: jest.fn(),
  updatePatientProfile: jest.fn(),
}));

const mockedUseSession = jest.mocked(useSession);
const mockedGetPatientProfile = jest.mocked(getPatientProfile);
const mockedUpdatePatientProfile = jest.mocked(updatePatientProfile);

describe("patient profile", () => {
  it("shows account details from the API and saves supported profile changes", async () => {
    const profile = {
      id: "patient-id",
      name: "Maya Patel",
      email: "maya@example.com",
      phone: "+919876543210",
      role: "patient" as const,
      isActive: true,
    };
    const updateUser = jest.fn();
    mockedUseSession.mockReturnValue({
      user: profile,
      updateUser,
      isRestoring: false,
      restorationError: null,
      signIn: async () => {},
      signOut: async () => {},
      retrySessionRestore: async () => {},
      continueToSignIn: async () => {},
    });
    mockedGetPatientProfile.mockResolvedValue(profile);
    mockedUpdatePatientProfile.mockResolvedValue({
      ...profile,
      name: "Maya S. Patel",
    });

    const { getByTestId, getByText } = await render(
      <PatientProfileScreen
        navigation={{ goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => {
      expect(getByTestId("profile-name").props.value).toBe("Maya Patel");
    });
    expect(getByTestId("profile-email").props.value).toBe("maya@example.com");
    expect(getByTestId("profile-phone").props.value).toBe("+919876543210");
    expect(getByText("Active account")).toBeTruthy();

    await fireEvent.changeText(getByTestId("profile-phone"), "");
    await fireEvent.press(getByTestId("save-profile"));
    expect(
      getByText("The current profile API does not support removing a phone number."),
    ).toBeTruthy();
    expect(mockedUpdatePatientProfile).not.toHaveBeenCalled();

    await fireEvent.changeText(getByTestId("profile-phone"), "+919876543210");
    await fireEvent.changeText(getByTestId("profile-name"), "Maya S. Patel");
    await fireEvent.press(getByTestId("save-profile"));

    await waitFor(() => {
      expect(mockedUpdatePatientProfile).toHaveBeenCalledWith({
        name: "Maya S. Patel",
        email: "maya@example.com",
        phone: "+919876543210",
      });
    });
    expect(updateUser).toHaveBeenCalledWith({
      ...profile,
      name: "Maya S. Patel",
    });
    expect(getByText("Your profile has been updated.")).toBeTruthy();
  });
});
