import { useState } from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { FormTextInput } from "./FormTextInput";
import { PasswordInput } from "./PasswordInput";

jest.mock("@expo/vector-icons", () => ({ Ionicons: () => null }));

function StableCredentialFields() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <>
      <FormTextInput
        label="Email"
        onChangeText={setEmail}
        placeholder="Email"
        testID="email"
        value={email}
      />
      <PasswordInput
        label="Password"
        onChangeText={setPassword}
        placeholder="Password"
        testID="password"
        value={password}
      />
    </>
  );
}

describe("stable credential fields", () => {
  it("preserves values when switching fields, deleting input, and toggling password visibility", async () => {
    const { getByTestId } = await render(<StableCredentialFields />);
    const email = getByTestId("email");
    const password = getByTestId("password");

    await fireEvent.changeText(email, "person@example.com");
    await fireEvent.changeText(password, "secure-value");
    await fireEvent.changeText(email, "");

    expect(getByTestId("email").props.value).toBe("");
    expect(getByTestId("password").props.value).toBe("secure-value");
    await fireEvent.press(getByTestId("password-visibility-toggle"));
    expect(getByTestId("password").props.secureTextEntry).toBe(false);
    expect(getByTestId("password").props.value).toBe("secure-value");
  });
});
