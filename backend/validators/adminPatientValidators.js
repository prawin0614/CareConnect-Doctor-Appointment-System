const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Patient ID must be a valid ObjectId.");

const patientListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(100).optional(),
  })
  .strict()
  .transform((value) => ({
    ...value,
    page: value.page || 1,
    limit: value.limit || 20,
  }));

const patientStatusSchema = z
  .object({
    isActive: z.boolean(),
    reason: z
      .string()
      .trim()
      .min(2, "Reason must be at least 2 characters long.")
      .max(500, "Reason must not exceed 500 characters."),
  })
  .strict();

module.exports = {
  objectIdSchema,
  patientListQuerySchema,
  patientStatusSchema,
};
