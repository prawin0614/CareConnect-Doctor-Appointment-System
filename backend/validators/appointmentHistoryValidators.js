const { z } = require("zod");

const appointmentStatuses = [
  "REQUESTED",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
  "CANCELLED",
  "RESCHEDULED",
  "DECLINED",
  "NO_SHOW",
  "PAYMENT_PENDING",
];

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Appointment ID must be a valid ObjectId.");

const appointmentHistoryQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    status: z.enum(appointmentStatuses).optional(),
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.")
      .optional(),
    doctorId: objectIdSchema.optional(),
    patientId: objectIdSchema.optional(),
    clinicId: objectIdSchema.optional(),
  })
  .strict()
  .transform((value) => ({
    ...value,
    page: value.page || 1,
    limit: value.limit || 20,
  }));

module.exports = {
  appointmentHistoryQuerySchema,
  objectIdSchema,
};
