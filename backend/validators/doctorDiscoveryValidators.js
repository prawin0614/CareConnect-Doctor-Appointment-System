const { z } = require("zod");

const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Must be a valid ObjectId.");

const searchTextSchema = (label, max = 100) =>
  z
    .string()
    .trim()
    .min(1, `${label} must not be empty.`)
    .max(max, `${label} must not exceed ${max} characters.`);

const doctorListQuerySchema = z
  .object({
    name: searchTextSchema("Name"),
    specialty: searchTextSchema("Specialty"),
    specialtyId: objectIdSchema,
    clinic: searchTextSchema("Clinic"),
    clinicId: objectIdSchema,
    location: searchTextSchema("Location", 200),
    availability: z.enum(["true", "false"]).transform((value) => value === "true"),
    minFee: z.coerce.number().finite().min(0),
    maxFee: z.coerce.number().finite().min(0),
    language: searchTextSchema("Language", 50),
    consultationType: z.enum(["in-person", "telemedicine"]),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .partial()
  .strict()
  .superRefine((value, context) => {
    if (
      value.minFee !== undefined &&
      value.maxFee !== undefined &&
      value.minFee > value.maxFee
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxFee"],
        message: "Maximum fee must not be less than minimum fee.",
      });
    }
  })
  .transform((value) => ({
    ...value,
    page: value.page || 1,
    limit: value.limit || 20,
  }));

module.exports = {
  doctorListQuerySchema,
  objectIdSchema,
};
