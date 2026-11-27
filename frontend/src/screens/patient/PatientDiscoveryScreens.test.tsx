import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PatientClinicsScreen } from "./PatientClinicsScreen";
import { PatientDoctorDetailsScreen } from "./PatientDoctorDetailsScreen";
import { PatientDoctorSearchScreen } from "./PatientDoctorSearchScreen";
import { PatientSpecialtiesScreen } from "./PatientSpecialtiesScreen";
import {
  getDoctorDetails,
  listActiveClinics,
  listActiveSpecialties,
  searchDoctors,
} from "../../services/discoveryService";
import { getPublishedDoctorSlots } from "../../services/availabilityService";
import type {
  Clinic,
  DoctorSearchResult,
  PublicDoctor,
  Specialty,
} from "../../types/discovery";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/discoveryService", () => ({
  getDoctorDetails: jest.fn(),
  listActiveClinics: jest.fn(),
  listActiveSpecialties: jest.fn(),
  searchDoctors: jest.fn(),
}));
jest.mock("../../services/availabilityService", () => ({
  getPublishedDoctorSlots: jest.fn(),
}));

const mockedListActiveSpecialties = jest.mocked(listActiveSpecialties);
const mockedListActiveClinics = jest.mocked(listActiveClinics);
const mockedSearchDoctors = jest.mocked(searchDoctors);
const mockedGetDoctorDetails = jest.mocked(getDoctorDetails);
const mockedGetPublishedDoctorSlots = jest.mocked(getPublishedDoctorSlots);

const specialty: Specialty = {
  id: "specialty-1",
  name: "Cardiology",
  active: true,
  description: "Heart care",
};

const clinic: Clinic = {
  id: "clinic-1",
  name: "Central Clinic",
  address: "12 Main Street",
  city: "Chennai",
  postalCode: "600001",
  active: true,
  contactPhone: "555-0100",
  openingHours: { monday: { open: "09:00", close: "17:00" } },
};

const doctor: PublicDoctor = {
  id: "doctor-1",
  name: "Avery Morgan",
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 12,
  consultationFee: 1500,
  languagesSpoken: ["English"],
  consultationTypes: ["in-person"],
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
  reviewSummary: { averageRating: 4.8, reviewCount: 6 },
};

const searchResult: DoctorSearchResult = {
  doctors: [doctor],
  pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
};

describe("patient discovery screens", () => {
  beforeEach(() => {
    mockedListActiveSpecialties.mockReset();
    mockedListActiveClinics.mockReset();
    mockedSearchDoctors.mockReset();
    mockedGetDoctorDetails.mockReset();
    mockedGetPublishedDoctorSlots.mockReset();
  });

  it("navigates from an active specialty to filtered doctor search", async () => {
    const navigate = jest.fn();
    mockedListActiveSpecialties.mockResolvedValue([specialty]);
    const { getByTestId } = await render(
      <PatientSpecialtiesScreen
        navigation={{ navigate, goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByTestId("specialty-specialty-1")).toBeTruthy());
    await fireEvent.press(getByTestId("specialty-specialty-1"));

    expect(navigate).toHaveBeenCalledWith("PatientDoctorSearch", {
      specialtyId: "specialty-1",
      specialtyName: "Cardiology",
    });
  });

  it("shows clinic information and navigates to clinic-filtered doctors", async () => {
    const navigate = jest.fn();
    mockedListActiveClinics.mockResolvedValue([clinic]);
    const { getByTestId, getByText } = await render(
      <PatientClinicsScreen
        navigation={{ navigate, goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByText("Central Clinic")).toBeTruthy());
    expect(getByText("12 Main Street")).toBeTruthy();
    expect(getByText("Monday - 09:00 to 17:00")).toBeTruthy();
    await fireEvent.press(getByTestId("find-doctors-clinic-1"));

    expect(navigate).toHaveBeenCalledWith("PatientDoctorSearch", {
      clinicId: "clinic-1",
      clinicName: "Central Clinic",
    });
  });

  it("searches with the selected specialty and opens returned doctor details", async () => {
    const navigate = jest.fn();
    mockedListActiveSpecialties.mockResolvedValue([specialty]);
    mockedSearchDoctors.mockResolvedValue(searchResult);
    const { getByTestId, getByText } = await render(
      <PatientDoctorSearchScreen
        navigation={{ navigate, goBack: jest.fn() } as never}
        route={{
          params: {
            specialtyId: specialty.id,
            specialtyName: specialty.name,
          },
        } as never}
      />,
    );

    await waitFor(() => expect(getByText("Avery Morgan")).toBeTruthy());
    expect(getByTestId("doctor-avatar-doctor-1-image").props.source).toEqual({
      uri: doctor.photoUrl,
    });
    expect(mockedSearchDoctors).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      specialtyId: "specialty-1",
    });
    await fireEvent.press(getByTestId("doctor-doctor-1"));
    expect(navigate).toHaveBeenCalledWith("PatientDoctorDetails", {
      doctorId: "doctor-1",
    });
  });

  it("navigates from a published slot into appointment booking", async () => {
    mockedGetDoctorDetails.mockResolvedValue(doctor);
    mockedGetPublishedDoctorSlots.mockResolvedValue([
      { date: "2026-12-01", startTime: "09:00", endTime: "09:30" },
    ]);
    const navigate = jest.fn();
    const { getByText, getByTestId } = await render(
      <PatientDoctorDetailsScreen
        navigation={{ goBack: jest.fn(), navigate } as never}
        route={{ params: { doctorId: doctor.id } } as never}
      />,
    );

    await waitFor(() => expect(getByText("Avery Morgan")).toBeTruthy());
    expect(
      getByTestId("patient-doctor-details-avatar-image").props.source,
    ).toEqual({ uri: doctor.photoUrl });
    expect(getByText("MED-123")).toBeTruthy();
    expect(getByText("Central Clinic")).toBeTruthy();
    expect(getByText("1500")).toBeTruthy();
    expect(getByTestId("published-slot-2026-12-01-09:00")).toBeTruthy();
    expect(getByText("Published")).toBeTruthy();
    expect(
      getByTestId("published-slot-2026-12-01-09:00").props.accessibilityRole,
    ).toBe("button");
    await fireEvent.press(getByTestId("published-slot-2026-12-01-09:00"));
    expect(navigate).toHaveBeenCalledWith("PatientAppointmentBooking", {
      doctorId: doctor.id,
      slot: { date: "2026-12-01", startTime: "09:00", endTime: "09:30" },
    });
  });

  it("offers a retry when specialty loading fails", async () => {
    mockedListActiveSpecialties
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([specialty]);
    const { getByTestId, getByText } = await render(
      <PatientSpecialtiesScreen
        navigation={{ goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByTestId("retry-specialties")).toBeTruthy());
    await fireEvent.press(getByTestId("retry-specialties"));
    await waitFor(() => expect(getByText("Cardiology")).toBeTruthy());
    expect(mockedListActiveSpecialties).toHaveBeenCalledTimes(2);
  });

  it("can retry loading published patient time slots", async () => {
    mockedGetDoctorDetails.mockResolvedValue(doctor);
    mockedGetPublishedDoctorSlots
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([
        { date: "2026-12-01", startTime: "09:00", endTime: "09:30" },
      ]);
    const { getByTestId, getByText } = await render(
      <PatientDoctorDetailsScreen
        navigation={{ goBack: jest.fn() } as never}
        route={{ params: { doctorId: doctor.id } } as never}
      />,
    );

    await waitFor(() =>
      expect(getByTestId("retry-doctor-slots")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-doctor-slots"));
    await waitFor(() => expect(getByText("Published")).toBeTruthy());
    expect(mockedGetPublishedDoctorSlots).toHaveBeenCalledTimes(2);
  });
});
