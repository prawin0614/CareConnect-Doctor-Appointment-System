import { fireEvent, render } from "@testing-library/react-native";
import { describe, expect, it, jest } from "@jest/globals";
import { PrimaryButton } from "./PrimaryButton";

describe("PrimaryButton", () => {
  it("shows a loading indicator and blocks presses while loading", async () => {
    const onPress = jest.fn();
    const { getByRole, getByTestId } = await render(
      <PrimaryButton
        label="Sign in"
        loading
        onPress={onPress}
        testID="submit"
      />,
    );
    expect(getByRole("button").props.accessibilityState.busy).toBe(true);
    await fireEvent.press(getByTestId("submit"));
    expect(onPress).not.toHaveBeenCalled();
  });
});
