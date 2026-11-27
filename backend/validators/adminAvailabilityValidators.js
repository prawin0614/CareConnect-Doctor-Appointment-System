const { z } = require("zod");
const { objectIdSchema, dateSchema } = require("./availabilityValidators");

const adminAvailabilityQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    doctorId: objectIdSchema.optional(),
    date: dateSchema.optional(),
    status: z.enum(["draft", "published"]).optional(),
  })
  .strict()
  .transform((value) => ({
    ...value,
    page: value.page || 1,
    limit: value.limit || 20,
  }));

const adminAuditReasonSchema = z
  .string()
  .trim()
  .min(2, "Reason must be at least 2 characters long.")
  .max(500, "Reason must not exceed 500 characters.");

module.exports = {
  adminAuditReasonSchema,
  adminAvailabilityQuerySchema,
};
