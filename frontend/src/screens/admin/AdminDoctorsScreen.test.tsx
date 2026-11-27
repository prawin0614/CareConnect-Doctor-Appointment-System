import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { AdminDoctorsScreen } from "./AdminDoctorsScreen";
import {
  listActiveClinics,
  listActiveSpecialties,
  searchDoctors,
} from "../../services/discoveryService";
import type {
  Clinic,
  DoctorSearchResult,
  PublicDoctor,
  Specialty,
} from "../../types/discovery";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/discoveryService", () => ({
  listActiveClinics: jest.fn(),
  listActiveSpecialties: jest.fn(),
  searchDoctors: jest.fn(),
}));

const mockedListClinics = jest.mocked(listActiveClinics);
const mockedListSpecialties = jest.mocked(listActiveSpecialties);
const mockedSearchDoctors = jest.mocked(searchDoctors);

const specialty: Specialty = {
  id: "specialty-1",
  name: "Cardiology",
  active: true,
};
const clinic: Clinic = {
  id: "clinic-1",
  name: "Central Clinic",
  address: "12 Main Street",
  city: "Chennai",
  postalCode: "600001",
  active: true,
};
const doctor: PublicDoctor = {
  id: "doctor-1",
  name: "Dr. Priya Raman",
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 8,
  consultationFee: 1200,
  languagesSpoken: ["English", "Tamil"],
  consultationTypes: ["in-person", "telemedicine"],
  bio: "Cardiology specialist.",
  photoUrl:
    "https://res.cloudinary.com/careconnect/image/upload/doctor-photo.jpg",
  isAvailable: true,
  specialties: [{ id: specialty.id, name: specialty.name }],
  clinics: [
    {
      id: clinic.id,
      name: clinic.name,
      address: clinic.address,
      city: clinic.city,
      postalCode: clinic.postalCode,
    },
  ],
  reviewSummary: { averageRating: 4.5, reviewCount: 12 },
};
const result: DoctorSearchResult = {
  doctors: [doctor],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
};

async function renderScreen() {
  const navigate = jest.fn();
  const view = await render(
    <AdminDoctorsScreen
      navigation={{ goBack: jest.fn(), navigate } as never}
      route={{} as never}
    />,
  );
  return { ...view, navigate };
}

describe("admin doctor directory", () => {
  beforeEach(() => {
    mockedListClinics.mockReset().mockResolvedValue([clinic]);
    mockedListSpecialties.mockReset().mockResolvedValue([specialty]);
    mockedSearchDoctors.mockReset().mockResolvedValue(result);
  });

  it("lists approved doctor details and links pending applications", async () => {
    const { getAllByText, getByTestId, getByText, navigate } =
      await renderScreen();

    await waitFor(() =>
      expect(getByTestId(`admin-doctor-${doctor.id}`)).toBeTruthy(),
    );
    expect(
      getByTestId(`admin-doctor-avatar-${doctor.id}-image`).props.source,
    ).toEqual({ uri: doctor.photoUrl });
    expect(getByText("Dr. Priya Raman")).toBeTruthy();
    expect(getByText("Approved")).toBeTruthy();
    expect(getAllByText("Cardiology").length).toBeGreaterThan(0);
    await fireEvent.press(
      getByTestId(`toggle-admin-doctor-details-${doctor.id}`),
    );
    expect(getByText("MED-123")).toBeTruthy();
    expect(getByText("English, Tamil")).toBeTruthy();
    expect(getByText("Central Clinic · 12 Main Street, Chennai 600001")).toBeTruthy();

    await fireEvent.press(getByTestId("open-pending-applications"));
    expect(navigate).toHaveBeenCalledWith("AdminDoctorApplications");
  });

  it("searches using supported name, specialty and clinic filters", async () => {
    const { getByTestId } = await renderScreen();
    await waitFor(() =>
      expect(getByTestId(`admin-doctor-${doctor.id}`)).toBeTruthy(),
    );

    await fireEvent.changeText(
      getByTestId("admin-doctor-name-search"),
      "  Priya Raman ",
    );
    await fireEvent.press(getByTestId(`admin-doctor-specialty-${specialty.id}`));
    await fireEvent.press(getByTestId(`admin-doctor-clinic-${clinic.id}`));
    await fireEvent.press(getByTestId("search-admin-doctors"));

    await waitFor(() =>
      expect(mockedSearchDoctors).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        name: "Priya Raman",
        specialtyId: specialty.id,
        clinicId: clinic.id,
      }),
    );
  });

  it("shows a retry action when the directory request fails", async () => {
    mockedSearchDoctors
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce(result);
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-admin-doctors")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-admin-doctors"));
    await waitFor(() =>
      expect(getByTestId(`admin-doctor-${doctor.id}`)).toBeTruthy(),
    );
    expect(mockedSearchDoctors).toHaveBeenCalledTimes(2);
  });
});
