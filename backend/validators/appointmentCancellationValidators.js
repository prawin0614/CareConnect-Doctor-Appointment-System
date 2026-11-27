const { z } = require("zod");

const cancellationSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(2, "Cancellation reason must be at least 2 characters long.")
      .max(500, "Cancellation reason must not exceed 500 characters.")
      .optional(),
  })
  .strict();

module.exports = { cancellationSchema };
