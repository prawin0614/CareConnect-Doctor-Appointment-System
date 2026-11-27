import { AxiosError, type AxiosResponse } from "axios";
import { apiClient } from "../api/client";
import {
  getCurrentUser,
  getPatientProfile,
  login,
  register,
  updatePatientProfile,
} from "./authService";
import { getApiErrorMessage } from "../utils/apiError";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";

const mockedPost = jest.spyOn(apiClient, "post");
const mockedGet = jest.spyOn(apiClient, "get");
const mockedPatch = jest.spyOn(apiClient, "patch");

describe("authentication API handling", () => {
  beforeEach(() => {
    mockedPost.mockReset();
    mockedGet.mockReset();
    mockedPatch.mockReset();
  });

  it("returns a valid backend login response", async () => {
    const response = {
      data: {
        message: "Login successful.",
        token: "jwt-value",
        user: { id: "user-id", name: "Jordan Lee", role: "patient" },
      },
    } as AxiosResponse;
    mockedPost.mockResolvedValue(response);

    await expect(login({ email: "jordan@example.com", password: "secret" })).resolves.toEqual(
      response.data,
    );
    expect(mockedPost).toHaveBeenCalledWith("/auth/login", {
      email: "jordan@example.com",
      password: "secret",
    });
  });

  it("rejects malformed success payloads and displays backend failures", async () => {
    mockedPost.mockResolvedValue({
      data: { message: "Login successful.", token: "", user: null },
    } as AxiosResponse);
    await expect(
      login({ email: "jordan@example.com", password: "secret" }),
    ).rejects.toThrow("The server returned an invalid login response.");

    const failure = new AxiosError("Request failed");
    failure.response = {
      status: 401,
      statusText: "Unauthorized",
      headers: {},
      config: { headers: {} },
      data: { message: "Invalid email or password." },
    } as AxiosResponse;
    expect(getApiErrorMessage(failure)).toBe("Invalid email or password.");
  });

  it("shows duplicate-registration and API-connection errors", () => {
    const duplicate = new AxiosError("Request failed");
    duplicate.response = {
      status: 409,
      statusText: "Conflict",
      headers: {},
      config: { headers: {} },
      data: { message: "Email is already registered." },
    } as AxiosResponse;
    expect(getApiErrorMessage(duplicate)).toBe("Email is already registered.");
    expect(getApiErrorMessage(new AxiosError("Network Error"))).toBe(
      "Could not reach CareConnect. Check your connection and try again.",
    );
  });

  it.each(["patient", "doctor"] as const)(
    "registers a %s using the public registration contract",
    async (role) => {
      const registrationResponse = {
        message: "User registered successfully.",
        user: {
          id: "user-id",
          name: "Jordan Lee",
          phone: "+919876543210",
          email: "jordan@example.com",
          role,
          createdAt: "2026-11-27T00:00:00.000Z",
        },
      };
      mockedPost.mockResolvedValue({ data: registrationResponse } as AxiosResponse);

      await expect(
        register(
          {
            name: "Jordan Lee",
            phone: "+919876543210",
            email: "jordan@example.com",
            password: "SecurePass123",
          },
          role,
        ),
      ).resolves.toEqual(registrationResponse);
      expect(mockedPost).toHaveBeenCalledWith("/auth/register", {
        name: "Jordan Lee",
        phone: "+919876543210",
        email: "jordan@example.com",
        password: "SecurePass123",
        role,
      });
    },
  );

  it("restores the complete account from the existing authenticated user endpoint", async () => {
    const user = {
      id: "user-id",
      name: "Jordan Lee",
      email: "jordan@example.com",
      role: "doctor",
    };
    mockedGet.mockResolvedValue({
      data: { message: "User profile retrieved successfully.", user },
    } as AxiosResponse);

    await expect(getCurrentUser()).resolves.toEqual(user);
    expect(mockedGet).toHaveBeenCalledWith("/users/me");
  });

  it("retrieves and updates the patient profile using the supported user endpoints", async () => {
    const profile = {
      id: "patient-id",
      name: "Jordan Lee",
      email: "jordan@example.com",
      phone: "+919876543210",
      role: "patient",
      isActive: true,
    } as const;
    mockedGet.mockResolvedValue({
      data: { message: "User profile retrieved successfully.", user: profile },
    } as AxiosResponse);
    mockedPatch.mockResolvedValue({
      data: { message: "User profile updated successfully.", user: profile },
    } as AxiosResponse);

    await expect(getPatientProfile()).resolves.toEqual(profile);
    await expect(
      updatePatientProfile({
        name: "Jordan Lee",
        email: "jordan@example.com",
        phone: "+919876543210",
      }),
    ).resolves.toEqual(profile);
    expect(mockedGet).toHaveBeenCalledWith("/users/me");
    expect(mockedPatch).toHaveBeenCalledWith("/users/me", {
      name: "Jordan Lee",
      email: "jordan@example.com",
      phone: "+919876543210",
    });
  });

  it("rejects a non-patient or incomplete patient profile response", async () => {
    mockedGet.mockResolvedValue({
      data: {
        user: {
          id: "doctor-id",
          name: "Jordan Lee",
          email: "jordan@example.com",
          role: "doctor",
          isActive: true,
        },
      },
    } as AxiosResponse);

    await expect(getPatientProfile()).rejects.toThrow(
      "The server returned an invalid patient profile.",
    );
  });
});
