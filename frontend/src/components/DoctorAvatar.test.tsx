import { render, waitFor } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { DoctorAvatar } from "./DoctorAvatar";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

describe("doctor avatar", () => {
  it("shows the backend-provided doctor photo URL", async () => {
    const { getByTestId } = await render(
      <DoctorAvatar
        photoUri="https://res.cloudinary.com/demo/image/upload/photo.jpg"
        testID="doctor-avatar"
      />,
    );

    expect(getByTestId("doctor-avatar-image").props.source).toEqual({
      uri: "https://res.cloudinary.com/demo/image/upload/photo.jpg",
    });
  });

  it("shows the default avatar when the profile has no photo URL", async () => {
    const { queryByTestId } = await render(
      <DoctorAvatar photoUri={null} testID="doctor-avatar" />,
    );

    await waitFor(() => expect(queryByTestId("doctor-avatar-image")).toBeNull());
  });

  it("shows the fallback when the backend photo URL is missing", async () => {
    const { getByTestId } = await render(
      <DoctorAvatar testID="doctor-avatar" />,
    );

    expect(getByTestId("doctor-avatar")).toBeTruthy();
  });
});
