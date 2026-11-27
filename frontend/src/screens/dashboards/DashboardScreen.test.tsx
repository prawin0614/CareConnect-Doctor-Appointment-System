import { fireEvent, render } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { DashboardScreen } from "./DashboardScreen";
import { useSession } from "../../services/SessionContext";
import { useNavigation } from "@react-navigation/native";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/SessionContext", () => ({ useSession: jest.fn() }));
jest.mock("@react-navigation/native", () => ({ useNavigation: jest.fn() }));

const mockedUseSession = jest.mocked(useSession);
const mockedUseNavigation = jest.mocked(useNavigation);

describe("role home screens", () => {
  it.each([
    ["doctor", "Jordan Lee", "jordan@example.com", "Doctor"],
    ["admin", "Alex Admin", "admin@example.com", "Admin"],
  ] as const)(
    "shows the returned identity and role for %s",
    async (role, name, email, label) => {
      mockedUseNavigation.mockReturnValue({ navigate: jest.fn() } as never);
      mockedUseSession.mockReturnValue({
        user: { id: "user-id", name, email, role },
        updateUser: () => {},
        isRestoring: false,
        restorationError: null,
        signIn: async () => {},
        signOut: async () => {},
        retrySessionRestore: async () => {},
        continueToSignIn: async () => {},
      });

      const { getByText } = await render(<DashboardScreen />);

      expect(getByText(`Welcome, ${name}.`)).toBeTruthy();
      expect(getByText(`Email: ${email}`)).toBeTruthy();
      expect(getByText(`Role: ${label}`)).toBeTruthy();
      expect(getByText("Sign-in successful")).toBeTruthy();
    },
  );

  it("navigates doctors to profile creation and verification", async () => {
    const navigate = jest.fn();
    mockedUseNavigation.mockReturnValue({ navigate } as never);
    mockedUseSession.mockReturnValue({
      user: { id: "doctor-id", name: "Jordan Lee", role: "doctor" },
      updateUser: () => {},
      isRestoring: false,
      restorationError: null,
      signIn: async () => {},
      signOut: async () => {},
      retrySessionRestore: async () => {},
      continueToSignIn: async () => {},
    });

    const { getByTestId } = await render(<DashboardScreen />);
    fireEvent.press(getByTestId("doctor-profile-navigation"));
    fireEvent.press(getByTestId("doctor-availability-navigation"));
    fireEvent.press(getByTestId("doctor-appointments-navigation"));
    fireEvent.press(getByTestId("doctor-verification-navigation"));

    expect(navigate).toHaveBeenNthCalledWith(1, "DoctorProfile");
    expect(navigate).toHaveBeenNthCalledWith(2, "DoctorAvailability");
    expect(navigate).toHaveBeenNthCalledWith(3, "DoctorAppointments");
    expect(navigate).toHaveBeenNthCalledWith(4, "DoctorVerification");
  });
});
