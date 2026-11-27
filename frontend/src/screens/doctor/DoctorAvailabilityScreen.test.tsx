import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { DoctorAvailabilityScreen } from "./DoctorAvailabilityScreen";
import {
  createDoctorAvailability,
  getDoctorAvailabilities,
  updateDoctorAvailability,
} from "../../services/availabilityService";
import type { DoctorAvailability } from "../../types/availability";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));
jest.mock("../../services/availabilityService", () => ({
  createDoctorAvailability: jest.fn(),
  deleteDoctorAvailability: jest.fn(),
  getDoctorAvailabilities: jest.fn(),
  updateDoctorAvailability: jest.fn(),
}));

const mockedGetAvailabilities = jest.mocked(getDoctorAvailabilities);
const mockedCreateAvailability = jest.mocked(createDoctorAvailability);
const mockedUpdateAvailability = jest.mocked(updateDoctorAvailability);

function businessDateKey() {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function dateOffsetKey(days: number) {
  const date = new Date(`${businessDateKey()}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function schedule(
  overrides: Partial<DoctorAvailability> = {},
): DoctorAvailability {
  return {
    id: "availability-1",
    doctorId: "doctor-1",
    date: businessDateKey(),
    startTime: "09:00",
    endTime: "17:00",
    slotDuration: 30,
    breaks: [],
    status: "draft",
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("doctor availability calendar", () => {
  beforeEach(() => {
    mockedGetAvailabilities.mockReset();
    mockedCreateAvailability.mockReset();
    mockedUpdateAvailability.mockReset();
  });

  it("shows schedules and their actual draft or published status", async () => {
    mockedGetAvailabilities.mockResolvedValue([
      schedule(),
      schedule({
        id: "availability-2",
        date: dateOffsetKey(1),
        startTime: "18:00",
        endTime: "20:00",
        status: "published",
      }),
    ]);
    const { getByTestId, getAllByText } = await render(
      <DoctorAvailabilityScreen
        navigation={{ goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByTestId("availability-availability-1")).toBeTruthy());
    expect(getAllByText("Draft").length).toBeGreaterThan(1);
    expect(getByTestId("calendar-day-" + businessDateKey())).toBeTruthy();
    await fireEvent.press(getByTestId(`calendar-day-${dateOffsetKey(1)}`));
    await waitFor(() => expect(getByTestId("availability-availability-2")).toBeTruthy());
    expect(getAllByText("Published").length).toBeGreaterThan(1);
  });

  it("creates a schedule as a draft using the supported fields", async () => {
    const date = businessDateKey();
    mockedGetAvailabilities.mockResolvedValue([]);
    mockedCreateAvailability.mockResolvedValue(
      schedule({ status: "draft", startTime: "09:00", endTime: "12:00" }),
    );
    const { getByTestId, getByText } = await render(
      <DoctorAvailabilityScreen
        navigation={{ goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByTestId("create-availability")).toBeTruthy());
    await fireEvent.press(getByTestId("create-availability"));
    await waitFor(() =>
      expect(getByTestId("availability-start-time")).toBeTruthy(),
    );
    await fireEvent.changeText(getByTestId("availability-start-time"), "09:00");
    await fireEvent.changeText(getByTestId("availability-end-time"), "12:00");
    await fireEvent.changeText(getByTestId("availability-slot-duration"), "30");
    expect(getByTestId("availability-start-time").props.value).toBe("09:00");
    expect(getByTestId("availability-end-time").props.value).toBe("12:00");
    expect(getByTestId("availability-slot-duration").props.value).toBe("30");
    await fireEvent.press(getByTestId("save-availability-draft"));

    await waitFor(() =>
      expect(mockedCreateAvailability).toHaveBeenCalledWith({
        date,
        startTime: "09:00",
        endTime: "12:00",
        slotDuration: 30,
        breaks: [],
        status: "draft",
      }),
    );
    expect(getByText("Availability saved as a draft.")).toBeTruthy();
  });

  it("edits and publishes an existing schedule", async () => {
    mockedGetAvailabilities.mockResolvedValue([schedule()]);
    mockedUpdateAvailability.mockResolvedValue(
      schedule({ status: "published" }),
    );
    const { getByTestId, getByText } = await render(
      <DoctorAvailabilityScreen
        navigation={{ goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() =>
      expect(getByTestId("edit-availability-availability-1")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("edit-availability-availability-1"));
    await waitFor(() =>
      expect(getByTestId("publish-availability")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("publish-availability"));

    await waitFor(() =>
      expect(mockedUpdateAvailability).toHaveBeenCalledWith(
        "availability-1",
        {
          date: businessDateKey(),
          startTime: "09:00",
          endTime: "17:00",
          slotDuration: 30,
          breaks: [],
          status: "published",
        },
      ),
    );
    expect(getByText("Availability published.")).toBeTruthy();
  });

  it("shows the backend permission error when a profile is not approved", async () => {
    mockedGetAvailabilities.mockResolvedValue([]);
    mockedCreateAvailability.mockRejectedValue(
      new Error("Only approved doctors can publish availability."),
    );
    const { getByTestId, getByText } = await render(
      <DoctorAvailabilityScreen
        navigation={{ goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() => expect(getByTestId("create-availability")).toBeTruthy());
    await fireEvent.press(getByTestId("create-availability"));
    await waitFor(() =>
      expect(getByTestId("availability-start-time")).toBeTruthy(),
    );
    await fireEvent.changeText(getByTestId("availability-start-time"), "09:00");
    await fireEvent.changeText(getByTestId("availability-end-time"), "12:00");
    await fireEvent.changeText(getByTestId("availability-slot-duration"), "30");
    await fireEvent.press(getByTestId("publish-availability"));

    await waitFor(() =>
      expect(
        getByText("Only approved doctors can publish availability."),
      ).toBeTruthy(),
    );
  });

  it("shows a retry action when availability cannot be loaded", async () => {
    mockedGetAvailabilities
      .mockRejectedValueOnce(new Error("Service unavailable"))
      .mockResolvedValueOnce([]);
    const { getByTestId } = await render(
      <DoctorAvailabilityScreen
        navigation={{ goBack: jest.fn() } as never}
        route={{} as never}
      />,
    );

    await waitFor(() =>
      expect(getByTestId("retry-doctor-availability")).toBeTruthy(),
    );
    await fireEvent.press(getByTestId("retry-doctor-availability"));
    await waitFor(() =>
      expect(getByTestId("create-availability")).toBeTruthy(),
    );
    expect(mockedGetAvailabilities).toHaveBeenCalledTimes(2);
  });
});
