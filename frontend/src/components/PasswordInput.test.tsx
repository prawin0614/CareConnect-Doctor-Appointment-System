import { useState } from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { PasswordInput } from "./PasswordInput";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

function ControlledPassword() {
  const [value, setValue] = useState("");
  return (
    <PasswordInput
      label="Password"
      onChangeText={setValue}
      placeholder="Enter password"
      testID="password"
      value={value}
    />
  );
}

describe("PasswordInput", () => {
  it("keeps typed text stable while toggling visibility", async () => {
    const { getByTestId } = await render(<ControlledPassword />);
    const input = getByTestId("password");

    expect(input.props.secureTextEntry).toBe(true);
    await fireEvent.changeText(input, "safe-pass-123");
    expect(getByTestId("password").props.value).toBe("safe-pass-123");

    await fireEvent.press(getByTestId("password-visibility-toggle"));
    expect(getByTestId("password").props.secureTextEntry).toBe(false);
    expect(getByTestId("password").props.value).toBe("safe-pass-123");

    await fireEvent.press(getByTestId("password-visibility-toggle"));
    expect(getByTestId("password").props.secureTextEntry).toBe(true);
    expect(getByTestId("password").props.value).toBe("safe-pass-123");
  });
});
