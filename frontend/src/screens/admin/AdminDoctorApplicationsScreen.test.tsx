import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { AdminDoctorApplicationsScreen } from "./AdminDoctorApplicationsScreen";
import { getPendingDoctorApplications } from "../../services/adminService";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("@react-navigation/native", () => ({
  useFocusEffect: (callback: () => void) => {
    const react = jest.requireActual<typeof import("react")>("react");
    react.useEffect(callback, [callback]);
  },
}));
jest.mock("../../services/adminService", () => ({
  getPendingDoctorApplications: jest.fn(),
}));

const mockedGetApplications = jest.mocked(getPendingDoctorApplications);

const application = {
  id: "507f1f77bcf86cd799439011",
  userId: "507f1f77bcf86cd799439012",
  specialtyIds: ["507f1f77bcf86cd799439013"],
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 8,
  consultationFee: 1200,
  clinicIds: ["507f1f77bcf86cd799439014"],
  languagesSpoken: ["English"],
  consultationTypes: ["in-person"] as ("in-person" | "telemedicine")[],
  verificationStatus: "pending" as const,
  bio: "Cardiology specialist.",
  photoUrl:
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
};

describe("pending doctor applications", () => {
  it("opens an application using the profile returned by the admin API", async () => {
    const navigate = jest.fn();
    mockedGetApplications.mockResolvedValue([application]);

    const { getByTestId, getByText } = await render(
      <AdminDoctorApplicationsScreen
        navigation={{ goBack: jest.fn(), navigate } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByText("MD Cardiology")).toBeTruthy());
    expect(
      getByTestId(`admin-application-avatar-${application.id}-image`).props
        .source,
    ).toEqual({ uri: application.photoUrl });
    await fireEvent.press(
      getByTestId(`doctor-application-${application.id}`),
    );
    expect(navigate).toHaveBeenCalledWith("AdminDoctorReview", {
      doctor: application,
    });
  });

  it("shows a clear empty state when the API returns no pending profiles", async () => {
    mockedGetApplications.mockResolvedValue([]);

    const { getByText } = await render(
      <AdminDoctorApplicationsScreen
        navigation={{ goBack: jest.fn(), navigate: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => {
      expect(getByText("No pending applications")).toBeTruthy();
    });
  });
});
