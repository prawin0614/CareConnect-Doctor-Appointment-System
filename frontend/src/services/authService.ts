import { apiClient } from "../api/client";
import type {
  AuthUser,
  LoginCredentials,
  LoginResponse,
  PatientProfile,
  PublicRegistrationRole,
  RegistrationData,
  RegistrationResponse,
  UserRole,
} from "../types/auth";
import { tokenStorage } from "../storage/tokenStorage";

const supportedRoles: UserRole[] = ["patient", "doctor", "admin"];

export function isSupportedRole(role: string): role is UserRole {
  return supportedRoles.some((supportedRole) => supportedRole === role);
}

function isAuthUser(user: AuthUser | undefined): user is AuthUser {
  return Boolean(
    user &&
      typeof user.id === "string" &&
      typeof user.role === "string" &&
      user.role.length > 0,
  );
}

export async function login(
  credentials: LoginCredentials,
): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>(
    "/auth/login",
    credentials,
  );
  if (
    typeof data.token !== "string" ||
    data.token.length === 0 ||
    !isAuthUser(data.user)
  ) {
    throw new Error("The server returned an invalid login response.");
  }
  return data;
}

export async function register(
  values: Omit<RegistrationData, "role">,
  role: PublicRegistrationRole,
): Promise<RegistrationResponse> {
  const { data } = await apiClient.post<RegistrationResponse>(
    "/auth/register",
    { ...values, role },
  );
  if (!data.user || typeof data.user.id !== "string") {
    throw new Error("The server returned an invalid registration response.");
  }
  return data;
}

export async function getCurrentUser(): Promise<AuthUser> {
  const { data } = await apiClient.get<{ user: AuthUser }>("/users/me");
  if (!isAuthUser(data.user)) {
    throw new Error("The server returned an invalid account response.");
  }
  return data.user;
}

function isPatientProfile(user: unknown): user is PatientProfile {
  if (!user || typeof user !== "object" || Array.isArray(user)) return false;
  return (
    "id" in user &&
    typeof user.id === "string" &&
    "name" in user &&
    typeof user.name === "string" &&
    "email" in user &&
    typeof user.email === "string" &&
    (!("phone" in user) ||
      user.phone === undefined ||
      typeof user.phone === "string") &&
    "role" in user &&
    user.role === "patient" &&
    "isActive" in user &&
    typeof user.isActive === "boolean"
  );
}

export async function getPatientProfile(): Promise<PatientProfile> {
  const { data } = await apiClient.get<{ user: unknown }>("/users/me");
  if (!isPatientProfile(data.user)) {
    throw new Error("The server returned an invalid patient profile.");
  }
  return data.user;
}

export async function updatePatientProfile(
  changes: Pick<PatientProfile, "name" | "email"> & { phone?: string },
): Promise<PatientProfile> {
  const { data } = await apiClient.patch<{ user: unknown }>("/users/me", changes);
  if (!isPatientProfile(data.user)) {
    throw new Error("The server returned an invalid patient profile.");
  }
  return data.user;
}

export const clearStoredToken = () => tokenStorage.clear();
