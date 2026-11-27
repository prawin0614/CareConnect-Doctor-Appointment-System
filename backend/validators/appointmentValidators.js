const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

const appointmentSchema = z
  .object({
    doctorId: objectIdSchema,
    clinicId: objectIdSchema,
    slotStart: z.string().datetime({ offset: true }),
    slotEnd: z.string().datetime({ offset: true }),
    reason: z
      .string({ error: "Reason is required." })
      .trim()
      .min(2, "Reason must be at least 2 characters long.")
      .max(1000, "Reason must not exceed 1000 characters."),
    consultationType: z.enum(["in-person", "telemedicine"], {
      error: "Consultation type is invalid.",
    }),
  })
  .strict();

module.exports = { appointmentSchema };
