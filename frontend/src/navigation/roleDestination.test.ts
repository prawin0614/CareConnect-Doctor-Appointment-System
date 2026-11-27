import { dashboardForRole } from "./roleDestination";
import { isSupportedRole } from "../services/authService";
import { describe, expect, it } from "@jest/globals";

describe("role-based destinations", () => {
  it.each([
    ["patient", "PatientDashboard"],
    ["doctor", "DoctorDashboard"],
    ["admin", "AdminDashboard"],
  ] as const)("sends %s accounts to %s", (role, destination) => {
    expect(isSupportedRole(role)).toBe(true);
    expect(dashboardForRole(role)).toBe(destination);
  });

  it("does not accept an unknown role", () => {
    expect(isSupportedRole("superuser")).toBe(false);
  });
});
