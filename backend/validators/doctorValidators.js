const { z } = require("zod");

function isSecurePhotoUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

function uniqueObjectIdArray(label) {
  return z
    .array(objectIdSchema, {
      error: `${label} are required.`,
    })
    .min(1, `${label} must contain at least one ID.`)
    .superRefine((ids, context) => {
      const seen = new Set();

      ids.forEach((id, index) => {
        if (seen.has(id)) {
          context.addIssue({
            code: "custom",
            path: [index],
            message: `${label} must not contain duplicate IDs.`,
          });
        }
        seen.add(id);
      });
    });
}

function uniqueStringArray(label, max) {
  return z
    .array(
      z
        .string({ error: `${label} must contain strings.` })
        .trim()
        .min(1, `${label} must not contain empty values.`)
        .max(50, `${label} values must not exceed 50 characters.`),
      { error: `${label} are required.` },
    )
    .min(1, `${label} must contain at least one value.`)
    .max(max, `${label} must not contain more than ${max} values.`)
    .superRefine((values, context) => {
      const seen = new Set();
      values.forEach((value, index) => {
        const key = value.toLowerCase();
        if (seen.has(key)) {
          context.addIssue({
            code: "custom",
            path: [index],
            message: `${label} must not contain duplicates.`,
          });
        }
        seen.add(key);
      });
    });
}

const consultationTypesSchema = z
  .array(z.enum(["in-person", "telemedicine"]))
  .min(1, "Consultation types must contain at least one value.")
  .max(2, "Consultation types must not contain more than two values.")
  .superRefine((values, context) => {
    if (new Set(values).size !== values.length) {
      context.addIssue({
        code: "custom",
        message: "Consultation types must not contain duplicates.",
      });
    }
  });

const photoUrlSchema = z
  .string({ error: "Photo URL must be a string." })
  .trim()
  .max(2048, "Photo URL must not exceed 2048 characters.")
  .url("Photo URL must be a valid URL.")
  .refine(isSecurePhotoUrl, "Photo URL must be a secure HTTPS URL.");

const doctorProfileSchema = z
  .object({
    specialtyIds: uniqueObjectIdArray("Specialty IDs"),
    qualifications: z
      .string({ error: "Qualifications are required." })
      .trim()
      .min(2, "Qualifications must be at least 2 characters long.")
      .max(200, "Qualifications must not exceed 200 characters."),
    registrationNumber: z
      .string({ error: "Registration number is required." })
      .trim()
      .min(3, "Registration number must be at least 3 characters long.")
      .max(100, "Registration number must not exceed 100 characters."),
    experience: z
      .number({ error: "Experience is required." })
      .finite("Experience must be a finite number.")
      .min(0, "Experience cannot be negative.")
      .max(100, "Experience must not exceed 100."),
    consultationFee: z
      .number({ error: "Consultation fee is required." })
      .finite("Consultation fee must be a finite number.")
      .min(0, "Consultation fee cannot be negative.")
      .max(1000000, "Consultation fee must not exceed 1000000."),
    clinicIds: uniqueObjectIdArray("Clinic IDs"),
    languagesSpoken: uniqueStringArray("Languages spoken", 10),
    consultationTypes: consultationTypesSchema,
    bio: z
      .string()
      .trim()
      .max(2000, "Bio must not exceed 2000 characters.")
      .optional(),
  })
  .strict();

const doctorProfileUpdateSchema = z
  .object({
    specialtyIds: uniqueObjectIdArray("Specialty IDs").optional(),
    qualifications: z
      .string({ error: "Qualifications must be a string." })
      .trim()
      .min(2, "Qualifications must be at least 2 characters long.")
      .max(200, "Qualifications must not exceed 200 characters.")
      .optional(),
    registrationNumber: z
      .string({ error: "Registration number must be a string." })
      .trim()
      .min(3, "Registration number must be at least 3 characters long.")
      .max(100, "Registration number must not exceed 100 characters.")
      .optional(),
    experience: z
      .number({ error: "Experience must be a number." })
      .finite("Experience must be a finite number.")
      .min(0, "Experience cannot be negative.")
      .max(100, "Experience must not exceed 100.")
      .optional(),
    consultationFee: z
      .number({ error: "Consultation fee must be a number." })
      .finite("Consultation fee must be a finite number.")
      .min(0, "Consultation fee cannot be negative.")
      .max(1000000, "Consultation fee must not exceed 1000000.")
      .optional(),
    clinicIds: uniqueObjectIdArray("Clinic IDs").optional(),
    languagesSpoken: uniqueStringArray("Languages spoken", 10).optional(),
    consultationTypes: consultationTypesSchema.optional(),
    bio: z
      .string({ error: "Bio must be a string." })
      .trim()
      .max(2000, "Bio must not exceed 2000 characters.")
      .optional(),
    photoUrl: photoUrlSchema.optional(),
    isAvailable: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one doctor profile field must be provided.",
  });

module.exports = { doctorProfileSchema, doctorProfileUpdateSchema };
