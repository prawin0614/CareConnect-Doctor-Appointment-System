const { z } = require("zod");

const phoneSchema = z
  .string({ error: "Phone is required." })
  .trim()
  .min(7, "Phone must be at least 7 characters long.")
  .max(20, "Phone must not exceed 20 characters.")
  .regex(/^[+]?[0-9\s().-]+$/, "Phone is invalid.");

const registerSchema = z.object({
  name: z
    .string({ error: "Name is required." })
    .trim()
    .min(2, "Name must be at least 2 characters long."),
  email: z
    .string({ error: "Email is required." })
    .trim()
    .email("Please provide a valid email address.")
    .transform((value) => value.toLowerCase()),
  phone: phoneSchema,
  password: z
    .string({ error: "Password is required." })
    .min(8, "Password must be at least 8 characters long."),
  role: z
    .enum(["patient", "doctor"], {
      error: "Role must be either patient or doctor.",
    })
    .optional(),
});

const loginSchema = z.object({
  email: z
    .string({ error: "Email is required." })
    .trim()
    .email("Please provide a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z
    .string({ error: "Password is required." })
    .min(1, "Password must not be empty."),
});

module.exports = { registerSchema, loginSchema };
