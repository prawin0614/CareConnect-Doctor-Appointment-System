const { z } = require("zod");

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm format.");
const contactPhoneSchema = z
  .string()
  .trim()
  .min(7, "Contact phone must be at least 7 characters long.")
  .max(20, "Contact phone must not exceed 20 characters.")
  .regex(/^[+]?[0-9\s().-]+$/, "Contact phone is invalid.");
const contactEmailSchema = z
  .string()
  .trim()
  .email("Contact email is invalid.")
  .max(254, "Contact email must not exceed 254 characters.");

const dailyHoursSchema = z
  .object({
    open: timeSchema,
    close: timeSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if (value.open >= value.close) {
      context.addIssue({
        code: "custom",
        path: ["close"],
        message: "Closing time must be later than opening time.",
      });
    }
  });

const openingHoursSchema = z
  .object({
    monday: dailyHoursSchema.optional(),
    tuesday: dailyHoursSchema.optional(),
    wednesday: dailyHoursSchema.optional(),
    thursday: dailyHoursSchema.optional(),
    friday: dailyHoursSchema.optional(),
    saturday: dailyHoursSchema.optional(),
    sunday: dailyHoursSchema.optional(),
  })
  .strict();

const clinicSchema = z
  .object({
    name: z
      .string({ error: "Name is required." })
      .trim()
      .min(2, "Name must be at least 2 characters long.")
      .max(200, "Name must not exceed 200 characters."),
    address: z
      .string({ error: "Address is required." })
      .trim()
      .min(1, "Address is required.")
      .max(500, "Address must not exceed 500 characters."),
    city: z
      .string({ error: "City is required." })
      .trim()
      .min(1, "City is required.")
      .max(100, "City must not exceed 100 characters."),
    postalCode: z
      .string({ error: "Postal code is required." })
      .trim()
      .min(1, "Postal code is required.")
      .max(20, "Postal code must not exceed 20 characters."),
    contactPhone: contactPhoneSchema.optional(),
    contactEmail: contactEmailSchema.optional(),
    latitude: z
      .number()
      .finite("Latitude must be a finite number.")
      .min(-90, "Latitude must be between -90 and 90.")
      .max(90, "Latitude must be between -90 and 90.")
      .optional(),
    longitude: z
      .number()
      .finite("Longitude must be a finite number.")
      .min(-180, "Longitude must be between -180 and 180.")
      .max(180, "Longitude must be between -180 and 180.")
      .optional(),
    openingHours: openingHoursSchema.optional(),
  })
  .strict();

const clinicUpdateSchema = clinicSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one clinic field must be provided.",
  });

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

module.exports = {
  clinicSchema,
  clinicUpdateSchema,
  objectIdSchema,
  openingHoursSchema,
};
