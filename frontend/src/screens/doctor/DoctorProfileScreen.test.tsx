import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import * as ImagePicker from "expo-image-picker";
import { DoctorProfileScreen } from "./DoctorProfileScreen";
import {
  createDoctorProfile,
  getDoctorProfile,
  listActiveClinics,
  listActiveSpecialties,
  updateDoctorProfile,
} from "../../services/doctorService";
import { uploadDoctorPhoto } from "../../services/doctorPhotoService";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("expo-image-picker", () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock("../../services/doctorService", () => ({
  createDoctorProfile: jest.fn(),
  getDoctorProfile: jest.fn(),
  listActiveClinics: jest.fn(),
  listActiveSpecialties: jest.fn(),
  updateDoctorProfile: jest.fn(),
}));
jest.mock("../../services/doctorPhotoService", () => ({
  uploadDoctorPhoto: jest.fn(),
}));

const mockedGetProfile = jest.mocked(getDoctorProfile);
const mockedListClinics = jest.mocked(listActiveClinics);
const mockedListSpecialties = jest.mocked(listActiveSpecialties);
const mockedCreateProfile = jest.mocked(createDoctorProfile);
const mockedUploadPhoto = jest.mocked(uploadDoctorPhoto);
const mockedUpdateProfile = jest.mocked(updateDoctorProfile);

describe("doctor profile creation", () => {
  beforeEach(() => {
    mockedUpdateProfile.mockReset();
  });

  it("submits only backend-supported fields and uses the returned verification status", async () => {
    const specialtyId = "507f1f77bcf86cd799439011";
    const clinicId = "507f1f77bcf86cd799439012";
    const createdProfile = {
      id: "507f1f77bcf86cd799439014",
      userId: "507f1f77bcf86cd799439013",
      specialtyIds: [specialtyId],
      qualifications: "MD Cardiology",
      registrationNumber: "MED-123456",
      experience: 12,
      consultationFee: 1500,
      clinicIds: [clinicId],
      languagesSpoken: ["English", "Tamil"],
      consultationTypes: ["in-person", "telemedicine"],
      verificationStatus: "pending" as const,
      bio: "Cardiology specialist.",
    } satisfies import("../../types/doctor").DoctorProfile;
    mockedGetProfile.mockResolvedValue(null);
    mockedListSpecialties.mockResolvedValue([
      { id: specialtyId, name: "Cardiology" },
    ]);
    mockedListClinics.mockResolvedValue([
      { id: clinicId, name: "Central Clinic" },
    ]);
    mockedCreateProfile.mockResolvedValue(createdProfile);

    const { getByTestId, getByText } = await render(
      <DoctorProfileScreen
        navigation={{ goBack: jest.fn(), navigate: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => {
      expect(getByTestId(`specialty-option-${specialtyId}`)).toBeTruthy();
    });
    await fireEvent.press(getByTestId(`specialty-option-${specialtyId}`));
    await fireEvent.changeText(
      getByTestId("doctor-qualifications"),
      "MD Cardiology",
    );
    await fireEvent.changeText(getByTestId("doctor-registration"), "MED-123456");
    await fireEvent.changeText(getByTestId("doctor-experience"), "12");
    await fireEvent.changeText(getByTestId("doctor-fee"), "1500");
    await fireEvent.press(getByTestId(`clinic-option-${clinicId}`));
    await fireEvent.changeText(getByTestId("doctor-languages"), "English, Tamil");
    await fireEvent.press(getByTestId("consultation-in-person"));
    await fireEvent.press(getByTestId("consultation-telemedicine"));
    await fireEvent.changeText(
      getByTestId("doctor-bio"),
      "Cardiology specialist.",
    );
    await fireEvent.press(getByTestId("submit-doctor-profile"));

    await waitFor(() => {
      expect(mockedCreateProfile).toHaveBeenCalledWith({
        specialtyIds: [specialtyId],
        qualifications: "MD Cardiology",
        registrationNumber: "MED-123456",
        experience: 12,
        consultationFee: 1500,
        clinicIds: [clinicId],
        languagesSpoken: ["English", "Tamil"],
        consultationTypes: ["in-person", "telemedicine"],
        bio: "Cardiology specialist.",
      });
    });
    expect(getByText("Profile submitted. Verification status: pending.")).toBeTruthy();
  });

  it("updates only the changed, backend-supported field for an existing profile", async () => {
    const specialtyId = "507f1f77bcf86cd799439011";
    const clinicId = "507f1f77bcf86cd799439012";
    const existingProfile = {
      id: "507f1f77bcf86cd799439014",
      userId: "507f1f77bcf86cd799439013",
      specialtyIds: [specialtyId],
      qualifications: "MD Cardiology",
      registrationNumber: "MED-123456",
      experience: 12,
      consultationFee: 1500,
      clinicIds: [clinicId],
      languagesSpoken: ["English"],
      consultationTypes: ["in-person"] as ("in-person" | "telemedicine")[],
      verificationStatus: "pending" as const,
      bio: "Cardiology specialist.",
    };
    mockedGetProfile.mockResolvedValue(existingProfile);
    mockedListSpecialties.mockResolvedValue([
      { id: specialtyId, name: "Cardiology" },
    ]);
    mockedListClinics.mockResolvedValue([
      { id: clinicId, name: "Central Clinic" },
    ]);
    jest.mocked(updateDoctorProfile).mockResolvedValue({
      ...existingProfile,
      qualifications: "MD, DM Cardiology",
    });

    const { getByTestId } = await render(
      <DoctorProfileScreen
        navigation={{ goBack: jest.fn(), navigate: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => {
      expect(getByTestId("doctor-qualifications").props.value).toBe(
        "MD Cardiology",
      );
    });
    await fireEvent.changeText(
      getByTestId("doctor-qualifications"),
      "MD, DM Cardiology",
    );
    await fireEvent.press(getByTestId("submit-doctor-profile"));

    await waitFor(() => {
      expect(updateDoctorProfile).toHaveBeenCalledWith({
        qualifications: "MD, DM Cardiology",
      });
    });
  });

  it("previews a selected photo and uploads it only after the doctor saves", async () => {
    const profile = {
      id: "507f1f77bcf86cd799439014",
      userId: "507f1f77bcf86cd799439013",
      specialtyIds: ["507f1f77bcf86cd799439011"],
      qualifications: "MD Cardiology",
      registrationNumber: "MED-123456",
      experience: 12,
      consultationFee: 1500,
      clinicIds: ["507f1f77bcf86cd799439012"],
      languagesSpoken: ["English"],
      consultationTypes: ["in-person"] as ("in-person" | "telemedicine")[],
      verificationStatus: "pending" as const,
      bio: "Cardiology specialist.",
    };
    mockedGetProfile.mockResolvedValue(profile);
    mockedListSpecialties.mockResolvedValue([
      { id: profile.specialtyIds[0], name: "Cardiology" },
    ]);
    mockedListClinics.mockResolvedValue([
      { id: profile.clinicIds[0], name: "Central Clinic" },
    ]);
    mockedUploadPhoto.mockResolvedValue(
      "https://res.cloudinary.com/demo/image/upload/photo.jpg",
    );
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///doctor-preview.jpg" } as never],
    });

    const { getByTestId, getByLabelText, getByText } = await render(
      <DoctorProfileScreen
        navigation={{ goBack: jest.fn(), navigate: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() =>
      expect(getByTestId("choose-doctor-photo-gallery")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("choose-doctor-photo-gallery"));
    expect(getByLabelText("Profile photo preview").props.source).toEqual({
      uri: "file:///doctor-preview.jpg",
    });
    expect(mockedUploadPhoto).not.toHaveBeenCalled();

    await fireEvent.press(getByTestId("save-doctor-photo"));
    await waitFor(() => {
      expect(mockedUploadPhoto).toHaveBeenCalledWith({
        uri: "file:///doctor-preview.jpg",
      });
    });
    expect(mockedUpdateProfile).not.toHaveBeenCalled();
    expect(getByText("Profile photo saved successfully.")).toBeTruthy();
    await waitFor(() => {
      expect(getByTestId("doctor-profile-avatar-image").props.source).toEqual({
        uri: "https://res.cloudinary.com/demo/image/upload/photo.jpg",
      });
    });
  });

  it("requests camera access and previews a captured profile photo", async () => {
    mockedGetProfile.mockResolvedValue({
      id: "doctor-camera",
      userId: "doctor-user",
      specialtyIds: [],
      qualifications: "MD",
      registrationNumber: "MED-123",
      experience: 2,
      consultationFee: 500,
      clinicIds: [],
      languagesSpoken: ["English"],
      consultationTypes: ["in-person"],
      verificationStatus: "pending",
    });
    mockedListSpecialties.mockResolvedValue([]);
    mockedListClinics.mockResolvedValue([]);
    jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValue({
      canceled: false,
      assets: [{ uri: "file:///camera-photo.jpg" } as never],
    });

    const { getByTestId, getByLabelText } = await render(
      <DoctorProfileScreen
        navigation={{ goBack: jest.fn(), navigate: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByTestId("choose-doctor-photo-camera")).toBeTruthy());
    await fireEvent.press(getByTestId("choose-doctor-photo-camera"));
    expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalled();
    expect(getByLabelText("Profile photo preview").props.source).toEqual({
      uri: "file:///camera-photo.jpg",
    });
  });
});
