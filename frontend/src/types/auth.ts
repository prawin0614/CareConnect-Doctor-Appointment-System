export type UserRole = "patient" | "doctor" | "admin";
export type PublicRegistrationRole = "patient" | "doctor";

export interface AuthUser {
  id: string;
  name?: string;
  email?: string;
  phone?: string;
  isActive?: boolean;
  role: string;
}

export interface PatientProfile extends AuthUser {
  name: string;
  email: string;
  role: "patient";
  isActive: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegistrationData extends LoginCredentials {
  name: string;
  phone: string;
  role: PublicRegistrationRole;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: AuthUser;
}

export interface RegistrationResponse {
  message: string;
  user: AuthUser & {
    phone: string;
    createdAt: string;
  };
}

export interface ApiErrorResponse {
  message?: string;
  errors?: Record<string, string[]>;
}
