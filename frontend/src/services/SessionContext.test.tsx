import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { Text, Pressable } from "react-native";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { tokenStorage } from "../storage/tokenStorage";
import { clearStoredToken, getCurrentUser } from "./authService";
import { SessionProvider, useSession } from "./SessionContext";

jest.mock("../storage/tokenStorage", () => ({
  tokenStorage: { get: jest.fn(), set: jest.fn(), clear: jest.fn() },
}));
jest.mock("./authService", () => ({
  clearStoredToken: jest.fn(),
  getCurrentUser: jest.fn(),
  isSupportedRole: (role: string) => ["patient", "doctor", "admin"].includes(role),
  login: jest.fn(),
}));
jest.mock("../api/client", () => ({ setUnauthorizedHandler: jest.fn() }));

function SessionProbe() {
  const { user, signOut } = useSession();
  return (
    <>
      <Text testID="session-user">
        {user ? `${user.role}:${user.email}` : "signed-out"}
      </Text>
      <Pressable onPress={() => void signOut()} testID="session-logout" />
    </>
  );
}

describe("session persistence", () => {
  beforeEach(() => {
    jest.mocked(tokenStorage.get).mockReset();
    jest.mocked(getCurrentUser).mockReset();
    jest.mocked(clearStoredToken).mockReset();
  });

  it("restores the account from the API and clears its saved token on logout", async () => {
    jest.mocked(tokenStorage.get).mockResolvedValue("saved-jwt");
    jest.mocked(getCurrentUser).mockResolvedValue({
      id: "doctor-id",
      name: "Jordan Lee",
      email: "jordan@example.com",
      role: "doctor",
    });

    const { getByTestId } = await render(
      <SessionProvider>
        <SessionProbe />
      </SessionProvider>,
    );

    await waitFor(() => {
      expect(getByTestId("session-user").props.children).toBe(
        "doctor:jordan@example.com",
      );
    });
    expect(getCurrentUser).toHaveBeenCalledTimes(1);

    fireEvent.press(getByTestId("session-logout"));
    await waitFor(() => {
      expect(getByTestId("session-user").props.children).toBe("signed-out");
    });
    expect(clearStoredToken).toHaveBeenCalledTimes(1);
  });
});
