const { z } = require("zod");

const updatePatientProfileSchema = z
  .object({
    name: z
      .string({ error: "Name must be a string." })
      .trim()
      .min(2, "Name must be at least 2 characters long.")
      .optional(),
    email: z
      .string({ error: "Email must be a string." })
      .trim()
      .email("Please provide a valid email address.")
      .transform((value) => value.toLowerCase())
      .optional(),
    phone: z
      .string({ error: "Phone must be a string." })
      .trim()
      .min(7, "Phone must be at least 7 characters long.")
      .max(20, "Phone must not exceed 20 characters.")
      .regex(/^[+]?[0-9\s().-]+$/, "Phone is invalid.")
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one profile field must be provided.",
  });

module.exports = { updatePatientProfileSchema };
