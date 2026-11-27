const { z } = require("zod");

const specialtyCreateSchema = z
  .object({
    name: z
      .string({ error: "Name is required." })
      .trim()
      .min(2, "Name must be at least 2 characters long.")
      .max(100, "Name must not exceed 100 characters."),
    description: z
      .string()
      .trim()
      .max(1000, "Description must not exceed 1000 characters.")
      .optional(),
  })
  .strict();

const specialtyUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters long.")
      .max(100, "Name must not exceed 100 characters.")
      .optional(),
    description: z
      .string()
      .trim()
      .max(1000, "Description must not exceed 1000 characters.")
      .optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one specialty field must be provided.",
  });

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

module.exports = {
  objectIdSchema,
  specialtyCreateSchema,
  specialtyUpdateSchema,
};
