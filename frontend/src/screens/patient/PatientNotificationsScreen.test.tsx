import {
  fireEvent,
  render,
  waitFor,
  within,
} from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { PatientNotificationsScreen } from "./PatientNotificationsScreen";
import { getPatientNotifications } from "../../services/notificationService";
import type { PatientNotification } from "../../types/notification";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/notificationService", () => ({
  getPatientNotifications: jest.fn(),
}));

const mockedGetPatientNotifications = jest.mocked(getPatientNotifications);

const notifications: PatientNotification[] = [
  {
    _id: "507f1f77bcf86cd799439041",
    appointmentId: "507f1f77bcf86cd799439021",
    reminderType: "24h",
    scheduledFor: "2026-11-26T04:30:00.000Z",
    deliveredAt: "2026-11-26T04:30:10.000Z",
    createdAt: "2026-11-25T10:00:00.000Z",
  },
  {
    _id: "507f1f77bcf86cd799439042",
    appointmentId: "507f1f77bcf86cd799439022",
    reminderType: "1h",
    scheduledFor: "2026-11-26T04:30:00.000Z",
    deliveredAt: "2026-11-26T04:30:10.000Z",
    createdAt: "2026-11-25T10:00:00.000Z",
  },
];

function renderScreen() {
  return render(
    <PatientNotificationsScreen
      navigation={{ goBack: jest.fn() } as never}
      route={{} as never}
    />,
  );
}

describe("patient notifications", () => {
  beforeEach(() => {
    mockedGetPatientNotifications.mockReset();
    mockedGetPatientNotifications.mockResolvedValue(notifications);
  });

  it("shows reminder details and delivery timestamps returned by the API", async () => {
    const { getByTestId, getByText } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`notification-card-${notifications[0]._id}`),
      ).toBeTruthy(),
    );
    const firstCard = within(
      getByTestId(`notification-card-${notifications[0]._id}`),
    );
    expect(getByText("24-hour appointment reminder")).toBeTruthy();
    expect(
      getByText(`Appointment ${notifications[0].appointmentId}`),
    ).toBeTruthy();
    expect(firstCard.getByText("Reminder scheduled")).toBeTruthy();
    expect(firstCard.getAllByText("Delivered")).toHaveLength(2);
    expect(
      getByTestId(`notification-card-${notifications[1]._id}`),
    ).toBeTruthy();
    expect(getByText("1-hour appointment reminder")).toBeTruthy();
  });

  it("shows an empty state when the patient has no delivered reminders", async () => {
    mockedGetPatientNotifications.mockResolvedValue([]);
    const { getByText } = await renderScreen();

    await waitFor(() =>
      expect(getByText("No delivered reminders")).toBeTruthy(),
    );
  });

  it("reports loading failures and retries the API request", async () => {
    mockedGetPatientNotifications
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce(notifications);
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(getByTestId("retry-patient-notifications")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-patient-notifications"));
    await waitFor(() =>
      expect(
        getByTestId(`notification-card-${notifications[0]._id}`),
      ).toBeTruthy(),
    );
    expect(mockedGetPatientNotifications).toHaveBeenCalledTimes(2);
  });

  it("refreshes the reminder list on request", async () => {
    const { getByTestId } = await renderScreen();

    await waitFor(() =>
      expect(
        getByTestId(`notification-card-${notifications[0]._id}`),
      ).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("refresh-patient-notifications"));
    await waitFor(() =>
      expect(mockedGetPatientNotifications).toHaveBeenCalledTimes(2),
    );
  });
});
