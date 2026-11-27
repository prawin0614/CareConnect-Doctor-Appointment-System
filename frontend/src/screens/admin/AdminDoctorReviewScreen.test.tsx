import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { AdminDoctorReviewScreen } from "./AdminDoctorReviewScreen";
import { updateDoctorVerification } from "../../services/adminService";
import {
  listActiveClinics,
  listActiveSpecialties,
} from "../../services/doctorService";
import type { AdminDoctorApplication } from "../../types/admin";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/adminService", () => ({
  updateDoctorVerification: jest.fn(),
}));
jest.mock("../../services/doctorService", () => ({
  listActiveClinics: jest.fn(),
  listActiveSpecialties: jest.fn(),
}));

const mockedUpdateVerification = jest.mocked(updateDoctorVerification);
const mockedListClinics = jest.mocked(listActiveClinics);
const mockedListSpecialties = jest.mocked(listActiveSpecialties);

const application: AdminDoctorApplication = {
  id: "507f1f77bcf86cd799439011",
  userId: "507f1f77bcf86cd799439012",
  specialtyIds: ["507f1f77bcf86cd799439013"],
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 8,
  consultationFee: 1200,
  clinicIds: ["507f1f77bcf86cd799439014"],
  languagesSpoken: ["English"],
  consultationTypes: ["in-person"],
  verificationStatus: "pending",
  bio: "Cardiology specialist.",
  photoUrl:
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
};

describe("admin doctor review", () => {
  beforeEach(() => {
    mockedListClinics.mockResolvedValue([
      { id: "507f1f77bcf86cd799439014", name: "Central Clinic" },
    ]);
    mockedListSpecialties.mockResolvedValue([
      { id: "507f1f77bcf86cd799439013", name: "Cardiology" },
    ]);
  });

  it.each([
    ["approve-doctor", "approved"],
    ["reject-doctor", "rejected"],
  ] as const)(
    "shows the actual %s status returned after the decision",
    async (buttonTestId, verificationStatus) => {
      mockedUpdateVerification.mockResolvedValue({
        ...application,
        verificationStatus,
      });

      const { getByTestId, getByText, getAllByText } = await render(
        <AdminDoctorReviewScreen
          navigation={{ goBack: jest.fn() } as never}
          route={{ params: { doctor: application } } as never}
        />,
      );

      expect(
        getByTestId("admin-doctor-review-avatar-image").props.source,
      ).toEqual({ uri: application.photoUrl });
      await fireEvent.press(getByTestId(buttonTestId));
      await waitFor(() => {
        expect(
          getAllByText(
            verificationStatus[0].toUpperCase() + verificationStatus.slice(1),
          ).length,
        ).toBeGreaterThan(0);
      });
      expect(mockedUpdateVerification).toHaveBeenCalledWith(
        application.id,
        verificationStatus,
      );
      expect(getByText(`Decision recorded. Current status: ${verificationStatus[0].toUpperCase() + verificationStatus.slice(1)}.`)).toBeTruthy();
    },
  );
});
