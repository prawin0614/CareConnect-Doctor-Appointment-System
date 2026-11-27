import { validateLogin, validateRegistration } from "./validation";
import { describe, expect, it } from "@jest/globals";

describe("login validation", () => {
  it("requires a valid email and a password", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: "Email is required.",
      password: "Password is required.",
    });
    expect(validateLogin({ email: "invalid", password: "secret" }).email).toBe(
      "Enter a valid email address.",
    );
    expect(
      validateLogin({ email: "user@example.com", password: "secret" }),
    ).toEqual({});
  });
});

describe.each(["patient", "doctor"] as const)("%s registration validation", (role) => {
  it("requires valid registration fields and an eight-character password", () => {
    expect(
      validateRegistration(
        {
          name: "J",
          phone: "12",
          email: "bad",
          password: "short",
          confirmPassword: "different",
        },
        role,
      ),
    ).toMatchObject({
      name: "Name must be at least 2 characters.",
      phone: "Enter a valid phone number.",
      email: "Enter a valid email address.",
      password: "Password must be at least 8 characters.",
      confirmPassword: "Passwords do not match.",
    });
  });

  it("accepts valid details and rejects mismatched password confirmation", () => {
    const values = {
      name: "Jordan Lee",
      phone: "+919876543210",
      email: "jordan@example.com",
      password: "secure-password",
      confirmPassword: "secure-password",
    };
    expect(validateRegistration(values, role)).toEqual({});
    expect(
      validateRegistration({ ...values, confirmPassword: "another-password" }, role)
        .confirmPassword,
    ).toBe("Passwords do not match.");
  });
});
