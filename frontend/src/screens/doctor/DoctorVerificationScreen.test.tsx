import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { DoctorVerificationScreen } from "./DoctorVerificationScreen";
import { getDoctorProfile } from "../../services/doctorService";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/doctorService", () => ({
  getDoctorProfile: jest.fn(),
}));

const mockedGetProfile = jest.mocked(getDoctorProfile);

describe("doctor verification status", () => {
  it.each(["pending", "approved", "rejected"] as const)(
    "displays the backend's %s status",
    async (verificationStatus) => {
      mockedGetProfile.mockResolvedValue({
        id: "507f1f77bcf86cd799439014",
        userId: "507f1f77bcf86cd799439013",
        specialtyIds: ["507f1f77bcf86cd799439011"],
        qualifications: "MD Cardiology",
        registrationNumber: "MED-123456",
        experience: 12,
        consultationFee: 1500,
        clinicIds: ["507f1f77bcf86cd799439012"],
        languagesSpoken: ["English"],
        consultationTypes: ["in-person"],
        verificationStatus,
      });

      const { getByText } = await render(
        <DoctorVerificationScreen
          navigation={{ goBack: jest.fn(), navigate: jest.fn() } as never}
          route={{} as never}
        />,
      );

      await waitFor(() => {
        expect(
          getByText(
            verificationStatus[0].toUpperCase() + verificationStatus.slice(1),
          ),
        ).toBeTruthy();
      });
      expect(getDoctorProfile).toHaveBeenCalledWith();
    },
  );

  it("offers profile creation when the API confirms no profile exists", async () => {
    const navigate = jest.fn();
    mockedGetProfile.mockResolvedValue(null);

    const { getByTestId, getByText } = await render(
      <DoctorVerificationScreen
        navigation={{ goBack: jest.fn(), navigate } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByText("No profile submitted yet")).toBeTruthy());
    fireEvent.press(getByTestId("create-doctor-profile"));
    expect(navigate).toHaveBeenCalledWith("DoctorProfile");
  });
});
