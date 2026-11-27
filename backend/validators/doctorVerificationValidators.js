const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Doctor ID must be a valid ObjectId.");

const verificationStatusSchema = z
  .object({
    verificationStatus: z.enum(["approved", "rejected"], {
      error: "Verification status must be approved or rejected.",
    }),
  })
  .strict();

module.exports = {
  objectIdSchema,
  verificationStatusSchema,
};
