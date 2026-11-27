import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { AdminDashboardScreen } from "./AdminDashboardScreen";
import { getAdminDashboard } from "../../services/adminService";
import { useSession } from "../../services/SessionContext";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/SessionContext", () => ({ useSession: jest.fn() }));
jest.mock("@react-navigation/native", () => ({
  useFocusEffect: (callback: () => void) => {
    const react = jest.requireActual<typeof import("react")>("react");
    react.useEffect(callback, [callback]);
  },
}));
jest.mock("../../services/adminService", () => ({
  getAdminDashboard: jest.fn(),
}));

const mockedGetDashboard = jest.mocked(getAdminDashboard);
const mockedUseSession = jest.mocked(useSession);

describe("admin dashboard", () => {
  it("renders backend statistics and opens the pending applications queue", async () => {
    const navigate = jest.fn();
    mockedGetDashboard.mockResolvedValue({
      totalPatients: 42,
      activeDoctors: 9,
      pendingDoctors: 2,
      appointmentsByStatus: { CONFIRMED: 3, COMPLETED: 5 },
      cancellationCount: 0,
    });
    mockedUseSession.mockReturnValue({
      user: { id: "admin-id", name: "Alex Admin", role: "admin" },
      updateUser: () => {},
      isRestoring: false,
      restorationError: null,
      signIn: async () => {},
      signOut: async () => {},
      retrySessionRestore: async () => {},
      continueToSignIn: async () => {},
    });

    const { getByTestId, getByText, getAllByText } = await render(
      <AdminDashboardScreen
        navigation={{ navigate } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByText("Welcome, Alex Admin")).toBeTruthy());
    expect(getByText("42")).toBeTruthy();
    expect(getByText("9")).toBeTruthy();
    expect(getAllByText("2").length).toBeGreaterThan(0);
    expect(getByText("8")).toBeTruthy();
    expect(getByText("Confirmed")).toBeTruthy();
    expect(getByText("Completed")).toBeTruthy();
    await fireEvent.press(getByTestId("open-doctor-applications"));
    expect(navigate).toHaveBeenCalledWith("AdminDoctorApplications");
    await fireEvent.press(getByTestId("open-review-moderation"));
    expect(navigate).toHaveBeenCalledWith("AdminReviews");
    await fireEvent.press(getByTestId("open-specialty-management"));
    expect(navigate).toHaveBeenCalledWith("AdminSpecialties");
    await fireEvent.press(getByTestId("open-clinic-management"));
    expect(navigate).toHaveBeenCalledWith("AdminClinics");
    await fireEvent.press(getByTestId("open-doctor-management"));
    expect(navigate).toHaveBeenCalledWith("AdminDoctors");
    await fireEvent.press(getByTestId("open-patient-management"));
    expect(navigate).toHaveBeenCalledWith("AdminPatients");
  });
});
