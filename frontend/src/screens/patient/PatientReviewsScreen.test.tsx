import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PatientReviewsScreen } from "./PatientReviewsScreen";
import { getPatientAppointments } from "../../services/appointmentService";
import {
  getClinicDetails,
  getDoctorDetails,
} from "../../services/discoveryService";
import { createPatientReview, getMyReviews } from "../../services/reviewService";
import type { AppointmentRecord } from "../../types/appointment";
import type { PublicDoctor } from "../../types/discovery";
import type { ReviewRecord } from "../../types/review";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/appointmentService", () => ({
  getPatientAppointments: jest.fn(),
}));
jest.mock("../../services/discoveryService", () => ({
  getClinicDetails: jest.fn(),
  getDoctorDetails: jest.fn(),
}));
jest.mock("../../services/reviewService", () => ({
  createPatientReview: jest.fn(),
  getMyReviews: jest.fn(),
}));

const mockedGetPatientAppointments = jest.mocked(getPatientAppointments);
const mockedGetClinicDetails = jest.mocked(getClinicDetails);
const mockedGetDoctorDetails = jest.mocked(getDoctorDetails);
const mockedCreatePatientReview = jest.mocked(createPatientReview);
const mockedGetMyReviews = jest.mocked(getMyReviews);

const completedAppointment: AppointmentRecord = {
  id: "507f1f77bcf86cd799439021",
  patientId: "507f1f77bcf86cd799439031",
  doctorId: "507f1f77bcf86cd799439011",
  clinicId: "507f1f77bcf86cd799439012",
  slotStart: "2026-10-01T03:30:00.000Z",
  slotEnd: "2026-10-01T04:00:00.000Z",
  status: "COMPLETED",
  reason: "Annual checkup",
  consultationType: "in-person",
  createdAt: "2026-09-20T10:00:00.000Z",
  updatedAt: "2026-10-01T04:00:00.000Z",
};

const requestedAppointment: AppointmentRecord = {
  ...completedAppointment,
  id: "507f1f77bcf86cd799439022",
  status: "REQUESTED",
};

const review: ReviewRecord = {
  id: "507f1f77bcf86cd799439041",
  appointmentId: completedAppointment.id,
  doctorId: completedAppointment.doctorId,
  rating: 5,
  comment: "Clear and thoughtful care.",
  moderationStatus: "pending",
  createdAt: "2026-11-20T10:00:00.000Z",
  updatedAt: "2026-11-20T10:00:00.000Z",
};

const doctor: PublicDoctor = {
  id: completedAppointment.doctorId,
  name: "Avery Morgan",
  qualifications: "MD Cardiology",
  registrationNumber: "MED-123",
  experience: 12,
  consultationFee: 1500,
  languagesSpoken: ["English"],
  consultationTypes: ["in-person"],
  bio: "Cardiology specialist.",
  isAvailable: true,
  specialties: [],
  clinics: [],
  reviewSummary: { averageRating: null, reviewCount: 0 },
};

function renderScreen() {
  return render(
    <PatientReviewsScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );
}

describe("patient reviews", () => {
  beforeEach(() => {
    mockedGetPatientAppointments.mockReset();
    mockedGetClinicDetails.mockReset();
    mockedGetDoctorDetails.mockReset();
    mockedCreatePatientReview.mockReset();
    mockedGetMyReviews.mockReset();
    mockedGetPatientAppointments.mockResolvedValue([
      completedAppointment,
      requestedAppointment,
    ]);
    mockedGetMyReviews.mockResolvedValue([]);
    mockedGetDoctorDetails.mockResolvedValue(doctor);
    mockedGetClinicDetails.mockResolvedValue({
      id: completedAppointment.clinicId,
      name: "Central Clinic",
      address: "12 Main Street",
      city: "Chennai",
      postalCode: "600001",
      active: true,
    });
  });

  it("offers reviews only for completed visits and submits supported fields", async () => {
    mockedGetMyReviews
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([review]);
    mockedCreatePatientReview.mockResolvedValue(review);
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`review-eligible-${completedAppointment.id}`),
      ).toBeTruthy(),
    );
    expect(getByText("Avery Morgan")).toBeTruthy();
    expect(getByText("Central Clinic")).toBeTruthy();
    expect(
      queryByTestId(`review-eligible-${requestedAppointment.id}`),
    ).toBeNull();
    await fireEvent.press(getByTestId(`write-review-${completedAppointment.id}`));
    await fireEvent.press(
      getByTestId(`review-rating-${completedAppointment.id}-5`),
    );
    await fireEvent.changeText(
      getByTestId(`review-comment-${completedAppointment.id}`),
      "  Clear and thoughtful care.  ",
    );
    await fireEvent.press(
      getByTestId(`submit-review-${completedAppointment.id}`),
    );

    await waitFor(() =>
      expect(getByText("Review submitted. It is pending moderation.")).toBeTruthy(),
    );
    expect(mockedCreatePatientReview).toHaveBeenCalledWith({
      appointmentId: completedAppointment.id,
      rating: 5,
      comment: "Clear and thoughtful care.",
    });
    await fireEvent.press(getByTestId("patient-review-section-submitted"));
    expect(getByText("Pending")).toBeTruthy();
    expect(getByText("Clear and thoughtful care.")).toBeTruthy();
  });

  it("does not offer a duplicate for an appointment already reviewed", async () => {
    mockedGetMyReviews.mockResolvedValue([review]);
    const { getByTestId, getByText, queryByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByText("Your completed visits are reviewed")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("patient-review-section-submitted"));
    expect(getByTestId(`review-submitted-${review.id}`)).toBeTruthy();
    expect(getByText("Pending")).toBeTruthy();
    await fireEvent.press(getByTestId("patient-review-section-eligible"));
    expect(
      queryByTestId(`write-review-${completedAppointment.id}`),
    ).toBeNull();
  });

  it("handles review conflicts and reloads the review list", async () => {
    mockedGetMyReviews.mockResolvedValueOnce([]).mockResolvedValueOnce([review]);
    mockedCreatePatientReview.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "A review already exists for this appointment." },
      },
    });
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`write-review-${completedAppointment.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(getByTestId(`write-review-${completedAppointment.id}`));
    await fireEvent.press(
      getByTestId(`review-rating-${completedAppointment.id}-4`),
    );
    await fireEvent.press(
      getByTestId(`submit-review-${completedAppointment.id}`),
    );

    await waitFor(() =>
      expect(
        getByText("A review already exists for this appointment."),
      ).toBeTruthy(),
    );
    expect(mockedGetMyReviews).toHaveBeenCalledTimes(2);
  });

  it("prevents duplicate review submissions while one is pending", async () => {
    let resolveReview: (record: ReviewRecord) => void = () => {};
    mockedCreatePatientReview.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveReview = resolve;
        }),
    );
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`write-review-${completedAppointment.id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(getByTestId(`write-review-${completedAppointment.id}`));
    await fireEvent.press(
      getByTestId(`review-rating-${completedAppointment.id}-4`),
    );
    const submitButton = getByTestId(
      `submit-review-${completedAppointment.id}`,
    );
    await fireEvent.press(submitButton);
    await waitFor(() =>
      expect(submitButton.props.accessibilityState.busy).toBe(true),
    );
    await fireEvent.press(submitButton);
    expect(mockedCreatePatientReview).toHaveBeenCalledTimes(1);

    resolveReview({ ...review, rating: 4 });
    await waitFor(() =>
      expect(mockedCreatePatientReview).toHaveBeenCalledTimes(1),
    );
  });

  it("offers a retry when patient review data fails to load", async () => {
    mockedGetMyReviews
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([]);
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-patient-reviews")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-patient-reviews"));
    await waitFor(() =>
      expect(getByTestId(`review-eligible-${completedAppointment.id}`)).toBeTruthy(),
    );
    expect(mockedGetMyReviews).toHaveBeenCalledTimes(2);
  });
});
