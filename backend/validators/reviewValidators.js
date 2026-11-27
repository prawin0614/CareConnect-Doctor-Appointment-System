const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

const createReviewSchema = z
  .object({
    appointmentId: objectIdSchema,
    rating: z
      .number({ error: "Rating is required." })
      .int("Rating must be a whole number.")
      .min(1, "Rating must be between 1 and 5.")
      .max(5, "Rating must be between 1 and 5."),
    comment: z
      .string()
      .trim()
      .max(2000, "Comment must not exceed 2000 characters.")
      .optional(),
  })
  .strict();

const moderationSchema = z
  .object({
    moderationStatus: z.enum([
      "approved",
      "rejected",
      "visible",
      "hidden",
    ]),
  })
  .strict();

module.exports = { createReviewSchema, moderationSchema, objectIdSchema };
