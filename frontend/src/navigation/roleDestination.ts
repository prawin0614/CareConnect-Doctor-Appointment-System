import type { UserRole } from "../types/auth";

export type DashboardRoute =
  | "PatientDashboard"
  | "DoctorDashboard"
  | "AdminDashboard";

export function dashboardForRole(role: UserRole): DashboardRoute {
  switch (role) {
    case "patient":
      return "PatientDashboard";
    case "doctor":
      return "DoctorDashboard";
    case "admin":
      return "AdminDashboard";
  }
}
