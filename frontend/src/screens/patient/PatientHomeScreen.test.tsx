import { fireEvent, render } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { PatientHomeScreen } from "./PatientHomeScreen";
import { useSession } from "../../services/SessionContext";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/SessionContext", () => ({ useSession: jest.fn() }));

const mockedUseSession = jest.mocked(useSession);

describe("patient home", () => {
  it("welcomes the signed-in patient and provides the profile navigation", async () => {
    const navigate = jest.fn();
    mockedUseSession.mockReturnValue({
      user: {
        id: "patient-id",
        name: "Maya Patel",
        email: "maya@example.com",
        role: "patient",
      },
      updateUser: () => {},
      isRestoring: false,
      restorationError: null,
      signIn: async () => {},
      signOut: async () => {},
      retrySessionRestore: async () => {},
      continueToSignIn: async () => {},
    });

    const { getByTestId, getByText } = await render(
      <PatientHomeScreen
        navigation={{ navigate } as never}
        route={{} as never}
      />,
    );

    expect(getByText("Welcome back, Maya")).toBeTruthy();
    expect(getByText("Explore specialties")).toBeTruthy();
    expect(getByText("Find doctors")).toBeTruthy();
    expect(getByText("My appointments")).toBeTruthy();
    await fireEvent.press(getByTestId("open-profile"));
    expect(navigate).toHaveBeenCalledWith("PatientProfile");
    await fireEvent.press(getByTestId("specialties-card"));
    await fireEvent.press(getByTestId("clinics-card"));
    await fireEvent.press(getByTestId("find-doctors-card"));
    await fireEvent.press(getByTestId("appointments-card"));
    await fireEvent.press(getByTestId("notifications-link"));
    expect(navigate).toHaveBeenCalledWith("PatientSpecialties");
    expect(navigate).toHaveBeenCalledWith("PatientClinics");
    expect(navigate).toHaveBeenCalledWith("PatientDoctorSearch");
    expect(navigate).toHaveBeenCalledWith("PatientAppointments");
    expect(navigate).toHaveBeenCalledWith("PatientNotifications");
  });
});
